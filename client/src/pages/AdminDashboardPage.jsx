import React, { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Users,
  FileText,
  Building2,
  Activity,
  Plus,
  Trash2,
  ShieldAlert,
  CheckCircle2,
  Database,
  Cpu,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export default function AdminDashboardPage() {
  const { isAuthenticated, isAdmin, openAuthModal } = useAuth();
  const [metrics, setMetrics] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [newDept, setNewDept] = useState({
    name: '',
    category: 'Civic & Roads',
    level: 'State / Central',
    pioDesignation: '',
    faaDesignation: '',
    topics: '',
    officialPortal: 'https://rtionline.gov.in',
  });

  const loadAll = useCallback(async () => {
    if (!isAdmin) return;
    setError('');
    try {
      const [m, d] = await Promise.all([apiRequest('/admin/metrics'), apiRequest('/departments')]);
      setMetrics(m);
      setDepartments(d.departments || []);
    } catch (err) {
      setError(err.message);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleAddDept = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await apiRequest('/admin/departments', { method: 'POST', body: newDept });
      setNewDept({
        name: '',
        category: 'Civic & Roads',
        level: 'State / Central',
        pioDesignation: '',
        faaDesignation: '',
        topics: '',
        officialPortal: 'https://rtionline.gov.in',
      });
      setNotice('Verified department added to the directory.');
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteDept = async (id, name) => {
    if (!window.confirm(`Remove "${name}" from verified departments?`)) return;
    try {
      await apiRequest(`/admin/departments/${id}`, { method: 'DELETE' });
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  if (!isAuthenticated || !isAdmin) {
    return (
      <div className="mx-auto max-w-xl py-12">
        <div className="card p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-xl font-extrabold text-navy-900">Admin Access Required</h2>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">
            This dashboard is restricted to administrators managing verified department records and platform usage metrics. Sign in with the Demo Admin account (`admin@smartrti.demo` / `Admin@123`) to inspect it.
          </p>
          <button onClick={() => openAuthModal('login')} className="btn-primary mt-6 px-6 py-3">
            Sign In as Admin
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div>
        <h2 className="flex items-center gap-2 text-xl font-extrabold text-navy-900">
          <LayoutDashboard className="h-5 w-5 text-blue-600" />
          Admin Dashboard
        </h2>
        <p className="text-xs text-slate-500">Manage verified public authority data and monitor system health & usage</p>
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">{error}</div>
      )}

      {/* Metrics Row */}
      {metrics && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="card p-4">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Total Users</span>
                <Users className="h-4 w-4 text-blue-600" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-navy-900">{metrics.totals.users}</p>
            </div>
            <div className="card p-4">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Drafts & Appeals</span>
                <FileText className="h-4 w-4 text-indigo-600" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-navy-900">{metrics.totals.applications}</p>
            </div>
            <div className="card p-4">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Verified Departments</span>
                <Building2 className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-navy-900">{metrics.totals.verifiedDepartments}</p>
            </div>
            <div className="card p-4">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>API Success Rate</span>
                <Activity className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-emerald-700">{metrics.apiHealth.successRate}%</p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div className="card flex items-center gap-3 p-4 text-xs">
              <Database className="h-8 w-8 rounded-xl bg-blue-50 p-1.5 text-blue-700" />
              <div>
                <p className="font-semibold text-slate-500">Database Mode</p>
                <p className="text-sm font-bold uppercase text-navy-900">{metrics.apiHealth.databaseMode}</p>
              </div>
            </div>
            <div className="card flex items-center gap-3 p-4 text-xs">
              <Cpu className="h-8 w-8 rounded-xl bg-indigo-50 p-1.5 text-indigo-700" />
              <div>
                <p className="font-semibold text-slate-500">Active LLM Provider</p>
                <p className="text-sm font-bold uppercase text-navy-900">
                  {metrics.apiHealth.llm.activeProvider} ({metrics.apiHealth.llm.model})
                </p>
              </div>
            </div>
            <div className="card flex items-center gap-3 p-4 text-xs">
              <Activity className="h-8 w-8 rounded-xl bg-emerald-50 p-1.5 text-emerald-700" />
              <div>
                <p className="font-semibold text-slate-500">Avg Response Time</p>
                <p className="text-sm font-bold text-navy-900">{metrics.apiHealth.avgLatencyMs} ms</p>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Add Verified Department Form */}
      <form onSubmit={handleAddDept} className="card space-y-4 p-5">
        <h3 className="flex items-center gap-2 text-sm font-bold text-navy-900">
          <Plus className="h-4 w-4 text-blue-600" />
          Add Verified Department
        </h3>
        <div className="grid gap-3 md:grid-cols-3">
          <input
            type="text"
            required
            placeholder="Department / Public Authority Name *"
            value={newDept.name}
            onChange={(e) => setNewDept({ ...newDept, name: e.target.value })}
            className="input"
          />
          <input
            type="text"
            placeholder="Category (e.g. Civic & Roads)"
            value={newDept.category}
            onChange={(e) => setNewDept({ ...newDept, category: e.target.value })}
            className="input"
          />
          <input
            type="text"
            placeholder="Level (Central / State / Local)"
            value={newDept.level}
            onChange={(e) => setNewDept({ ...newDept, level: e.target.value })}
            className="input"
          />
          <input
            type="text"
            required
            placeholder="PIO Designation *"
            value={newDept.pioDesignation}
            onChange={(e) => setNewDept({ ...newDept, pioDesignation: e.target.value })}
            className="input"
          />
          <input
            type="text"
            placeholder="FAA Designation"
            value={newDept.faaDesignation}
            onChange={(e) => setNewDept({ ...newDept, faaDesignation: e.target.value })}
            className="input"
          />
          <input
            type="text"
            placeholder="Topic Keywords (comma separated)"
            value={newDept.topics}
            onChange={(e) => setNewDept({ ...newDept, topics: e.target.value })}
            className="input"
          />
        </div>
        <button type="submit" className="btn-primary text-xs">
          <Plus className="h-3.5 w-3.5" />
          Add Department
        </button>
      </form>

      {/* Verified Departments Table */}
      <div className="card overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-3.5">
          <h3 className="text-sm font-bold text-navy-900">Verified Departments ({departments.length})</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3">Department</th>
                <th className="px-5 py-3">Category</th>
                <th className="px-5 py-3">Level</th>
                <th className="px-5 py-3">PIO Designation</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {departments.map((d) => (
                <tr key={d.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3 font-semibold text-navy-900">{d.name}</td>
                  <td className="px-5 py-3 text-slate-600">{d.category}</td>
                  <td className="px-5 py-3 text-slate-600">{d.level}</td>
                  <td className="px-5 py-3 text-slate-600">{d.pioDesignation}</td>
                  <td className="px-5 py-3 text-right">
                    <button
                      onClick={() => handleDeleteDept(d.id, d.name)}
                      className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                      title="Delete department"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
