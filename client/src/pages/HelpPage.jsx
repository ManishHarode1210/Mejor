import React, { useEffect, useState } from 'react';
import { BookOpen, ExternalLink, ShieldCheck, AlertTriangle } from 'lucide-react';
import { apiRequest } from '../lib/api';

export default function HelpPage() {
  const [topics, setTopics] = useState([]);

  useEffect(() => {
    apiRequest('/departments/knowledge-base')
      .then((res) => setTopics(res.topics || []))
      .catch(() => {});
  }, []);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h2 className="text-xl font-extrabold text-navy-900">Help, RTI Act 2005 Guide & Official Portals</h2>
        <p className="text-xs text-slate-500">
          Verified reference material powering SMART RTI’s chatbot and drafting guidance
        </p>
      </div>

      {/* Official Portals */}
      <div className="card grid gap-4 p-5 sm:grid-cols-2">
        <a
          href="https://rtionline.gov.in"
          target="_blank"
          rel="noreferrer"
          className="flex items-start justify-between rounded-xl border border-blue-200 bg-blue-50/70 p-4 transition hover:bg-blue-100/70"
        >
          <div>
            <p className="text-sm font-bold text-navy-900">RTI Online (Central Govt.)</p>
            <p className="mt-1 text-xs text-slate-600">Official Government of India portal for Central Ministries & Departments.</p>
          </div>
          <ExternalLink className="h-4 w-4 shrink-0 text-blue-700" />
        </a>
        <a
          href="https://cic.gov.in"
          target="_blank"
          rel="noreferrer"
          className="flex items-start justify-between rounded-xl border border-slate-200 bg-slate-50 p-4 transition hover:bg-slate-100"
        >
          <div>
            <p className="text-sm font-bold text-navy-900">Central Information Commission</p>
            <p className="mt-1 text-xs text-slate-600">Second Appeal filing, decisions, and statutory RTI Act, 2005 resources.</p>
          </div>
          <ExternalLink className="h-4 w-4 shrink-0 text-slate-600" />
        </a>
      </div>

      {/* Reference Cards */}
      <div className="grid gap-4 md:grid-cols-2">
        {topics.map((t) => (
          <div key={t.id} className="card p-5">
            <div className="flex items-center gap-2 text-blue-700">
              <BookOpen className="h-4 w-4" />
              <h3 className="text-sm font-bold text-navy-900">{t.title}</h3>
            </div>
            <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-slate-700">{t.answer}</p>
            <p className="mt-3 inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600">
              <ShieldCheck className="h-3 w-3 text-emerald-600" />
              {t.reference}
            </p>
          </div>
        ))}
      </div>

      {/* Limitations & Responsible Use */}
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-xs text-amber-950">
        <p className="flex items-center gap-2 font-bold text-amber-900">
          <AlertTriangle className="h-4 w-4" />
          Limitations & Responsible Use
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-amber-900/90">
          <li>AI may generate incomplete or inaccurate text; every draft requires human review before filing.</li>
          <li>Department suggestions must be verified against official jurisdiction information.</li>
          <li>SMART RTI does not itself submit RTI applications or guarantee live official portal status.</li>
          <li>Avoid uploading unnecessary sensitive personal identification numbers or confidential documents.</li>
        </ul>
      </div>
    </div>
  );
}
