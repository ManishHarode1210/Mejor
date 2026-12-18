import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Sparkles,
  Wand2,
  CheckCircle2,
  AlertTriangle,
  FileDown,
  Save,
  Copy,
  Check,
  Building2,
  RefreshCw,
  Info,
  XCircle,
} from 'lucide-react';
import { apiRequest, downloadBlob } from '../lib/api';
import { useAuth } from '../context/AuthContext';

const INITIAL_FORM = {
  id: null,
  title: '',
  department: 'Municipal Corporation / Nagar Nigam',
  location: '',
  language: 'en',
  period: '',
  description: '',
  applicantName: '',
  applicantAddress: '',
  applicantEmail: '',
  applicantPhone: '',
  isBpl: false,
  status: 'Draft',
};

const SAMPLES = {
  en: {
    title: 'Road Repair Work & Expenditure',
    department: 'Municipal Corporation / Nagar Nigam',
    location: 'Bhopal, Madhya Pradesh',
    language: 'en',
    period: 'April 2025 to March 2026',
    description:
      'Please provide information about road repair work in my area, including the work order, contractor, dates and expenditure.',
  },
  hi: {
    title: 'सड़क मरम्मत कार्य एवं व्यय विवरण',
    department: 'Municipal Corporation / Nagar Nigam',
    location: 'भोपाल, मध्य प्रदेश',
    language: 'hi',
    period: 'अप्रैल 2025 से मार्च 2026',
    description:
      'कृपया मेरे क्षेत्र में हुए सड़क मरम्मत कार्य की जानकारी दें, जिसमें कार्य आदेश, ठेकेदार का नाम, तिथियां और व्यय का विवरण शामिल हो।',
  },
};

export default function CreateRtiPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, isAuthenticated, openAuthModal } = useAuth();

  const [form, setForm] = useState(INITIAL_FORM);
  const [departments, setDepartments] = useState([]);
  const [draftText, setDraftText] = useState('');
  const [providerUsed, setProviderUsed] = useState('builtin');
  const [quality, setQuality] = useState(null);
  const [suggestions, setSuggestions] = useState(null);
  const [recommendations, setRecommendations] = useState([]);

  const [loadingDraft, setLoadingDraft] = useState(false);
  const [loadingImprove, setLoadingImprove] = useState(false);
  const [loadingRec, setLoadingRec] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState('');
  const [copied, setCopied] = useState(false);

  const [error, setError] = useState(null); // { message, guidance, retryable }
  const [notice, setNotice] = useState('');

  // Load verified departments
  useEffect(() => {
    apiRequest('/departments')
      .then((res) => setDepartments(res.departments || []))
      .catch(() => {});
  }, []);

  // Prefill applicant details from profile when signed in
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

  // Load sample or existing saved application from URL query
  useEffect(() => {
    const sample = searchParams.get('sample');
    const editId = searchParams.get('id');
    const preDept = searchParams.get('dept');

    if (sample === 'road') {
      setForm((prev) => ({ ...prev, ...SAMPLES.en }));
      setNotice('Loaded the Slide 8 Road Repair sample. Click "Generate RTI Draft" to create a structured letter.');
    } else if (preDept) {
      setForm((prev) => ({ ...prev, department: preDept }));
    }

    if (editId && isAuthenticated) {
      apiRequest(`/applications/${editId}`)
        .then((res) => {
          const a = res.application;
          setForm({
            id: a.id,
            title: a.title || '',
            department: a.department || '',
            location: a.location || '',
            language: a.language || 'en',
            period: a.period || '',
            description: a.description || '',
            applicantName: a.applicantName || '',
            applicantAddress: a.applicantAddress || '',
            applicantEmail: a.applicantEmail || '',
            applicantPhone: a.applicantPhone || '',
            isBpl: Boolean(a.isBpl),
            status: a.status || 'Draft',
          });
          setDraftText(a.draftText || '');
          setProviderUsed(a.llmProviderUsed || 'builtin');
          setNotice(`Editing saved draft: "${a.title}"`);
        })
        .catch(() => {});
    }
  }, [searchParams, isAuthenticated]);

  // Live quality check whenever user edits the draft
  const runQualityCheck = useCallback(async (text, currentForm) => {
    if (!text.trim()) return;
    try {
      const q = await apiRequest('/ai/quality-check', {
        method: 'POST',
        body: { ...currentForm, draftText: text },
      });
      setQuality(q);
    } catch {
      // silent
    }
  }, []);

  useEffect(() => {
    if (!draftText.trim()) return;
    const t = setTimeout(() => runQualityCheck(draftText, form), 350);
    return () => clearTimeout(t);
  }, [draftText, form.department, form.period, form.applicantName, form.applicantAddress, form.language, runQualityCheck]);

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (error) setError(null);
  };

  const loadSample = (lang) => {
    setForm((prev) => ({ ...prev, ...SAMPLES[lang] }));
    setError(null);
    setNotice(lang === 'hi' ? 'हिंदी रोड रिपेयर उदाहरण लोड हो गया।' : 'Loaded English Road Repair sample.');
  };

  const handleGenerate = async (e) => {
    if (e) e.preventDefault();
    setError(null);
    setNotice('');
    setLoadingDraft(true);
    try {
      const res = await apiRequest('/ai/generate-draft', {
        method: 'POST',
        body: form,
      });
      setDraftText(res.draftText);
      setProviderUsed(res.providerUsed);
      setQuality(res.quality);
      setSuggestions(res.suggestions);
      setNotice('AI-assisted draft generated! Review and edit freely on the right before saving or exporting.');
    } catch (err) {
      // User's input is NEVER lost on failure; provide retry button!
      setError({
        message: err.message,
        guidance: err.data?.guidance || '',
        retryable: Boolean(err.data?.retryable || err.status >= 500),
      });
    } finally {
      setLoadingDraft(false);
    }
  };

  const handleImproveQuery = async () => {
    setError(null);
    setLoadingImprove(true);
    try {
      const res = await apiRequest('/ai/improve-query', {
        method: 'POST',
        body: {
          description: form.description,
          department: form.department,
          language: form.language,
        },
      });
      setSuggestions(res);
    } catch (err) {
      setError({ message: err.message });
    } finally {
      setLoadingImprove(false);
    }
  };

  const handleRecommendDept = async () => {
    setLoadingRec(true);
    try {
      const res = await apiRequest('/ai/recommend-department', {
        method: 'POST',
        body: { query: form.description, location: form.location },
      });
      setRecommendations(res.recommendations || []);
    } catch {
      // silent
    } finally {
      setLoadingRec(false);
    }
  };

  const handleSave = async () => {
    if (!draftText.trim()) {
      setError({ message: 'Generate or enter your draft text before saving.' });
      return;
    }
    if (!isAuthenticated) {
      openAuthModal('login');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload = {
        ...form,
        draftText,
        llmProviderUsed: providerUsed,
        type: 'rti',
      };
      let saved;
      if (form.id) {
        saved = await apiRequest(`/applications/${form.id}`, { method: 'PUT', body: payload });
      } else {
        saved = await apiRequest('/applications', { method: 'POST', body: payload });
        setForm((prev) => ({ ...prev, id: saved.application.id }));
      }
      setNotice(`Saved "${saved.application.title}" to your dashboard.`);
    } catch (err) {
      setError({ message: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async (format) => {
    if (!draftText.trim()) {
      setError({ message: 'Generate or type your draft before exporting.' });
      return;
    }
    setExporting(format);
    setError(null);
    try {
      // Always exports the LATEST edited text in the preview editor!
      await downloadBlob('/ai/export-preview', {
        method: 'POST',
        body: {
          format,
          draftText,
          title: form.title || `RTI_${form.department}`,
          type: 'rti',
          language: form.language,
        },
        fallbackFilename: `smart-rti-draft.${format}`,
      });
      setNotice(`Exported latest edited draft as ${format.toUpperCase()}.`);
    } catch (err) {
      setError({ message: err.message });
    } finally {
      setExporting('');
    }
  };

  const handleCopy = async () => {
    if (!draftText) return;
    await navigator.clipboard.writeText(draftText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const scoreColor =
    !quality
      ? 'text-slate-400'
      : quality.score >= 80
      ? 'text-emerald-600'
      : quality.score >= 60
      ? 'text-amber-600'
      : 'text-rose-600';

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      {/* Top Studio Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-extrabold text-navy-900">Create RTI Application</h2>
          <p className="text-xs text-slate-500">
            Split-view drafting studio • English & हिंदी • Editable preview with live Quality Checker
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => loadSample('en')} className="btn-secondary py-2 text-xs">
            Load EN Sample
          </button>
          <button type="button" onClick={() => loadSample('hi')} className="btn-secondary py-2 text-xs">
            हिंदी उदाहरण लोड करें
          </button>
        </div>
      </div>

      {/* Notices & Errors */}
      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div className="flex flex-col gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <div>
              <p className="font-semibold">{error.message}</p>
              {error.guidance && <p className="mt-0.5 text-rose-700">{error.guidance}</p>}
            </div>
          </div>
          {error.retryable && (
            <button onClick={() => handleGenerate()} className="btn-secondary shrink-0 border-rose-300 text-rose-700">
              <RefreshCw className="h-3.5 w-3.5" />
              Retry (Input Preserved)
            </button>
          )}
        </div>
      )}

      {/* Split-View Workspace matching Slide 3 & 8 */}
      <div className="grid gap-6 xl:grid-cols-12">
        {/* LEFT COLUMN — Input Form */}
        <form onSubmit={handleGenerate} className="card space-y-4 p-5 xl:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-navy-900">1. Application Details</h3>
            <div className="inline-flex rounded-lg bg-slate-100 p-0.5">
              {['en', 'hi'].map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => updateField('language', lang)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                    form.language === lang ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500'
                  }`}
                >
                  {lang === 'en' ? 'English' : 'हिंदी'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="label">Draft Title (Optional)</label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => updateField('title', e.target.value)}
              className="input"
              placeholder="e.g. Road Repair Work — Ward 14"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Department / Public Authority *
              </label>
              <button
                type="button"
                onClick={handleRecommendDept}
                disabled={loadingRec || !form.description.trim()}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:underline disabled:opacity-40"
              >
                <Building2 className="h-3 w-3" />
                {loadingRec ? 'Matching...' : 'Recommend'}
              </button>
            </div>
            <input
              list="rti-departments"
              value={form.department}
              onChange={(e) => updateField('department', e.target.value)}
              className="input"
              placeholder="Select or type department name"
            />
            <datalist id="rti-departments">
              {departments.map((d) => (
                <option key={d.id} value={d.name} />
              ))}
            </datalist>

            {recommendations.length > 0 && (
              <div className="mt-2 rounded-xl border border-blue-100 bg-blue-50/70 p-2.5">
                <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wide text-blue-800">
                  Suggested Authorities (Verify Jurisdiction)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {recommendations.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        updateField('department', r.name);
                        setRecommendations([]);
                      }}
                      className="rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-[11px] font-medium text-blue-800 hover:bg-blue-100"
                    >
                      {r.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Location / City / District</label>
              <input
                type="text"
                value={form.location}
                onChange={(e) => updateField('location', e.target.value)}
                className="input"
                placeholder="e.g. Bhopal, MP"
              />
            </div>
            <div>
              <label className="label">Time Period / Year</label>
              <input
                type="text"
                value={form.period}
                onChange={(e) => updateField('period', e.target.value)}
                className="input"
                placeholder="e.g. April 2025 – March 2026"
              />
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Describe the Information You Need *
              </label>
              <button
                type="button"
                onClick={handleImproveQuery}
                disabled={loadingImprove || !form.description.trim()}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:underline disabled:opacity-40"
              >
                <Wand2 className="h-3 w-3" />
                {loadingImprove ? 'Checking...' : 'Improve Query'}
              </button>
            </div>
            <textarea
              rows={4}
              value={form.description}
              onChange={(e) => updateField('description', e.target.value)}
              className="input resize-y"
              placeholder={
                form.language === 'hi'
                  ? 'उदाहरण: कृपया मेरे वार्ड में सड़क मरम्मत कार्य, कार्य आदेश, ठेकेदार और व्यय की जानकारी दें...'
                  : 'Example: I want to know how much money was spent on repairing roads in my area, including work order and contractor details...'
              }
            />
          </div>

          {/* Query Improver Output */}
          {suggestions && (suggestions.clarificationQuestions?.length > 0 || suggestions.isVague) && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5 text-xs text-indigo-950">
              <p className="flex items-center gap-1.5 font-bold text-indigo-800">
                <Wand2 className="h-3.5 w-3.5" />
                Query Improver Tips (AI Suggestion)
              </p>
              {suggestions.clarificationQuestions?.length > 0 && (
                <ul className="mt-2 list-disc space-y-1 pl-4 text-indigo-900/90">
                  {suggestions.clarificationQuestions.map((q, i) => (
                    <li key={i}>{q}</li>
                  ))}
                </ul>
              )}
              {suggestions.improvedDescription && suggestions.improvedDescription !== form.description.trim() && (
                <button
                  type="button"
                  onClick={() => updateField('description', suggestions.improvedDescription)}
                  className="mt-2.5 rounded-lg border border-indigo-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                >
                  Apply Improved Framing
                </button>
              )}
            </div>
          )}

          {/* Applicant Details */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="mb-2.5 text-xs font-bold text-slate-700">Applicant Details (For Letter Footer)</p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                value={form.applicantName}
                onChange={(e) => updateField('applicantName', e.target.value)}
                className="input py-2 text-xs"
                placeholder="Full Name"
              />
              <input
                type="text"
                value={form.applicantPhone}
                onChange={(e) => updateField('applicantPhone', e.target.value)}
                className="input py-2 text-xs"
                placeholder="Phone (optional)"
              />
              <input
                type="email"
                value={form.applicantEmail}
                onChange={(e) => updateField('applicantEmail', e.target.value)}
                className="input py-2 text-xs sm:col-span-2"
                placeholder="Email (optional)"
              />
              <textarea
                rows={2}
                value={form.applicantAddress}
                onChange={(e) => updateField('applicantAddress', e.target.value)}
                className="input py-2 text-xs sm:col-span-2"
                placeholder="Postal Address (for receiving official reply)"
              />
            </div>
            <label className="mt-2.5 flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={form.isBpl}
                onChange={(e) => updateField('isBpl', e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span>Claim BPL Fee Exemption (requires valid BPL proof attached)</span>
            </label>
          </div>

          <button type="submit" disabled={loadingDraft} className="btn-primary w-full py-3 text-sm">
            <Sparkles className="h-4 w-4" />
            <span>
              {loadingDraft
                ? form.language === 'hi'
                  ? 'ड्राफ्ट तैयार हो रहा है...'
                  : 'Generating Structured Draft...'
                : form.language === 'hi'
                ? 'आरटीआई आवेदन ड्राफ्ट बनाएं'
                : 'Generate RTI Application'}
            </span>
          </button>
        </form>

        {/* RIGHT COLUMN — Editable Preview + Quality Checker */}
        <div className="space-y-5 xl:col-span-7">
          <div className="card flex flex-col p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-navy-900">2. Editable Draft Preview</h3>
                <p className="text-[11px] text-slate-500">
                  AI output is fully editable • Provider:{' '}
                  <span className="font-semibold uppercase text-blue-700">{providerUsed}</span>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  disabled={!draftText}
                  className="btn-secondary px-3 py-1.5 text-xs"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving || !draftText}
                  className="btn-navy px-3 py-1.5 text-xs"
                >
                  <Save className="h-3.5 w-3.5" />
                  {saving ? 'Saving...' : form.id ? 'Update Draft' : 'Save Draft'}
                </button>
                <button
                  type="button"
                  onClick={() => handleExport('pdf')}
                  disabled={Boolean(exporting) || !draftText}
                  className="btn-secondary px-3 py-1.5 text-xs"
                >
                  <FileDown className="h-3.5 w-3.5 text-rose-600" />
                  {exporting === 'pdf' ? 'Exporting...' : 'PDF'}
                </button>
                <button
                  type="button"
                  onClick={() => handleExport('docx')}
                  disabled={Boolean(exporting) || !draftText}
                  className="btn-secondary px-3 py-1.5 text-xs"
                >
                  <FileDown className="h-3.5 w-3.5 text-blue-600" />
                  {exporting === 'docx' ? 'Exporting...' : 'DOCX'}
                </button>
              </div>
            </div>

            <textarea
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              rows={17}
              className="w-full flex-1 resize-y rounded-xl border border-slate-200 bg-slate-50/50 p-4 font-sans text-sm leading-relaxed text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              placeholder={
                form.language === 'hi'
                  ? 'आपका संरचित हिंदी आरटीआई आवेदन ड्राफ्ट यहां दिखाई देगा। आप यहां हर पंक्ति सीधे संपादित कर सकते हैं...'
                  : 'Your structured RTI application draft will appear here. Click "Generate RTI Application" or start typing — every edit is preserved in PDF/DOCX exports.'
              }
            />

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <Info className="h-3.5 w-3.5 text-blue-500" />
                Drafting & guidance only — verify facts and submit via the official RTI channel.
              </span>
              {form.id && (
                <button
                  type="button"
                  onClick={() => navigate('/dashboard')}
                  className="font-semibold text-blue-600 hover:underline"
                >
                  View in My Applications →
                </button>
              )}
            </div>
          </div>

          {/* Quality Checker Panel */}
          <div className="card p-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-navy-900">Application Quality Checker</h3>
                <p className="text-xs text-slate-500">Real-time completeness & RTI Act compliance checklist</p>
              </div>
              <div className="text-right">
                <span className={`text-2xl font-extrabold ${scoreColor}`}>
                  {quality ? `${quality.score}%` : '--'}
                </span>
                {quality && <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{quality.grade}</p>}
              </div>
            </div>

            {quality ? (
              <>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      quality.score >= 80
                        ? 'bg-emerald-500'
                        : quality.score >= 60
                        ? 'bg-amber-500'
                        : 'bg-rose-500'
                    }`}
                    style={{ width: `${quality.score}%` }}
                  />
                </div>
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  {quality.checks.map((c) => (
                    <div
                      key={c.id}
                      className={`flex items-start gap-2 rounded-xl border p-2.5 text-xs ${
                        c.passed
                          ? 'border-emerald-200 bg-emerald-50/50 text-emerald-900'
                          : 'border-amber-200 bg-amber-50/50 text-amber-950'
                      }`}
                    >
                      {c.passed ? (
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      ) : (
                        <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                      )}
                      <div>
                        <p className="font-semibold">{c.label}</p>
                        {!c.passed && <p className="mt-0.5 text-[11px] text-amber-800">{c.tip}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className="mt-3 text-xs text-slate-400">
                Generate a draft or type in the editor above to view your live quality checklist.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
