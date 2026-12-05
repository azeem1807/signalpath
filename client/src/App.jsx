import React, { useCallback, useEffect, useState } from 'react';
import { Menu, Sparkles, Send } from 'lucide-react';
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
} from './components/StateViews';
import DiscoveryPage from './pages/DiscoveryPage';
import FounderDetailPage from './pages/FounderDetailPage';
import ProfilePage from './pages/ProfilePage';

export default function App() {
  const [activeTab, setActiveTab] = useState('discover');
  const [mobileOpen, setMobileOpen] = useState(false);

  const [profile, setProfile] = useState(null);
  const [storageMode, setStorageMode] = useState('');
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState('');

  const [selectedFounderId, setSelectedFounderId] = useState('');
  const [autoDraftSignal, setAutoDraftSignal] = useState(false);
  const [foundersList, setFoundersList] = useState([]);
  const [outreachRefreshKey, setOutreachRefreshKey] = useState(0);

  const [outreachState, setOutreachState] = useState({ loading: false, error: '', data: [] });

  const loadCoreData = useCallback(async () => {
    setProfileLoading(true);
    setProfileError('');
    try {
      const [profileData, healthData, matchesRes] = await Promise.all([
        fetchProfile(),
        fetchHealth().catch(() => null),
        fetchMatches().catch(() => null),
      ]);
      setProfile(profileData);
      setStorageMode((healthData && healthData.storageMode) || profileData.storageMode || '');

      if (matchesRes && Array.isArray(matchesRes.matches)) {
        setFoundersList(matchesRes.matches);
        if (matchesRes.matches.length > 0) {
          setSelectedFounderId((prev) => prev || matchesRes.matches[0].founder.slug || matchesRes.matches[0].founder._id);
        }
      }
    } catch (err) {
      setProfileError(err.message || 'Failed to connect to SignalPath server.');
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCoreData();
  }, [loadCoreData]);

  const loadOutreachPreview = useCallback(async () => {
    setOutreachState((prev) => ({ ...prev, loading: true, error: '' }));
    try {
      const res = await fetchOutreach();
      setOutreachState({ loading: false, error: '', data: res.records || [] });
    } catch (err) {
      setOutreachState({
        loading: false,
        error: err.message || 'Failed to load outreach records.',
        data: [],
      });
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'outreach') {
      loadOutreachPreview();
    }
  }, [activeTab, loadOutreachPreview, outreachRefreshKey]);

  const handleOpenFounder = (founderId, shouldAutoDraft = false) => {
    setSelectedFounderId(founderId);
    setAutoDraftSignal(shouldAutoDraft);
    setActiveTab('founder');
  };

  const handleSelectSidebarTab = (tabId) => {
    if (tabId === 'founder') {
      setAutoDraftSignal(false);
      if (!selectedFounderId && foundersList.length > 0) {
        setSelectedFounderId(foundersList[0].founder.slug || foundersList[0].founder._id);
      }
    }
    setActiveTab(tabId);
  };

  const handleOutreachSaved = () => {
    setOutreachRefreshKey((k) => k + 1);
  };

  const activeNavMeta = NAV_ITEMS.find((item) => item.id === activeTab) || NAV_ITEMS[0];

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
        <DiscoveryPage
          profile={profile || {}}
          outreachRefreshKey={outreachRefreshKey}
          onViewFounder={(id) => handleOpenFounder(id, false)}
          onDraftEmail={(id) => handleOpenFounder(id, true)}
          onNavigateProfile={() => setActiveTab('profile')}
          onMatchesLoaded={(list) => {
            setFoundersList(list);
            if (!selectedFounderId && list.length > 0) {
              setSelectedFounderId(list[0].founder.slug || list[0].founder._id);
            }
          }}
        />
      );
    }

    if (activeTab === 'founder') {
      return (
        <FounderDetailPage
          founderId={selectedFounderId}
          foundersList={foundersList}
          profile={profile || {}}
          autoDraft={autoDraftSignal}
          onSelectFounder={(id) => {
            setAutoDraftSignal(false);
            setSelectedFounderId(id);
          }}
          onBackToDiscover={() => setActiveTab('discover')}
          onOutreachSaved={handleOutreachSaved}
        />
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
              <div
                key={rec._id}
                className="sp-card flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <h3 className="text-sm font-semibold text-[#0F172A]">{rec.subject}</h3>
                  <p className="text-xs text-[#475569]">
                    {rec.founderName} ({rec.startupName})
                    {rec.testSentTo ? ` · Test sent to ${rec.testSentTo}` : ''}
                  </p>
                </div>
                <span
                  className={`self-start rounded-full border px-2.5 py-0.5 font-mono text-xs font-medium sm:self-center ${
                    rec.status === 'test_sent' || rec.status === 'replied'
                      ? 'sp-badge-positive'
                      : 'sp-badge-warning'
                  }`}
                >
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
        onSelectTab={handleSelectSidebarTab}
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
