import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FolderKanban,
  FilePlus2,
  FileDown,
  Pencil,
  Trash2,
  Lock,
  Search,
  Scale,
  CheckCircle2,
  Clock,
  FileText,
} from 'lucide-react';
import { apiRequest, downloadBlob } from '../lib/api';
import { useAuth } from '../context/AuthContext';

const STATUS_OPTIONS = [
  'Draft',
  'Reviewed & Ready',
  'Submitted Externally',
  'Reply Received',
  'First Appeal Drafted',
  'Closed',
];

const STATUS_COLORS = {
  Draft: 'bg-slate-100 text-slate-700',
  'Reviewed & Ready': 'bg-blue-50 text-blue-700 ring-1 ring-blue-200',
  'Submitted Externally': 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200',
  'Reply Received': 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  'First Appeal Drafted': 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
  Closed: 'bg-slate-200 text-slate-600',
};

export default function DashboardPage() {
  const { isAuthenticated, openAuthModal } = useAuth();
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [error, setError] = useState('');

  const loadApps = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest('/applications');
      setApplications(res.applications || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadApps();
  }, [loadApps]);

  const handleStatusChange = async (id, status) => {
    try {
      const res = await apiRequest(`/applications/${id}`, {
        method: 'PUT',
        body: { status },
      });
      setApplications((prev) => prev.map((a) => (a.id === id ? res.application : a)));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (id, title) => {
    if (!window.confirm(`Delete "${title}" permanently?`)) return;
    try {
      await apiRequest(`/applications/${id}`, { method: 'DELETE' });
      setApplications((prev) => prev.filter((a) => a.id !== id));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleExport = async (app, format) => {
    try {
      await downloadBlob(`/applications/${app.id}/export?format=${format}`, {
        fallbackFilename: `${app.title}.${format}`,
      });
    } catch (err) {
      setError(err.message);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-xl py-12">
        <div className="card p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-navy-900 text-blue-200">
            <Lock className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-xl font-extrabold text-navy-900">Sign In to View Your Saved Applications</h2>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">
            Your RTI drafts, status history, and uploaded replies are private and protected by authentication. Sign in or use the seeded Demo Citizen account to explore the tracker.
          </p>
          <button onClick={() => openAuthModal('login')} className="btn-primary mt-6 px-6 py-3">
            Sign In / Register
          </button>
        </div>
      </div>
    );
  }

  const filtered = applications.filter((a) => {
    const matchStatus = statusFilter === 'All' || a.status === statusFilter;
    const q = search.toLowerCase();
    const matchSearch =
      !q || a.title.toLowerCase().includes(q) || a.department.toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  const stats = [
    { label: 'Total Saved', value: applications.length, icon: FileText, color: 'text-navy-900' },
    {
      label: 'Ready / Drafts',
      value: applications.filter((a) => a.status === 'Draft' || a.status === 'Reviewed & Ready').length,
      icon: Clock,
      color: 'text-blue-700',
    },
    {
      label: 'Submitted Externally',
      value: applications.filter((a) => a.status === 'Submitted Externally').length,
      icon: CheckCircle2,
      color: 'text-indigo-700',
    },
    {
      label: 'First Appeals',
      value: applications.filter((a) => a.type === 'first_appeal' || a.status === 'First Appeal Drafted').length,
      icon: Scale,
      color: 'text-amber-700',
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-extrabold text-navy-900">My Applications & Tracker</h2>
          <p className="text-xs text-slate-500">
            Manually track status after submitting on the official RTI portal (SMART RTI does not pull live portal status)
          </p>
        </div>
        <Link to="/create" className="btn-primary">
          <FilePlus2 className="h-4 w-4" />
          New RTI Draft
        </Link>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.label} className="card p-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-500">{s.label}</p>
                <Icon className="h-4 w-4 text-slate-400" />
              </div>
              <p className={`mt-2 text-2xl font-extrabold ${s.color}`}>{s.value}</p>
            </div>
          );
        })}
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input pl-10"
            placeholder="Search by title or department..."
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="input sm:w-56"
        >
          <option value="All">All Statuses</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">{error}</div>
      )}

      {/* Applications Table / Cards */}
      {loading ? (
        <div className="card p-10 text-center text-sm text-slate-500">Loading your applications...</div>
      ) : filtered.length === 0 ? (
        <div className="card p-10 text-center">
          <FolderKanban className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 text-sm font-bold text-navy-900">No applications found</p>
          <p className="mt-1 text-xs text-slate-500">Create your first structured RTI draft to save and track it here.</p>
          <Link to="/create" className="btn-primary mt-4 inline-flex">
            Create RTI Application
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((app) => (
            <div key={app.id} className="card flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      app.type === 'first_appeal'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-blue-100 text-blue-800'
                    }`}
                  >
                    {app.type === 'first_appeal' ? 'First Appeal' : 'RTI Draft'}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                    {app.language}
                  </span>
                  <span className="text-[11px] font-semibold text-emerald-700">
                    Quality {app.qualityScore || 0}%
                  </span>
                </div>
                <h3 className="mt-1.5 truncate text-sm font-bold text-navy-900">{app.title}</h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {app.department} {app.location ? `• ${app.location}` : ''} • Updated{' '}
                  {new Date(app.updatedAt).toLocaleDateString()}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={app.status}
                  onChange={(e) => handleStatusChange(app.id, e.target.value)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-400 ${
                    STATUS_COLORS[app.status] || 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s} className="bg-white text-slate-900">
                      {s}
                    </option>
                  ))}
                </select>

                <Link to={`/create?id=${app.id}`} className="btn-secondary px-2.5 py-1.5 text-xs" title="Edit draft">
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </Link>
                <button
                  onClick={() => handleExport(app, 'pdf')}
                  className="btn-secondary px-2.5 py-1.5 text-xs"
                  title="Export latest edited PDF"
                >
                  <FileDown className="h-3.5 w-3.5 text-rose-600" />
                  PDF
                </button>
                <button
                  onClick={() => handleExport(app, 'docx')}
                  className="btn-secondary px-2.5 py-1.5 text-xs"
                  title="Export latest edited DOCX"
                >
                  <FileDown className="h-3.5 w-3.5 text-blue-600" />
                  DOCX
                </button>
                <button
                  onClick={() => handleDelete(app.id, app.title)}
                  className="rounded-xl border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                  title="Delete draft"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
