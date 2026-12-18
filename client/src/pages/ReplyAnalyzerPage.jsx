import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileSearch,
  Upload,
  AlertTriangle,
  CheckCircle2,
  Scale,
  Calendar,
  IndianRupee,
  ArrowRight,
  FileText,
} from 'lucide-react';
import { apiRequest } from '../lib/api';

const SAMPLE_REPLY = `Office of the Public Information Officer,
Municipal Corporation, Bhopal
Letter No.: MC/RTI/2026/412 | Date: 18/02/2026

Subject: Reply to your RTI application dated 15/01/2026.

Sir/Madam,
With reference to your RTI application regarding road repair work, information on Point 1 (copy of work order) is enclosed subject to deposit of additional copying fee of Rs. 24/- under Section 7(3) of the RTI Act, 2005 (12 pages @ Rs. 2/page).

Information on Point 3 (contractor personal mobile & bank details) is denied under Section 8(1)(j) as personal information unrelated to public activity. Point 4 has been transferred to the Public Works Department (PWD) under Section 6(3) of the Act.

If you are dissatisfied with this response, you may file a First Appeal under Section 19(1) before the First Appellate Authority (FAA), Commissioner Office, within 30 days of receipt of this letter.`;

export default function ReplyAnalyzerPage() {
  const [file, setFile] = useState(null);
  const [pastedText, setPastedText] = useState('');
  const [language, setLanguage] = useState('en');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const handleFileChange = (e) => {
    const selected = e.target.files?.[0] || null;
    setError('');
    setFile(selected);
  };

  const handleAnalyze = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append('language', language);
      if (file) {
        fd.append('file', file);
      } else {
        fd.append('text', pastedText);
      }
      const res = await apiRequest('/replies/analyze', {
        method: 'POST',
        body: fd,
      });
      setResult(res);
    } catch (err) {
      setError(err.message || 'Unable to analyze the uploaded reply.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-extrabold text-navy-900">Government Reply Analyzer</h2>
          <p className="text-xs text-slate-500">
            Upload a PDF/TXT reply or paste text to extract RTI Act legal terms & plain-language summary
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFile(null);
            setPastedText(SAMPLE_REPLY);
            setError('');
          }}
          className="btn-secondary py-2 text-xs"
        >
          Load Sample Official Reply
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Upload / Paste Form */}
        <form onSubmit={handleAnalyze} className="card space-y-4 p-5 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-navy-900">Upload or Paste Reply</h3>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700"
            >
              <option value="en">English</option>
              <option value="hi">हिंदी</option>
            </select>
          </div>

          <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center transition hover:border-blue-400 hover:bg-blue-50/40">
            <Upload className="h-8 w-8 text-blue-600" />
            <p className="mt-2 text-xs font-semibold text-slate-800">
              {file ? file.name : 'Click to upload PDF or TXT file'}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">Accepted: .pdf, .txt • Max 5 MB</p>
            <input
              type="file"
              accept=".pdf,.txt,application/pdf,text/plain"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
          {file && (
            <div className="flex items-center justify-between rounded-xl bg-blue-50 px-3 py-2 text-xs text-blue-800">
              <span className="truncate font-medium">
                {file.name} ({Math.max(1, Math.round(file.size / 1024))} KB)
              </span>
              <button
                type="button"
                onClick={() => setFile(null)}
                className="ml-2 font-bold text-blue-700 hover:underline"
              >
                Remove
              </button>
            </div>
          )}

          <div className="relative text-center text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            <span className="bg-white px-2">OR paste reply text</span>
          </div>

          <textarea
            rows={8}
            value={pastedText}
            onChange={(e) => {
              setPastedText(e.target.value);
              if (file) setFile(null);
            }}
            className="input resize-y text-xs leading-relaxed"
            placeholder="Paste the text of the PIO's reply letter here..."
          />

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button type="submit" disabled={loading || (!file && pastedText.trim().length < 15)} className="btn-primary w-full py-3">
            <FileSearch className="h-4 w-4" />
            <span>{loading ? 'Analyzing Reply...' : 'Analyze & Summarize Reply'}</span>
          </button>

          <p className="text-[10px] leading-relaxed text-slate-500">
            Security note: Unsupported file types and oversized uploads are rejected safely. Avoid uploading unnecessary sensitive IDs.
          </p>
        </form>

        {/* Analysis Output */}
        <div className="space-y-5 lg:col-span-7">
          {!result ? (
            <div className="card flex h-full min-h-[360px] flex-col items-center justify-center p-8 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                <FileText className="h-7 w-7" />
              </div>
              <h3 className="mt-4 text-sm font-bold text-navy-900">Ready to Analyze a Government Reply</h3>
              <p className="mt-1 max-w-md text-xs text-slate-500">
                Upload a PDF/TXT response from the PIO or click "Load Sample Official Reply" to see how legal sections like 8(1)(j), 6(3), 7(3), and 19(1) are explained in plain language.
              </p>
            </div>
          ) : (
            <>
              <div className="card p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Detected Outcome ({result.fileName})
                    </p>
                    <h3 className="text-base font-extrabold text-navy-900">{result.summary.outcomeType}</h3>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ring-1 ${
                      result.summary.recommendAppeal
                        ? 'bg-amber-50 text-amber-800 ring-amber-200'
                        : 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                    }`}
                  >
                    {result.summary.recommendAppeal ? 'Review for First Appeal' : 'Standard Reply'}
                  </span>
                </div>

                <div className="mt-4 rounded-xl bg-blue-50/70 p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-blue-800">Plain-Language Summary</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-800">{result.summary.plainSummary}</p>
                </div>

                {(result.summary.datesFound?.length > 0 || result.summary.amountsFound?.length > 0) && (
                  <div className="mt-4 flex flex-wrap gap-3">
                    {result.summary.datesFound?.length > 0 && (
                      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                        <Calendar className="h-4 w-4 text-blue-600" />
                        <span className="font-semibold text-slate-700">Dates:</span>
                        <span className="text-slate-600">{result.summary.datesFound.join(', ')}</span>
                      </div>
                    )}
                    {result.summary.amountsFound?.length > 0 && (
                      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                        <IndianRupee className="h-4 w-4 text-emerald-600" />
                        <span className="font-semibold text-slate-700">Amounts:</span>
                        <span className="text-slate-600">{result.summary.amountsFound.join(', ')}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Detected Legal Sections */}
                {result.summary.sectionsDetected?.length > 0 && (
                  <div className="mt-5">
                    <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wide text-slate-600">
                      Legal Terms & Sections Explained
                    </h4>
                    <div className="space-y-2">
                      {result.summary.sectionsDetected.map((s, i) => (
                        <div key={i} className="rounded-xl border border-slate-200 bg-white p-3 text-xs">
                          <span className="inline-block rounded-md bg-navy-900 px-2 py-0.5 text-[10px] font-bold text-white">
                            {s.term}
                          </span>
                          <p className="mt-1.5 text-slate-700">{s.explanation}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Recommended Next Actions */}
                <div className="mt-5">
                  <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-600">Recommended Next Steps</h4>
                  <ul className="space-y-1.5">
                    {result.summary.recommendedActions.map((act, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-slate-700">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span>{act}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {result.summary.recommendAppeal && (
                  <div className="mt-5 flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 p-3.5">
                    <div className="flex items-center gap-2 text-xs text-amber-900">
                      <Scale className="h-4 w-4 text-amber-700" />
                      <span className="font-semibold">Part of the request appears denied or incomplete.</span>
                    </div>
                    <Link to="/first-appeal" className="btn-navy py-2 text-xs">
                      Draft First Appeal
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                )}

                <p className="mt-4 text-[10px] text-slate-400">{result.summary.disclaimer}</p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
