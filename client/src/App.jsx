import React, { useCallback, useEffect, useState } from 'react';
import { Menu, Sparkles, Compass, UserCheck, Send, ArrowRight } from 'lucide-react';
import {
  fetchHealth,
  fetchMatches,
  fetchOutreach,
  fetchProfile,
} from './api/client';
import Sidebar, { NAV_ITEMS } from './components/Sidebar';
import {
  EmptyState,
  ErrorBanner,
  LoadingPanel,
  LoadingSkeletonGrid,
} from './components/StateViews';
import ProfilePage from './pages/ProfilePage';

export default function App() {
  const [activeTab, setActiveTab] = useState('profile');
  const [mobileOpen, setMobileOpen] = useState(false);

  const [profile, setProfile] = useState(null);
  const [storageMode, setStorageMode] = useState('');
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState('');

  const [selectedFounderId, setSelectedFounderId] = useState('');
  const [matchesState, setMatchesState] = useState({ loading: false, error: '', data: [] });
  const [outreachState, setOutreachState] = useState({ loading: false, error: '', data: [] });

  const loadCoreData = useCallback(async () => {
    setProfileLoading(true);
    setProfileError('');
    try {
      const [profileData, healthData] = await Promise.all([
        fetchProfile(),
        fetchHealth().catch(() => null),
      ]);
      setProfile(profileData);
      setStorageMode((healthData && healthData.storageMode) || profileData.storageMode || '');
    } catch (err) {
      setProfileError(err.message || 'Failed to connect to SignalPath server.');
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCoreData();
  }, [loadCoreData]);

  const loadMatchesPreview = useCallback(async () => {
    setMatchesState((prev) => ({ ...prev, loading: true, error: '' }));
    try {
      const res = await fetchMatches();
      setMatchesState({ loading: false, error: '', data: res.matches || [] });
      if (!selectedFounderId && res.matches && res.matches.length > 0) {
        setSelectedFounderId(res.matches[0].founder.slug || res.matches[0].founder._id);
      }
    } catch (err) {
      setMatchesState({ loading: false, error: err.message || 'Failed to load matches.', data: [] });
    }
  }, [selectedFounderId]);

  const loadOutreachPreview = useCallback(async () => {
    setOutreachState((prev) => ({ ...prev, loading: true, error: '' }));
    try {
      const res = await fetchOutreach();
      setOutreachState({ loading: false, error: '', data: res.records || [] });
    } catch (err) {
      setOutreachState({ loading: false, error: err.message || 'Failed to load outreach.', data: [] });
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'discover' || activeTab === 'founder') {
      loadMatchesPreview();
    } else if (activeTab === 'outreach') {
      loadOutreachPreview();
    }
  }, [activeTab, loadMatchesPreview, loadOutreachPreview]);

  const activeNavMeta = NAV_ITEMS.find((item) => item.id === activeTab) || NAV_ITEMS[3];

  const renderMainContent = () => {
    if (profileError && !profile) {
      return (
        <ErrorBanner
          title="Could not load workspace"
          message={profileError}
          onRetry={loadCoreData}
        />
      );
    }

    if (activeTab === 'profile') {
      return (
        <ProfilePage
          profile={profile || {}}
          loading={profileLoading}
          onProfileUpdated={(updated) => setProfile(updated)}
        />
      );
    }

    if (activeTab === 'discover') {
      return (
        <div className="space-y-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
                Discover &amp; Matches
              </h1>
              <p className="mt-1 text-sm text-[#475569]">
                Curated Indian startups &amp; founders ranked against your active profile.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className="sp-btn-secondary self-start"
            >
              Update Profile
            </button>
          </div>

          {matchesState.error && (
            <ErrorBanner
              title="Could not load matches"
              message={matchesState.error}
              onRetry={loadMatchesPreview}
            />
          )}

          {matchesState.loading ? (
            <LoadingSkeletonGrid count={6} />
          ) : matchesState.data.length === 0 ? (
            <EmptyState
              icon={Compass}
              title="No matching startups found"
              description="Complete your profile or adjust filters to discover Indian startups."
              actionLabel="Go to My Profile"
              onAction={() => setActiveTab('profile')}
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {matchesState.data.map(({ founder, startup, score, reasons }) => (
                <div key={founder.slug || founder._id} className="sp-card flex flex-col justify-between p-5">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-base font-semibold text-[#0F172A]">{startup.name}</h3>
                        <p className="text-xs font-medium text-[#475569]">
                          {founder.name} · {founder.role}
                        </p>
                      </div>
                      <span className="sp-badge-positive rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold">
                        {score}%
                      </span>
                    </div>
                    <p className="mt-2.5 line-clamp-2 text-sm text-[#475569]">
                      {startup.description}
                    </p>
                    {reasons && reasons[0] && (
                      <p className="mt-2.5 text-xs text-[#64748B]">{reasons[0]}</p>
                    )}
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-[#E2E8F0] pt-3">
                    <span className="font-mono text-xs text-[#64748B]">{startup.category}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedFounderId(founder.slug || founder._id);
                        setActiveTab('founder');
                      }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#4F46E5] hover:text-[#4338CA] cursor-pointer"
                    >
                      Inspect
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }

    if (activeTab === 'founder') {
      const selected = matchesState.data.find(
        (m) => m.founder.slug === selectedFounderId || m.founder._id === selectedFounderId
      );

      if (matchesState.loading) return <LoadingPanel lines={5} />;

      if (!selected) {
        return (
          <EmptyState
            icon={UserCheck}
            title="Select a founder to inspect"
            description="Choose a startup & founder from Discover & Matches to view match breakdown and generate outreach."
            actionLabel="Browse Discover & Matches"
            onAction={() => setActiveTab('discover')}
          />
        );
      }

      return (
        <div className="sp-card p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-xl font-semibold text-[#0F172A]">
                {selected.founder.name} — {selected.startup.name}
              </h1>
              <p className="text-sm text-[#475569]">
                {selected.founder.role} · {selected.startup.headquarters} · {selected.startup.stage}
              </p>
            </div>
            <span className="sp-badge-positive rounded-full px-3 py-1 font-mono text-sm font-semibold">
              Match {selected.score}/100
            </span>
          </div>
          <p className="text-sm text-[#475569]">{selected.founder.bio}</p>
          <div className="space-y-1.5">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
              Explainable Match Reasons
            </h2>
            <ul className="list-disc space-y-1 pl-5 text-sm text-[#0F172A]">
              {selected.reasons.map((r, idx) => (
                <li key={idx}>{r}</li>
              ))}
            </ul>
          </div>
        </div>
      );
    }

    // Outreach Tracker view
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            Outreach Tracker
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Track drafted, test-sent, and active founder outreach records.
          </p>
        </div>

        {outreachState.error && (
          <ErrorBanner
            title="Could not load outreach records"
            message={outreachState.error}
            onRetry={loadOutreachPreview}
          />
        )}

        {outreachState.loading ? (
          <LoadingPanel lines={4} />
        ) : outreachState.data.length === 0 ? (
          <EmptyState
            icon={Send}
            badge="0 records"
            title="No outreach records yet"
            description="Generate a fact-grounded cold email from a founder profile or save a draft to begin tracking."
            actionLabel="Explore Matches"
            onAction={() => setActiveTab('discover')}
          />
        ) : (
          <div className="space-y-3">
            {outreachState.data.map((rec) => (
              <div key={rec._id} className="sp-card flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-[#0F172A]">{rec.subject}</h3>
                  <p className="text-xs text-[#475569]">
                    {rec.founderName} ({rec.startupName})
                  </p>
                </div>
                <span className="sp-badge-warning self-start rounded-full px-2.5 py-0.5 font-mono text-xs font-medium sm:self-center">
                  {rec.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        profile={profile || {}}
        storageMode={storageMode}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      {/* Mobile Top Bar */}
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-[#E2E8F0] bg-[#FFFFFF] px-4 py-3 lg:hidden">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
            className="rounded-lg border border-[#E2E8F0] p-2 text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#4F46E5] text-white">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            <span className="text-sm font-semibold text-[#0F172A]">SignalPath</span>
          </div>
        </div>
        <span className="text-xs font-medium text-[#64748B]">{activeNavMeta.label}</span>
      </header>

      {/* Main Content Area */}
      <main className="lg:pl-64">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {renderMainContent()}
        </div>
      </main>
    </div>
  );
}

