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
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  Moon,
  Database,
  ChevronRight,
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

function getAccountInitials(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'CA';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function Sidebar({
  activeTab,
  onSelectTab,
  profile,
  dbConnected,
  storageMode,
  theme,
  onToggleTheme,
  desktopOpen = true,
  onOpenDesktop,
  onCloseDesktop,
  mobileOpen,
  onCloseMobile,
}) {
  const readiness = computeProfileReadiness(profile);
  const isMongo = Boolean(dbConnected) || storageMode === 'mongodb';

  const accountName = String(profile?.name || '').trim() || 'Candidate Account';
  const accountHeadline = String(profile?.headline || '').trim() || 'Set your role & skills';
  const accountInitials = getAccountInitials(profile?.name);

  const openProfileFromAccountCard = () => {
    onSelectTab('profile');
    if (onCloseMobile) onCloseMobile();
  };

  const sidebarContent = (
    <div
      className="sp-border flex h-full flex-col justify-between overflow-y-auto border-r"
      style={{ backgroundColor: 'var(--sp-surface)' }}
    >
      <div>
        {/* Brand Header + Collapse/Close Controls */}
        <div className="sp-border flex items-center justify-between border-b px-4 py-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="sp-brand-gradient flex h-9 w-9 shrink-0 items-center justify-center rounded-xl">
              <Sparkles className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <div className="sp-text truncate text-base font-semibold tracking-tight">
                SignalPath
              </div>
              <div className="sp-text-muted truncate text-xs font-medium">
                Indian Startup Outreach
              </div>
            </div>
          </div>

          {onCloseDesktop && (
            <button
              type="button"
              onClick={onCloseDesktop}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="sp-btn-secondary hidden p-1.5 lg:inline-flex"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="sp-btn-secondary p-1.5 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Account Summary Card */}
        <div className="px-3 pt-3.5">
          <button
            type="button"
            onClick={openProfileFromAccountCard}
            className="sp-surface-alt sp-border sp-card-interactive flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-colors duration-150 cursor-pointer"
            title="Open My Profile"
          >
            <div className="sp-brand-gradient flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-mono text-xs font-semibold">
              {accountInitials}
            </div>
            <div className="min-w-0 flex-1">
              <div className="sp-text truncate text-xs font-semibold">
                {accountName}
              </div>
              <div className="sp-text-muted truncate text-[11px]">
                {accountHeadline}
              </div>
            </div>
            <ChevronRight className="sp-text-muted h-4 w-4 shrink-0" />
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
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors duration-150 cursor-pointer ${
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

      {/* Bottom Controls: Theme Toggle, Readiness, Storage Mode */}
      <div className="sp-border space-y-3 border-t p-4">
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
              className="sp-progress-fill h-full rounded-full transition-all duration-200"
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
              <strong
                style={{
                  color: readiness.hasTestEmail
                    ? 'var(--sp-accent-soft-text)'
                    : 'var(--sp-warning-text)',
                }}
              >
                {readiness.hasTestEmail ? 'Set' : 'Not set'}
              </strong>
            </span>
            {activeTab !== 'profile' && (
              <button
                type="button"
                onClick={openProfileFromAccountCard}
                className="font-semibold underline underline-offset-2 cursor-pointer"
                style={{ color: 'var(--sp-accent-solid)' }}
              >
                Edit
              </button>
            )}
          </div>
        </div>

        {/* Storage Mode Badge */}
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

  const compactIconRail = (
    <aside
      className="sp-border hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-16 lg:shrink-0 lg:flex-col lg:justify-between border-r py-4"
      style={{ backgroundColor: 'var(--sp-surface)' }}
      aria-label="Compact navigation rail"
    >
      <div className="flex flex-col items-center gap-3">
        {/* Expand Sidebar Button */}
        <button
          type="button"
          onClick={onOpenDesktop}
          aria-label="Expand sidebar"
          title="Expand sidebar"
          className="sp-btn-secondary p-2"
        >
          <PanelLeftOpen className="h-4.5 w-4.5" />
        </button>

        {/* Compact Account Initials Avatar */}
        <button
          type="button"
          onClick={openProfileFromAccountCard}
          title={`My Profile — ${accountName}`}
          aria-label="My Profile"
          className="sp-brand-gradient flex h-9 w-9 items-center justify-center rounded-full font-mono text-xs font-semibold cursor-pointer"
        >
          {accountInitials}
        </button>

        <div className="sp-border my-1 w-8 border-t" />

        {/* Compact Icon Navigation */}
        <nav className="flex flex-col items-center gap-1.5" aria-label="Compact main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                title={item.label}
                aria-label={item.label}
                className={`flex h-10 w-10 items-center justify-center rounded-lg transition-colors duration-150 cursor-pointer ${
                  isActive ? 'sp-nav-active' : 'sp-nav-idle'
                }`}
              >
                <Icon className="h-4.5 w-4.5" />
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Compact Theme Toggle & Readiness Pill */}
      <div className="flex flex-col items-center gap-2.5">
        <button
          type="button"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          aria-label="Toggle light or dark theme"
          className="sp-btn-secondary flex h-9 w-9 items-center justify-center p-0"
        >
          {theme === 'dark' ? (
            <Moon className="h-4 w-4 text-emerald-400" />
          ) : (
            <Sun className="h-4 w-4 text-emerald-600" />
          )}
        </button>

        <button
          type="button"
          onClick={openProfileFromAccountCard}
          title={`Profile Readiness: ${readiness.percent}%`}
          className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold cursor-pointer ${
            readiness.isReady ? 'sp-badge-positive' : 'sp-badge-warning'
          }`}
        >
          {readiness.percent}%
        </button>
      </div>
    </aside>
  );

  return (
    <>
      {/* Sticky Desktop Sidebar Column (h-screen expanded or compact icon rail) */}
      {desktopOpen ? (
        <aside className="hidden lg:block lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:shrink-0">
          {sidebarContent}
        </aside>
      ) : (
        compactIconRail
      )}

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
