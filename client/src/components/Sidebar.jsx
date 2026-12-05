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
  storageMode,
  mobileOpen,
  onCloseMobile,
}) {
  const readiness = computeProfileReadiness(profile);

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#FFFFFF] border-r border-[#E2E8F0]">
      <div>
        {/* Brand Header */}
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#4F46E5] text-white shadow-xs">
              <Sparkles className="h-4.5 w-4.5" />
            </div>
            <div>
              <div className="text-base font-semibold tracking-tight text-[#0F172A]">
                SignalPath
              </div>
              <div className="text-xs font-medium text-[#64748B]">
                Indian Startup Outreach
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A] lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="space-y-1 px-3 py-4" aria-label="Main navigation">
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
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-indigo-50 text-[#4F46E5]'
                    : 'text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
                }`}
              >
                <Icon
                  className={`h-4.5 w-4.5 shrink-0 ${
                    isActive ? 'text-[#4F46E5]' : 'text-[#64748B]'
                  }`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Live Profile Readiness Indicator */}
      <div className="border-t border-[#E2E8F0] p-4">
        <div
          className={`rounded-xl border p-3.5 ${
            readiness.isReady
              ? 'border-[#CCFBF1] bg-[#F0FDFA]'
              : 'border-[#FDE68A] bg-[#FFFBEB]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {readiness.isReady ? (
                <CheckCircle2 className="h-4 w-4 text-[#0F766E]" />
              ) : (
                <AlertCircle className="h-4 w-4 text-[#B45309]" />
              )}
              <span className="text-xs font-semibold text-[#0F172A]">
                Profile Readiness
              </span>
            </div>
            <span
              className={`font-mono text-xs font-semibold ${
                readiness.isReady ? 'text-[#0F766E]' : 'text-[#B45309]'
              }`}
            >
              {readiness.percent}%
            </span>
          </div>

          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/80">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                readiness.isReady ? 'bg-[#0F766E]' : 'bg-[#B45309]'
              }`}
              style={{ width: `${readiness.percent}%` }}
            />
          </div>

          <p className="mt-2 text-xs leading-relaxed text-[#475569]">
            {readiness.percent === 100
              ? 'All 7 core profile signals ready for matching.'
              : `Missing: ${readiness.missing.slice(0, 3).join(', ')}${
                  readiness.missing.length > 3 ? ` +${readiness.missing.length - 3}` : ''
                }`}
          </p>

          <div className="mt-2 flex items-center justify-between text-[11px]">
            <span className="text-[#64748B]">
              Safe test inbox:{' '}
              <strong className={readiness.hasTestEmail ? 'text-[#0F766E]' : 'text-[#B45309]'}>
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
                className="font-medium text-[#4F46E5] hover:text-[#4338CA] cursor-pointer"
              >
                Edit
              </button>
            )}
          </div>
        </div>

        {storageMode && (
          <div className="mt-2.5 flex items-center justify-between px-1 text-[11px] text-[#64748B]">
            <span>Storage</span>
            <span className="font-mono">{storageMode}</span>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-20 lg:block lg:w-64">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <div className="relative z-50 w-64 max-w-[80vw] h-full shadow-xl">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}

