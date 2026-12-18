import React, { useEffect, useState } from 'react';
import { Scale, Sparkles, Save, FileDown, CheckCircle2, AlertTriangle } from 'lucide-react';
import { apiRequest, downloadBlob } from '../lib/api';
import { useAuth } from '../context/AuthContext';

const APPEAL_GROUNDS = [
  'No response received within the statutory period of 30 days (Deemed Refusal under Section 7(2)).',
  'Information supplied is incomplete, misleading, or does not address the numbered queries.',
  'Information was wrongly refused citing Section 8 exemptions without adequate justification.',
  'Unreasonable or excessive additional copying fee demanded under Section 7(3).',
];

export default function FirstAppealPage() {
  const { user, isAuthenticated, openAuthModal } = useAuth();
  const [form, setForm] = useState({
    department: 'Municipal Corporation / Nagar Nigam',
    location: '',
    language: 'en',
    originalRtiDate: '',
    acknowledgementNo: '',
    pioResponseDate: '',
    appealReason: APPEAL_GROUNDS[0],
    originalRequestSummary: '',
    applicantName: '',
    applicantAddress: '',
    applicantEmail: '',
    applicantPhone: '',
  });
  const [draftText, setDraftText] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) {
      setForm((prev) => ({
        ...prev,
        applicantName: prev.applicantName || user.name || '',
        applicantEmail: prev.applicantEmail || user.email || '',
        applicantAddress: prev.applicantAddress || user.address || '',
        location: prev.location || user.city || '',
      }));
    }
  }, [user]);

  const update = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  const handleGenerate = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const res = await apiRequest('/ai/first-appeal', { method: 'POST', body: form });
      setDraftText(res.draftText);
      setNotice('First Appeal draft generated under Section 19(1). Review carefully before submitting.');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!draftText.trim()) return;
    if (!isAuthenticated) return openAuthModal('login');
    setSaving(true);
    setError('');
    try {
      await apiRequest('/applications', {
        method: 'POST',
        body: {
          ...form,
          type: 'first_appeal',
          title: `First Appeal — ${form.department}`,
          draftText,
          status: 'First Appeal Drafted',
        },
      });
      setNotice('First Appeal draft saved to My Applications.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async (format) => {
    if (!draftText.trim()) return;
    try {
      await downloadBlob('/ai/export-preview', {
        method: 'POST',
        body: {
          format,
          draftText,
          title: `First_Appeal_${form.department}`,
          type: 'first_appeal',
          language: form.language,
        },
        fallbackFilename: `first-appeal.${format}`,
      });
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div>
        <h2 className="text-xl font-extrabold text-navy-900">First Appeal Draft Helper</h2>
        <p className="text-xs text-slate-500">
          Prepare an editable First Appeal under Section 19(1) of the RTI Act, 2005 (No fee for Central RTI First Appeals)
        </p>
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-12">
        <form onSubmit={handleGenerate} className="card space-y-4 p-5 xl:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="flex items-center gap-2 text-sm font-bold text-navy-900">
              <Scale className="h-4 w-4 text-blue-600" />
              Appeal Details
            </h3>
            <div className="inline-flex rounded-lg bg-slate-100 p-0.5">
              {['en', 'hi'].map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => update('language', lang)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                    form.language === lang ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500'
                  }`}
                >
                  {lang === 'en' ? 'English' : 'हिंदी'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="label">Department / Public Authority *</label>
            <input
              type="text"
              required
              value={form.department}
              onChange={(e) => update('department', e.target.value)}
              className="input"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Location / City</label>
              <input
                type="text"
                value={form.location}
                onChange={(e) => update('location', e.target.value)}
                className="input"
                placeholder="e.g. Bhopal, MP"
              />
            </div>
            <div>
              <label className="label">Acknowledgement No.</label>
              <input
                type="text"
                value={form.acknowledgementNo}
                onChange={(e) => update('acknowledgementNo', e.target.value)}
                className="input"
                placeholder="e.g. MODE/R/2026/00123"
              />
            </div>
            <div>
              <label className="label">Original RTI Date</label>
              <input
                type="date"
                value={form.originalRtiDate}
                onChange={(e) => update('originalRtiDate', e.target.value)}
                className="input"
              />
            </div>
            <div>
              <label className="label">PIO Response Date (if any)</label>
              <input
                type="date"
                value={form.pioResponseDate}
                onChange={(e) => update('pioResponseDate', e.target.value)}
                className="input"
              />
            </div>
          </div>

          <div>
            <label className="label">Reason / Ground for Appeal</label>
            <select
              value={form.appealReason}
              onChange={(e) => update('appealReason', e.target.value)}
              className="input"
            >
              {APPEAL_GROUNDS.map((g, i) => (
                <option key={i} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label">Summary of Original Information Sought</label>
            <textarea
              rows={3}
              value={form.originalRequestSummary}
              onChange={(e) => update('originalRequestSummary', e.target.value)}
              className="input"
              placeholder="Briefly summarize the records requested in your original RTI..."
            />
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <input
              type="text"
              value={form.applicantName}
              onChange={(e) => update('applicantName', e.target.value)}
              className="input text-xs"
              placeholder="Appellant Full Name"
            />
            <input
              type="text"
              value={form.applicantPhone}
              onChange={(e) => update('applicantPhone', e.target.value)}
              className="input text-xs"
              placeholder="Phone (optional)"
            />
            <input
              type="text"
              value={form.applicantAddress}
              onChange={(e) => update('applicantAddress', e.target.value)}
              className="input text-xs sm:col-span-2"
              placeholder="Postal Address"
            />
          </div>

          <button type="submit" disabled={loading} className="btn-primary w-full py-3">
            <Sparkles className="h-4 w-4" />
            <span>{loading ? 'Drafting Appeal...' : 'Generate First Appeal Draft'}</span>
          </button>
        </form>

        <div className="card flex flex-col p-5 xl:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-navy-900">Editable First Appeal Preview</h3>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={handleSave} disabled={!draftText || saving} className="btn-navy px-3 py-1.5 text-xs">
                <Save className="h-3.5 w-3.5" />
                {saving ? 'Saving...' : 'Save Appeal'}
              </button>
              <button type="button" onClick={() => handleExport('pdf')} disabled={!draftText} className="btn-secondary px-3 py-1.5 text-xs">
                <FileDown className="h-3.5 w-3.5 text-rose-600" />
                PDF
              </button>
              <button type="button" onClick={() => handleExport('docx')} disabled={!draftText} className="btn-secondary px-3 py-1.5 text-xs">
                <FileDown className="h-3.5 w-3.5 text-blue-600" />
                DOCX
              </button>
            </div>
          </div>

          <textarea
            rows={20}
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            className="w-full flex-1 resize-y rounded-xl border border-slate-200 bg-slate-50/50 p-4 font-sans text-sm leading-relaxed text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            placeholder="Your editable Section 19(1) First Appeal draft will appear here..."
          />
        </div>
      </div>
    </div>
  );
}
