import React from 'react';
import { Link } from 'react-router-dom';
import {
  FilePlus2,
  MessageSquareText,
  FileSearch,
  Scale,
  FolderKanban,
  Building2,
  LayoutDashboard,
  Sparkles,
  CheckCircle2,
  Languages,
  ShieldCheck,
  ArrowRight,
  FileDown,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const MODULES = [
  {
    title: 'AI RTI Generator',
    desc: 'Turns your plain-language description into a structured, formal RTI Act 2005 draft.',
    icon: Sparkles,
    to: '/create',
    group: 'Core',
  },
  {
    title: 'Multilingual Assistant',
    desc: 'Accepts Hindi or English input and generates clean applications in the selected language.',
    icon: Languages,
    to: '/create',
    group: 'Core',
  },
  {
    title: 'Query Improver',
    desc: 'Flags vague or "why" queries and suggests specific existing records under Section 2(f).',
    icon: CheckCircle2,
    to: '/create',
    group: 'Core',
  },
  {
    title: 'Quality Checker',
    desc: 'Checks required fields, date period, clarity, fee clause, and formal structure with a live score.',
    icon: ShieldCheck,
    to: '/create',
    group: 'Core',
  },
  {
    title: 'RTI Chatbot',
    desc: 'Answers process questions on fees, timelines, exemptions, and appeals using verified references.',
    icon: MessageSquareText,
    to: '/chatbot',
    group: 'Advanced',
  },
  {
    title: 'Department Recommender',
    desc: 'Matches your topic and location against verified public authorities and PIO designations.',
    icon: Building2,
    to: '/departments',
    group: 'Advanced',
  },
  {
    title: 'Reply Analyzer',
    desc: 'Extracts text from PDF/TXT replies, detects legal sections, and gives plain-language summaries.',
    icon: FileSearch,
    to: '/reply-analyzer',
    group: 'Advanced',
  },
  {
    title: 'First Appeal Helper',
    desc: 'Prepares an editable Section 19(1) First Appeal draft if a reply is delayed or refused.',
    icon: Scale,
    to: '/first-appeal',
    group: 'Advanced',
  },
  {
    title: 'User Dashboard & Tracker',
    desc: 'Saves drafts, updates statuses manually, tracks deadlines, and exports PDF or DOCX.',
    icon: FolderKanban,
    to: '/dashboard',
    group: 'Platform',
  },
  {
    title: 'Admin Dashboard',
    desc: 'Manages verified department data and monitors API health, language usage, and draft metrics.',
    icon: LayoutDashboard,
    to: '/admin',
    group: 'Platform',
  },
];

const STEPS = [
  { num: '01', title: 'Describe Your Need', desc: 'Write simply in English or Hindi—no legal formatting needed.' },
  { num: '02', title: 'AI Drafts & Checks', desc: 'Generate structured record requests, improve vague terms & score quality.' },
  { num: '03', title: 'Review & Edit Live', desc: 'Edit every line directly, verify department details, and save to your tracker.' },
  { num: '04', title: 'Export & Submit', desc: 'Download clean PDF/DOCX and submit via the official RTI portal or post.' },
];

export default function HomePage() {
  const { uiLang } = useAuth();

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-navy-950 via-navy-900 to-blue-900 p-6 text-white shadow-elevated sm:p-10">
        <div className="pointer-events-none absolute -right-16 -top-16 h-72 w-72 rounded-full bg-blue-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 left-1/3 h-64 w-64 rounded-full bg-sky-400/15 blur-3xl" />

        <div className="relative grid items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-blue-500/15 px-3.5 py-1 text-xs font-semibold text-blue-200">
              <Sparkles className="h-3.5 w-3.5" />
              <span>RTI Act, 2005 • Bilingual AI Assistant (EN / हिंदी)</span>
            </div>

            <h2 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
              {uiLang === 'hi' ? (
                <>
                  सूचना का अधिकार अब <span className="text-sky-300">सरल और स्मार्ट</span>
                </>
              ) : (
                <>
                  Making the Right to Information{' '}
                  <span className="text-sky-300">Clear & Accessible</span>
                </>
              )}
            </h2>

            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-blue-100/90 sm:text-base">
              {uiLang === 'hi'
                ? 'साधारण हिंदी या अंग्रेजी में अपनी आवश्यकता लिखें। SMART RTI उसे सटीक, संपादन योग्य आरटीआई आवेदन ड्राफ्ट में बदलता है, गुणवत्ता जांचता है, सरकारी उत्तरों का सार बताता है और PDF/DOCX में निर्यात करता है।'
                : 'Describe the information you need in plain English or Hindi. SMART RTI turns it into a structured, editable RTI draft, checks completeness, summarizes government replies, and exports ready-to-review PDF or DOCX documents.'}
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/create"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-navy-900 shadow-lg transition hover:bg-blue-50"
              >
                <FilePlus2 className="h-4 w-4 text-blue-600" />
                <span>{uiLang === 'hi' ? 'नया आरटीआई ड्राफ्ट बनाएं' : 'Create RTI Application'}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/create?sample=road"
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/20"
              >
                <FileDown className="h-4 w-4" />
                <span>Try Road Repair Sample</span>
              </Link>
              <Link
                to="/chatbot"
                className="inline-flex items-center gap-2 rounded-xl border border-blue-400/30 bg-blue-600/30 px-4 py-3 text-sm font-semibold text-blue-100 transition hover:bg-blue-600/50"
              >
                <MessageSquareText className="h-4 w-4" />
                <span>Ask RTI Chatbot</span>
              </Link>
            </div>
          </div>

          {/* Illustrative Draft Preview Card (echoing Slide 8 sample) */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-white/15 bg-white p-5 text-slate-800 shadow-2xl">
              <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                  <span className="ml-1 text-[11px] font-semibold text-slate-500">Live Draft Preview</span>
                </div>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                  Quality 95/100
                </span>
              </div>
              <pre className="whitespace-pre-wrap font-sans text-[11.5px] leading-relaxed text-slate-700">
{`To,
The Public Information Officer,
Municipal Corporation, [City]

Subject: Request for information under the RTI Act, 2005

Please provide the following records relating to road repair work on [Street/Area] during [period]:
1. Copy of the approved work order and administrative sanction.
2. Name of the contractor / executing agency.
3. Recorded start date and completion status.
4. Copies of bills and expenditure records.
5. Copy of the inspection or completion report, if available.`}
              </pre>
              <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[10px] text-slate-500">
                <span>Editable • PDF & DOCX Export</span>
                <span className="font-semibold text-blue-600">AI-Assisted Draft</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Step Workflow */}
      <section>
        <div className="mb-4 flex items-end justify-between">
          <div>
            <h3 className="text-lg font-bold text-navy-900">How SMART RTI Works</h3>
            <p className="text-xs text-slate-500">Guided end-to-end drafting workflow from plain language to export</p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s) => (
            <div key={s.num} className="card p-5">
              <span className="inline-block rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-extrabold text-blue-700">
                {s.num}
              </span>
              <h4 className="mt-3 text-sm font-bold text-navy-900">{s.title}</h4>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* All 10 Modules Grid */}
      <section>
        <div className="mb-4">
          <h3 className="text-lg font-bold text-navy-900">Complete Platform Modules</h3>
          <p className="text-xs text-slate-500">All Core, Advanced, and Platform modules integrated in one workspace</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {MODULES.map((m) => {
            const Icon = m.icon;
            const badgeColor =
              m.group === 'Core'
                ? 'bg-blue-50 text-blue-700 ring-blue-200'
                : m.group === 'Advanced'
                ? 'bg-indigo-50 text-indigo-700 ring-indigo-200'
                : 'bg-emerald-50 text-emerald-700 ring-emerald-200';
            return (
              <Link
                key={m.title}
                to={m.to}
                className="card group flex flex-col p-4 transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
              >
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-900 text-blue-200 transition group-hover:bg-blue-600 group-hover:text-white">
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ${badgeColor}`}>
                    {m.group}
                  </span>
                </div>
                <h4 className="text-sm font-bold text-navy-900 group-hover:text-blue-700">{m.title}</h4>
                <p className="mt-1.5 flex-1 text-xs leading-relaxed text-slate-600">{m.desc}</p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Responsible Use Notice */}
      <section className="rounded-2xl border border-amber-200 bg-amber-50/80 p-5 text-xs leading-relaxed text-amber-950">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-bold text-amber-900">Scope & Responsible Use Disclaimer</p>
            <p className="mt-0.5 text-amber-800">
              SMART RTI is a <strong>drafting and guidance assistant only</strong>. It does not file applications on your behalf, guarantee legal outcomes, or replace official jurisdiction verification. Avoid uploading unnecessary sensitive personal data.
            </p>
          </div>
          <Link to="/help" className="btn-secondary shrink-0 border-amber-300 bg-white text-amber-900 hover:bg-amber-100">
            Read RTI Guide
          </Link>
        </div>
      </section>
    </div>
  );
}
