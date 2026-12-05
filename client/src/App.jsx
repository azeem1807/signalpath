import React, { useCallback, useEffect, useState } from 'react';
import { Menu, Sparkles } from 'lucide-react';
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

export default function App() {
  const [activeTab, setActiveTab] = useState('discover');
  const [mobileOpen, setMobileOpen] = useState(false);

  const [profile, setProfile] = useState(null);
  const [storageMode, setStorageMode] = useState('');
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState('');

  const [selectedFounderId, setSelectedFounderId] = useState('');
  const [autoDraftSignal, setAutoDraftSignal] = useState(false);
  const [activeDraft, setActiveDraft] = useState(null);
  const [foundersList, setFoundersList] = useState([]);
  const [savedOutreach, setSavedOutreach] = useState([]);
  const [outreachRefreshKey, setOutreachRefreshKey] = useState(0);

  const refreshSavedOutreach = useCallback(async () => {
    try {
      const res = await fetchOutreach();
      setSavedOutreach(res.records || []);
    } catch {
      // Non-fatal background sync for draft pre-loading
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
      setStorageMode((healthData && healthData.storageMode) || profileData.storageMode || '');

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
