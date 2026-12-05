import React from 'react';
import {
  Compass,
  UserCheck,
  Send,
  FileUser,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  X,
  Sun,
  Moon,
  Database,
} from 'lucide-react';

export const NAV_ITEMS = [
  { id: 'discover', label: 'Discover & Matches', icon: Compass },
  { id: 'founder', label: 'Founder Profile', icon: UserCheck },
  { id: 'outreach', label: 'Outreach Tracker', icon: Send },
  { id: 'profile', label: 'My Profile', icon: FileUser },
];

export function computeProfileReadiness(profile = {}) {
  const checks = [
    { key: 'name', label: 'Name', done: Boolean(String(profile.name || '').trim()) },
    { key: 'headline', label: 'Headline', done: Boolean(String(profile.headline || '').trim()) },
    {
      key: 'education',
      label: 'Education',
      done: Array.isArray(profile.education)
        ? profile.education.length > 0
        : Boolean(String(profile.education || '').trim()),
    },
    { key: 'skills', label: 'Skills', done: Array.isArray(profile.skills) && profile.skills.length > 0 },
    { key: 'projects', label: 'Projects', done: Array.isArray(profile.projects) && profile.projects.length > 0 },
    { key: 'interests', label: 'Interests', done: Array.isArray(profile.interests) && profile.interests.length > 0 },
    {
      key: 'targetRoles',
      label: 'Target Roles',
      done: Array.isArray(profile.targetRoles) && profile.targetRoles.length > 0,
    },
  ];

  const completed = checks.filter((c) => c.done).length;
  const percent = Math.round((completed / checks.length) * 100);
  const missing = checks.filter((c) => !c.done).map((c) => c.label);
  const hasTestEmail = Boolean(String(profile.testRecipientEmail || '').trim());

  return {
    completed,
    total: checks.length,
    percent,
    missing,
    hasTestEmail,
    isReady: percent >= 70,
  };
}

export default function Sidebar({
  activeTab,
  onSelectTab,
  profile,
  dbConnected,
  storageMode,
  theme,
  onToggleTheme,
  mobileOpen,
  onCloseMobile,
}) {
  const readiness = computeProfileReadiness(profile);
  const isMongo = Boolean(dbConnected) || storageMode === 'mongodb';

  const sidebarContent = (
    <div
      className="sp-border flex h-full flex-col justify-between border-r"
      style={{ backgroundColor: 'var(--sp-surface)' }}
    >
      <div>
        {/* Brand Header */}
        <div className="sp-border flex items-center justify-between border-b px-5 py-5">
          <div className="flex items-center gap-2.5">
            <div className="sp-brand-gradient flex h-9 w-9 items-center justify-center rounded-xl shadow-xs">
              <Sparkles className="h-4.5 w-4.5" />
            </div>
            <div>
              <div className="sp-text text-base font-semibold tracking-tight">
                SignalPath
              </div>
              <div className="sp-text-muted text-xs font-medium">
                Indian Startup Outreach
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="sp-text-muted rounded-lg p-1.5 hover:opacity-80 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="space-y-1.5 px-3 py-4" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  if (onCloseMobile) onCloseMobile();
                }}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-all cursor-pointer ${
                  isActive ? 'sp-nav-active' : 'sp-nav-idle'
                }`}
              >
                <Icon className="h-4.5 w-4.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Controls: Theme Toggle, Readiness, DB Mode */}
      <div className="sp-border space-y-3 border-t p-4">
        {/* Light / Dark Theme Toggle */}
        <button
          type="button"
          onClick={onToggleTheme}
          className="sp-btn-secondary w-full justify-between px-3 py-2 text-xs"
          aria-label="Toggle light or dark theme"
        >
          <span className="flex items-center gap-2">
            {theme === 'dark' ? (
              <Moon className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Sun className="h-3.5 w-3.5 text-emerald-600" />
            )}
            <span>{theme === 'dark' ? 'Dark Mode' : 'Light Mode'}</span>
          </span>
          <span className="sp-badge-neutral rounded px-1.5 py-0.5 font-mono text-[10px]">
            Switch
          </span>
        </button>

        {/* Live Profile Readiness Indicator */}
        <div
          className={`rounded-xl p-3.5 ${
            readiness.isReady ? 'sp-badge-positive' : 'sp-badge-warning'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {readiness.isReady ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : (
                <AlertCircle className="h-4 w-4" />
              )}
              <span className="sp-text text-xs font-semibold">
                Profile Readiness
              </span>
            </div>
            <span className="font-mono text-xs font-semibold">
              {readiness.percent}%
            </span>
          </div>

          <div className="sp-progress-track mt-2 h-1.5 w-full overflow-hidden rounded-full">
            <div
              className="sp-progress-fill h-full rounded-full transition-all duration-300"
              style={{ width: `${readiness.percent}%` }}
            />
          </div>

          <p className="sp-text-secondary mt-2 text-xs leading-relaxed">
            {readiness.percent === 100
              ? 'All 7 core profile signals ready for matching.'
              : `Missing: ${readiness.missing.slice(0, 3).join(', ')}${
                  readiness.missing.length > 3 ? ` +${readiness.missing.length - 3}` : ''
                }`}
          </p>

          <div className="mt-2 flex items-center justify-between text-[11px]">
            <span className="sp-text-muted">
              Safe test inbox:{' '}
              <strong style={{ color: readiness.hasTestEmail ? 'var(--sp-accent-soft-text)' : 'var(--sp-warning-text)' }}>
                {readiness.hasTestEmail ? 'Set' : 'Not set'}
              </strong>
            </span>
            {activeTab !== 'profile' && (
              <button
                type="button"
                onClick={() => {
                  onSelectTab('profile');
                  if (onCloseMobile) onCloseMobile();
                }}
                className="font-semibold underline underline-offset-2 cursor-pointer"
                style={{ color: 'var(--sp-accent-solid)' }}
              >
                Edit
              </button>
            )}
          </div>
        </div>

        {/* DB Connection / Storage Mode Badge */}
        {storageMode && (
          <div
            className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-[11px] font-medium ${
              isMongo ? 'sp-badge-positive' : 'sp-badge-warning'
            }`}
          >
            <span className="flex items-center gap-1.5">
              <Database className="h-3 w-3 shrink-0" />
              <span>{isMongo ? 'MongoDB Connected' : 'Local JSON Fallback'}</span>
            </span>
            <span className="font-mono text-[10px] opacity-90">{storageMode}</span>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Normal Non-Sticky Desktop Sidebar Column */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <div className="relative z-50 h-full w-64 max-w-[80vw] shadow-2xl">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
