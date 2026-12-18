import React, { useState } from 'react';
import { X, ShieldCheck, User, Lock, Mail, MapPin, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function AuthModal() {
  const { authModalOpen, setAuthModalOpen, authModalMode, setAuthModalMode, login, register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [city, setCity] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState('en');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!authModalOpen) return null;

  const isLogin = authModalMode === 'login';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (isLogin) {
        await login(email, password);
      } else {
        await register({ name, email, password, city, preferredLanguage });
      }
      setPassword('');
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const quickFill = (demoEmail, demoPass) => {
    setAuthModalMode('login');
    setEmail(demoEmail);
    setPassword(demoPass);
    setError('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-elevated">
        <button
          onClick={() => setAuthModalOpen(false)}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          aria-label="Close"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-900 text-white">
            <ShieldCheck className="h-6 w-6 text-blue-300" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-navy-900">
              {isLogin ? 'Sign in to SMART RTI' : 'Create Citizen Account'}
            </h2>
            <p className="text-xs text-slate-500">Save drafts, track replies & export anytime</p>
          </div>
        </div>

        <div className="mb-4 grid grid-cols-2 rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => {
              setAuthModalMode('login');
              setError('');
            }}
            className={`rounded-lg py-2 text-xs font-semibold transition ${
              isLogin ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthModalMode('register');
              setError('');
            }}
            className={`rounded-lg py-2 text-xs font-semibold transition ${
              !isLogin ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Register
          </button>
        </div>

        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {!isLogin && (
            <div>
              <label className="label">Full Name</label>
              <div className="relative">
                <User className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="input pl-9"
                  placeholder="Enter your full name"
                />
              </div>
            </div>
          )}

          <div>
            <label className="label">Email Address</label>
            <div className="relative">
              <Mail className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input pl-9"
                placeholder="you@example.com"
              />
            </div>
          </div>

          <div>
            <label className="label">Password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                type="password"
                required
                minLength={isLogin ? 1 : 6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input pl-9"
                placeholder={isLogin ? 'Enter password' : 'Minimum 6 characters'}
              />
            </div>
          </div>

          {!isLogin && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">City / District</label>
                <div className="relative">
                  <MapPin className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="input pl-9"
                    placeholder="e.g. Bhopal"
                  />
                </div>
              </div>
              <div>
                <label className="label">Language</label>
                <select
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value)}
                  className="input"
                >
                  <option value="en">English</option>
                  <option value="hi">हिंदी (Hindi)</option>
                </select>
              </div>
            </div>
          )}

          <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
            {submitting ? 'Please wait...' : isLogin ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        {/* Demo credentials for easy testing */}
        <div className="mt-5 rounded-xl border border-blue-100 bg-blue-50/70 p-3">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-blue-800">
            Quick Demo Accounts
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => quickFill('citizen@smartrti.demo', 'Citizen@123')}
              className="rounded-lg border border-blue-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-blue-700 transition hover:bg-blue-100"
            >
              Citizen Demo (citizen@smartrti.demo)
            </button>
            <button
              type="button"
              onClick={() => quickFill('admin@smartrti.demo', 'Admin@123')}
              className="rounded-lg border border-navy-100 bg-white px-2.5 py-1.5 text-[11px] font-medium text-navy-800 transition hover:bg-navy-50"
            >
              Admin Demo (admin@smartrti.demo)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
