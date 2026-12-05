import React, { useCallback, useEffect, useState } from 'react';
import { Menu, Sparkles, Sun, Moon, Database } from 'lucide-react';
import {
  fetchHealth,
  fetchMatches,
  fetchOutreach,
  fetchProfile,
} from './api/client';
import Sidebar, { NAV_ITEMS } from './components/Sidebar';
import { ErrorBanner } from './components/StateViews';
import DiscoveryPage from './pages/DiscoveryPage';
import FounderDetailPage from './pages/FounderDetailPage';
import OutreachPage from './pages/OutreachPage';
import ProfilePage from './pages/ProfilePage';

const THEME_STORAGE_KEY = 'signalpath-theme';

function getInitialTheme() {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore storage access issues
  }
  return 'light';
}

export default function App() {
  const [theme, setTheme] = useState(getInitialTheme);
  const [activeTab, setActiveTab] = useState('discover');
  const [mobileOpen, setMobileOpen] = useState(false);

  const [profile, setProfile] = useState(null);
  const [dbConnected, setDbConnected] = useState(false);
  const [storageMode, setStorageMode] = useState('');
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState('');

  const [selectedFounderId, setSelectedFounderId] = useState('');
  const [autoDraftSignal, setAutoDraftSignal] = useState(false);
  const [activeDraft, setActiveDraft] = useState(null);
  const [foundersList, setFoundersList] = useState([]);
  const [savedOutreach, setSavedOutreach] = useState([]);
  const [outreachRefreshKey, setOutreachRefreshKey] = useState(0);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.setAttribute('data-theme', theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage access issues
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const refreshSavedOutreach = useCallback(async () => {
    try {
      const res = await fetchOutreach();
      setSavedOutreach(res.records || []);
    } catch {
      // Non-fatal background sync
    }
  }, []);

  const loadCoreData = useCallback(async () => {
    setProfileLoading(true);
    setProfileError('');
    try {
      const [profileData, healthData, matchesRes, outreachRes] = await Promise.all([
        fetchProfile(),
        fetchHealth().catch(() => null),
        fetchMatches().catch(() => null),
        fetchOutreach().catch(() => null),
      ]);

      setProfile(profileData);
      const mode = (healthData && healthData.storageMode) || profileData.storageMode || '';
      setStorageMode(mode);
      setDbConnected(
        Boolean((healthData && healthData.dbConnected) || mode === 'mongodb')
      );

      if (matchesRes && Array.isArray(matchesRes.matches)) {
        setFoundersList(matchesRes.matches);
        if (matchesRes.matches.length > 0) {
          setSelectedFounderId(
            (prev) => prev || matchesRes.matches[0].founder.slug || matchesRes.matches[0].founder._id
          );
        }
      }

      if (outreachRes && Array.isArray(outreachRes.records)) {
        setSavedOutreach(outreachRes.records);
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

  const handleOutreachChanged = useCallback(() => {
    setOutreachRefreshKey((k) => k + 1);
    refreshSavedOutreach();
  }, [refreshSavedOutreach]);

  const handleViewFounder = (founderId) => {
    setSelectedFounderId(founderId);
    setActiveDraft(null);
    setAutoDraftSignal(false);
    setActiveTab('founder');
  };

  const handleDraftEmail = (founderId) => {
    const existing = savedOutreach.find(
      (r) =>
        (r.founderSlug && r.founderSlug === founderId) ||
        (r.founderId && String(r.founderId) === String(founderId))
    );
    setSelectedFounderId(founderId);
    setActiveDraft(existing || null);
    setAutoDraftSignal(true);
    setActiveTab('founder');
  };

  const handleOpenOutreachRecord = (record) => {
    const targetFounderId = record.founderSlug || record.founderId;
    if (!targetFounderId) return;
    setSelectedFounderId(targetFounderId);
    setActiveDraft(record);
    setAutoDraftSignal(true);
    setActiveTab('founder');
  };

  const handleSelectSidebarTab = (tabId) => {
    if (tabId === 'founder') {
      setAutoDraftSignal(false);
      setActiveDraft(null);
      if (!selectedFounderId && foundersList.length > 0) {
        setSelectedFounderId(foundersList[0].founder.slug || foundersList[0].founder._id);
      }
    }
    setActiveTab(tabId);
  };

  const activeNavMeta = NAV_ITEMS.find((item) => item.id === activeTab) || NAV_ITEMS[0];
  const isMongo = Boolean(dbConnected) || storageMode === 'mongodb';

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
          onViewFounder={handleViewFounder}
          onDraftEmail={handleDraftEmail}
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
          initialDraft={activeDraft}
          onSelectFounder={(id) => {
            setAutoDraftSignal(false);
            setActiveDraft(null);
            setSelectedFounderId(id);
          }}
          onBackToDiscover={() => setActiveTab('discover')}
          onOutreachSaved={handleOutreachChanged}
        />
      );
    }

    return (
      <OutreachPage
        foundersList={foundersList}
        refreshKey={outreachRefreshKey}
        onOpenDraft={handleOpenOutreachRecord}
        onNavigateDiscover={() => setActiveTab('discover')}
        onOutreachChanged={handleOutreachChanged}
      />
    );
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Normal Non-Sticky Desktop Sidebar + Mobile Drawer */}
      <Sidebar
        activeTab={activeTab}
        onSelectTab={handleSelectSidebarTab}
        profile={profile || {}}
        dbConnected={dbConnected}
        storageMode={storageMode}
        theme={theme}
        onToggleTheme={toggleTheme}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      {/* Mobile Top Bar (non-sticky) */}
      <header
        className="sp-border flex items-center justify-between border-b px-4 py-3 lg:hidden"
        style={{ backgroundColor: 'var(--sp-surface)' }}
      >
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
            className="sp-btn-secondary p-2"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2">
            <span className="sp-brand-gradient flex h-7 w-7 items-center justify-center rounded-lg">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            <span className="sp-text text-sm font-semibold">SignalPath</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="sp-text-muted text-xs font-medium">{activeNavMeta.label}</span>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="sp-btn-secondary p-1.5"
          >
            {theme === 'dark' ? (
              <Moon className="h-4 w-4 text-emerald-400" />
            ) : (
              <Sun className="h-4 w-4 text-emerald-600" />
            )}
          </button>
        </div>
      </header>

      {/* Main Content Area (natural document flow, no fixed/pl-64 offset) */}
      <div className="flex min-w-0 flex-1 flex-col">
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {renderMainContent()}
        </main>

        {/* Footer with Storage / MongoDB Connection Clarity */}
        <footer className="sp-border mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 border-t px-4 py-4 text-xs sm:px-6 lg:px-8">
          <span className="sp-text-muted">
            SignalPath · Safe Test Outreach Workspace (Zero Paid APIs)
          </span>
          {storageMode && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-medium ${
                isMongo ? 'sp-badge-positive' : 'sp-badge-warning'
              }`}
            >
              <Database className="h-3 w-3" />
              {isMongo ? 'dbConnected: true (mongodb)' : `dbConnected: false (${storageMode} fallback)`}
            </span>
          )}
        </footer>
      </div>
    </div>
  );
}
