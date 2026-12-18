import React, { useState } from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import {
  Home,
  FilePlus2,
  MessageSquareText,
  FileSearch,
  Scale,
  FolderKanban,
  Building2,
  LayoutDashboard,
  HelpCircle,
  Menu,
  X,
  LogOut,
  LogIn,
  Shield,
  Globe,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import AuthModal from './AuthModal';

const NAV_ITEMS = [
  { to: '/', label: 'Home', labelHi: 'होम', icon: Home },
  { to: '/create', label: 'Create RTI', labelHi: 'आरटीआई बनाएं', icon: FilePlus2 },
  { to: '/chatbot', label: 'RTI Chatbot', labelHi: 'आरटीआई चैटबॉट', icon: MessageSquareText },
  { to: '/reply-analyzer', label: 'Reply Analyzer', labelHi: 'उत्तर विश्लेषक', icon: FileSearch },
  { to: '/first-appeal', label: 'First Appeal', labelHi: 'प्रथम अपील', icon: Scale },
  { to: '/dashboard', label: 'My Applications', labelHi: 'मेरे आवेदन', icon: FolderKanban },
  { to: '/departments', label: 'Departments', labelHi: 'विभाग निर्देशिका', icon: Building2 },
  { to: '/help', label: 'Help & Guide', labelHi: 'सहायता व गाइड', icon: HelpCircle },
];

export default function Layout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, isAuthenticated, isAdmin, logout, openAuthModal, uiLang, setUiLang } = useAuth();
  const location = useLocation();

  const items = isAdmin
    ? [...NAV_ITEMS, { to: '/admin', label: 'Admin Dashboard', labelHi: 'एडमिन डैशबोर्ड', icon: LayoutDashboard }]
    : NAV_ITEMS;

  const currentLabel = items.find((i) => i.to === location.pathname)?.label || 'SMART RTI';

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-navy-950/50 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Left Sidebar (matching Slide 3 & 8 blue/navy dashboard theme) */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-gradient-to-b from-navy-900 via-navy-800 to-navy-950 text-white shadow-xl transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
          <Link to="/" className="flex items-center gap-2.5" onClick={() => setSidebarOpen(false)}>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500/20 ring-1 ring-blue-400/40">
              <Scale className="h-5 w-5 text-blue-300" />
            </div>
            <div>
              <span className="block text-sm font-extrabold tracking-wide text-white">SMART RTI</span>
              <span className="block text-[10px] font-medium text-blue-200/80">AI Application Assistant</span>
            </div>
          </Link>
          <button
            className="rounded-lg p-1 text-slate-300 hover:bg-white/10 lg:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-widest text-blue-200/50">
            {uiLang === 'hi' ? 'नेविगेशन' : 'Workspace'}
          </p>
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-900/40'
                      : 'text-slate-200/85 hover:bg-white/10 hover:text-white'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{uiLang === 'hi' ? item.labelHi : item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Bottom disclaimer & user card */}
        <div className="border-t border-white/10 p-3">
          <div className="mb-3 rounded-xl bg-white/5 p-2.5 text-[11px] leading-relaxed text-blue-100/75">
            <span className="flex items-center gap-1.5 font-semibold text-blue-200">
              <Shield className="h-3.5 w-3.5" />
              {uiLang === 'hi' ? 'केवल ड्राफ्टिंग सहायता' : 'Guidance Only'}
            </span>
            <p className="mt-1">
              {uiLang === 'hi'
                ? 'नागरिक स्वयं समीक्षा करके आधिकारिक पोर्टल पर आवेदन जमा करें।'
                : 'Drafting & guidance only. Review and submit through official channels.'}
            </p>
          </div>

          {isAuthenticated ? (
            <div className="flex items-center justify-between rounded-xl bg-white/10 px-3 py-2">
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-white">{user.name}</p>
                <p className="truncate text-[10px] uppercase tracking-wide text-blue-200/80">{user.role}</p>
              </div>
              <button
                onClick={logout}
                title="Sign out"
                className="rounded-lg p-1.5 text-blue-200 transition hover:bg-white/15 hover:text-white"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              onClick={() => openAuthModal('login')}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-white/15 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/25"
            >
              <LogIn className="h-4 w-4" />
              <span>{uiLang === 'hi' ? 'साइन इन / रजिस्टर' : 'Sign In / Register'}</span>
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-base font-bold text-navy-900 sm:text-lg">{currentLabel}</h1>
              <p className="hidden text-[11px] text-slate-500 sm:block">
                Empowering Citizens • Promoting Transparency • RTI Act, 2005
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setUiLang(uiLang === 'en' ? 'hi' : 'en')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
              title="Switch UI language"
            >
              <Globe className="h-3.5 w-3.5 text-blue-600" />
              <span>{uiLang === 'en' ? 'हिंदी' : 'English'}</span>
            </button>

            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="hidden items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-100 sm:inline-flex"
              >
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                {user.name}
              </Link>
            ) : (
              <button
                onClick={() => openAuthModal('login')}
                className="btn-primary px-3.5 py-2 text-xs"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Sign In</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>

        <footer className="border-t border-slate-200 bg-white px-6 py-4 text-xs text-slate-500">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 sm:flex-row">
            <p>
              <strong className="text-navy-900">SMART RTI</strong> — AI-Powered RTI Application Assistant (RTI Act, 2005).
            </p>
            <p className="text-center sm:text-right">
              AI suggestions are clearly distinguished from official legal guidance. Verify & submit via{' '}
              <a
                href="https://rtionline.gov.in"
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-blue-600 hover:underline"
              >
                rtionline.gov.in
              </a>{' '}
              or your State RTI portal.
            </p>
          </div>
        </footer>
      </div>

      <AuthModal />
    </div>
  );
}
