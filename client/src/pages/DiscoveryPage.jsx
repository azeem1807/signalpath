import React, { useCallback, useEffect, useState } from 'react';
import {
  Search,
  RotateCcw,
  Users,
  Award,
  Send,
  Cpu,
  Compass,
  SlidersHorizontal,
} from 'lucide-react';
import { fetchMatches, fetchOutreach } from '../api/client';
import StartupCard from '../components/StartupCard';
import {
  EmptyState,
  ErrorBanner,
  LoadingSkeletonGrid,
} from '../components/StateViews';

const SECTORS = [
  { label: 'All Sectors', value: '' },
  { label: 'AI/DevTools', value: 'AI/DevTools' },
  { label: 'B2B SaaS', value: 'B2B SaaS' },
  { label: 'Fintech/Infra', value: 'Fintech/Infra' },
  { label: 'Consumer/Health/EdTech', value: 'Consumer/Health/EdTech' },
];

const STAGES = [
  { label: 'All Stages', value: '' },
  { label: 'Series A', value: 'Series A' },
  { label: 'Series B', value: 'Series B' },
  { label: 'Series C', value: 'Series C' },
  { label: 'Growth / Late Stage', value: 'Growth' },
  { label: 'Bootstrapped / Profitable', value: 'Bootstrapped' },
];

const MIN_SCORES = [
  { label: 'All (0+)', value: 0 },
  { label: '25+ Score', value: 25 },
  { label: '40+ Score', value: 40 },
  { label: '60+ Score', value: 60 },
];

export default function DiscoveryPage({
  profile,
  outreachRefreshKey = 0,
  onViewFounder,
  onDraftEmail,
  onNavigateProfile,
  onMatchesLoaded,
}) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [stage, setStage] = useState('');
  const [minScore, setMinScore] = useState(0);

  const [matches, setMatches] = useState([]);
  const [totalFounders, setTotalFounders] = useState(0);
  const [outreachTotal, setOutreachTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadMatches = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [matchRes, outreachRes] = await Promise.all([
        fetchMatches({
          search,
          category,
          stage,
          minScore: minScore > 0 ? minScore : undefined,
        }),
        fetchOutreach().catch(() => null),
      ]);

      const loadedMatches = matchRes.matches || [];
      setMatches(loadedMatches);
      setTotalFounders(matchRes.total ?? loadedMatches.length);
      if (outreachRes && outreachRes.counts) {
        setOutreachTotal(outreachRes.counts.total ?? (outreachRes.records || []).length);
      }
      if (onMatchesLoaded && !search && !category && !stage && minScore === 0) {
        onMatchesLoaded(loadedMatches);
      }
    } catch (err) {
      setError(err.message || 'Unable to load ranked startup matches.');
    } finally {
      setLoading(false);
    }
  }, [search, category, stage, minScore, onMatchesLoaded]);

  // Debounce search/filter fetches
  useEffect(() => {
    const timer = setTimeout(() => {
      loadMatches();
    }, 250);
    return () => clearTimeout(timer);
  }, [loadMatches, outreachRefreshKey]);

  const handleReset = () => {
    setSearch('');
    setCategory('');
    setStage('');
    setMinScore(0);
  };

  const hasActiveFilters = Boolean(search || category || stage || minScore > 0);
  const topMatchScore = matches.length > 0 ? matches[0].score : 0;
  const activeSkillsCount = Array.isArray(profile?.skills) ? profile.skills.length : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            Discover &amp; Matches
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Curated Indian startups &amp; founders ranked transparently against your candidate profile.
          </p>
        </div>
        <button
          type="button"
          onClick={onNavigateProfile}
          className="sp-btn-secondary self-start"
        >
          Edit Profile ({activeSkillsCount} skills)
        </button>
      </div>

      {/* Top KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="sp-card p-4">
          <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
            <span>Ranked Founders</span>
            <Users className="h-4 w-4 text-[#4F46E5]" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-semibold text-[#0F172A]">
              {matches.length}
            </span>
            {hasActiveFilters && totalFounders > 0 && (
              <span className="font-mono text-xs text-[#64748B]">/ {totalFounders}</span>
            )}
          </div>
        </div>

        <div className="sp-card p-4">
          <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
            <span>Top Match Score</span>
            <Award className="h-4 w-4 text-[#0F766E]" />
          </div>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="font-mono text-2xl font-semibold text-[#0F766E]">
              {topMatchScore}
            </span>
            <span className="font-mono text-xs text-[#64748B]">/ 100</span>
          </div>
        </div>

        <div className="sp-card p-4">
          <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
            <span>Drafted &amp; Test Emails</span>
            <Send className="h-4 w-4 text-[#B45309]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#0F172A]">
            {outreachTotal}
          </div>
        </div>

        <div className="sp-card p-4">
          <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
            <span>Active Profile Skills</span>
            <Cpu className="h-4 w-4 text-[#4F46E5]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#0F172A]">
            {activeSkillsCount}
          </div>
        </div>
      </div>

      {/* Search & Filters Bar */}
      <section className="sp-card p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search startups, founders, stack (e.g. Composio, TypeScript, UPI)..."
              className="sp-input pl-9"
              aria-label="Search startups and founders"
            />
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 lg:flex lg:items-center">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label="Filter by sector"
              className="sp-input lg:w-44"
            >
              {SECTORS.map((item) => (
                <option key={item.label} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>

            <select
              value={stage}
              onChange={(e) => setStage(e.target.value)}
              aria-label="Filter by stage"
              className="sp-input lg:w-44"
            >
              {STAGES.map((item) => (
                <option key={item.label} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-2">
              <SlidersHorizontal className="hidden h-4 w-4 shrink-0 text-[#64748B] lg:block" />
              <select
                value={minScore}
                onChange={(e) => setMinScore(Number(e.target.value))}
                aria-label="Minimum match score"
                className="sp-input lg:w-32"
              >
                {MIN_SCORES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleReset}
                className="sp-btn-secondary shrink-0 text-xs"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Error / Loading / Empty / Results */}
      {error && (
        <ErrorBanner
          title="Unable to fetch ranked matches"
          message={error}
          onRetry={loadMatches}
        />
      )}

      {loading ? (
        <LoadingSkeletonGrid count={6} />
      ) : matches.length === 0 ? (
        <EmptyState
          icon={Compass}
          badge={hasActiveFilters ? 'Filtered' : '0 matches'}
          title={
            hasActiveFilters
              ? 'No founders match these filters'
              : 'No ranked startups available'
          }
          description={
            hasActiveFilters
              ? 'Try lowering the minimum score threshold or clearing search and sector filters.'
              : 'Add skills or upload a resume in My Profile to score Indian startups.'
          }
          actionLabel={hasActiveFilters ? 'Reset Filters' : 'Go to My Profile'}
          onAction={hasActiveFilters ? handleReset : onNavigateProfile}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {matches.map((item) => (
            <StartupCard
              key={item.founder.slug || item.founder._id}
              startup={item.startup}
              founder={item.founder}
              score={item.score}
              reasons={item.reasons}
              onViewProfile={onViewFounder}
              onDraftEmail={onDraftEmail}
            />
          ))}
        </div>
      )}
    </div>
  );
}

