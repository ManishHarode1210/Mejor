import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Search, ShieldCheck, ExternalLink, Sparkles, ArrowRight } from 'lucide-react';
import { apiRequest } from '../lib/api';

export default function DepartmentsPage() {
  const [departments, setDepartments] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [issueQuery, setIssueQuery] = useState('');
  const [recommended, setRecommended] = useState([]);
  const [loadingRec, setLoadingRec] = useState(false);

  useEffect(() => {
    apiRequest('/departments')
      .then((res) => setDepartments(res.departments || []))
      .catch(() => {});
  }, []);

  const categories = ['All', ...new Set(departments.map((d) => d.category).filter(Boolean))];

  const filtered = departments.filter((d) => {
    const matchCat = category === 'All' || d.category === category;
    const q = search.toLowerCase();
    const matchSearch =
      !q ||
      d.name.toLowerCase().includes(q) ||
      d.category.toLowerCase().includes(q) ||
      (d.topics || []).some((t) => t.toLowerCase().includes(q));
    return matchCat && matchSearch;
  });

  const handleRecommend = async (e) => {
    e.preventDefault();
    if (!issueQuery.trim()) return;
    setLoadingRec(true);
    try {
      const res = await apiRequest('/ai/recommend-department', {
        method: 'POST',
        body: { query: issueQuery },
      });
      setRecommended(res.recommendations || []);
    } finally {
      setLoadingRec(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div>
        <h2 className="text-xl font-extrabold text-navy-900">Verified Department Directory & Recommender</h2>
        <p className="text-xs text-slate-500">
          Find the likely public authority and PIO designation for your topic (verify official jurisdiction before filing)
        </p>
      </div>

      {/* Topic-based Recommender Box */}
      <form
        onSubmit={handleRecommend}
        className="rounded-2xl bg-gradient-to-r from-navy-900 to-blue-900 p-5 text-white shadow-card"
      >
        <p className="flex items-center gap-2 text-sm font-bold">
          <Sparkles className="h-4 w-4 text-sky-300" />
          Not sure which department holds your records?
        </p>
        <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
          <input
            type="text"
            value={issueQuery}
            onChange={(e) => setIssueQuery(e.target.value)}
            className="flex-1 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm text-white placeholder-blue-200/70 focus:border-sky-300 focus:outline-none"
            placeholder="Describe your issue (e.g., street light not working, scholarship delayed, passport verification)..."
          />
          <button type="submit" disabled={loadingRec} className="rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-navy-900 hover:bg-blue-50">
            {loadingRec ? 'Matching...' : 'Recommend Authority'}
          </button>
        </div>

        {recommended.length > 0 && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {recommended.map((r) => (
              <div key={r.id} className="rounded-xl border border-white/15 bg-white/10 p-3 text-xs backdrop-blur">
                <p className="font-bold text-white">{r.name}</p>
                <p className="mt-1 text-blue-100/80">{r.pioDesignation}</p>
                <Link
                  to={`/create?dept=${encodeURIComponent(r.name)}`}
                  className="mt-2 inline-flex items-center gap-1 font-semibold text-sky-300 hover:underline"
                >
                  Draft RTI <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            ))}
          </div>
        )}
      </form>

      {/* Filter & Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input pl-10"
            placeholder="Search department, category, or topic keyword..."
          />
        </div>
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="input sm:w-56">
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {/* Directory Grid */}
      <div className="grid gap-4 md:grid-cols-2">
        {filtered.map((dept) => (
          <div key={dept.id} className="card flex flex-col p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                  <Building2 className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-navy-900">{dept.name}</h3>
                  <p className="text-[11px] text-slate-500">
                    {dept.level} • {dept.category}
                  </p>
                </div>
              </div>
              {dept.verified && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                  <ShieldCheck className="h-3 w-3" /> Verified
                </span>
              )}
            </div>

            <div className="mt-3 space-y-1.5 text-xs text-slate-600">
              <p>
                <strong className="text-slate-800">PIO:</strong> {dept.pioDesignation}
              </p>
              {dept.faaDesignation && (
                <p>
                  <strong className="text-slate-800">FAA:</strong> {dept.faaDesignation}
                </p>
              )}
              {dept.notes && <p className="text-[11px] text-slate-500">{dept.notes}</p>}
            </div>

            {dept.sampleRecords?.length > 0 && (
              <div className="mt-3 rounded-xl bg-slate-50 p-3">
                <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                  Commonly Requested Records
                </p>
                <ul className="list-disc space-y-0.5 pl-4 text-[11px] text-slate-600">
                  {dept.sampleRecords.slice(0, 3).map((rec, i) => (
                    <li key={i}>{rec}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
              <a
                href={dept.officialPortal || 'https://rtionline.gov.in'}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-blue-700"
              >
                Official Portal <ExternalLink className="h-3 w-3" />
              </a>
              <Link
                to={`/create?dept=${encodeURIComponent(dept.name)}`}
                className="btn-primary px-3 py-1.5 text-xs"
              >
                Draft RTI Here
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
