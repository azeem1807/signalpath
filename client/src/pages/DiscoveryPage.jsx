import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  RotateCcw,
  Users,
  Award,
  Send,
  Cpu,
  Compass,
  SlidersHorizontal,
  FileSpreadsheet,
  Upload,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { fetchMatches, fetchOutreach, importExcelSheet } from '../api/client';
import StartupCard from '../components/StartupCard';
import {
  EmptyState,
  ErrorBanner,
  LoadingSkeletonGrid,
} from '../components/StateViews';

const BASE_SECTORS = [
  'AI/DevTools',
  'B2B SaaS',
  'Fintech/Infra',
  'Consumer/Health/EdTech',
];

const BASE_STAGES = [
  'Series A',
  'Series B',
  'Series C',
  'Growth / Late Stage',
  'Bootstrapped / Profitable',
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
  const [allMatches, setAllMatches] = useState([]);
  const [totalFounders, setTotalFounders] = useState(0);
  const [outreachTotal, setOutreachTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Excel import state
  const [showImportPanel, setShowImportPanel] = useState(false);
  const [excelFile, setExcelFile] = useState(null);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState('');
  const [importResult, setImportResult] = useState(null);
  const excelInputRef = useRef(null);
  const onMatchesLoadedRef = useRef(onMatchesLoaded);

  useEffect(() => {
    onMatchesLoadedRef.current = onMatchesLoaded;
  }, [onMatchesLoaded]);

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
      if (!search && !category && !stage && minScore === 0) {
        setAllMatches(loadedMatches);
        if (onMatchesLoadedRef.current) onMatchesLoadedRef.current(loadedMatches);
      }
    } catch (err) {
      setError(err.message || 'Unable to load ranked startup matches.');
    } finally {
      setLoading(false);
    }
  }, [search, category, stage, minScore]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadMatches();
    }, 250);
    return () => clearTimeout(timer);
  }, [loadMatches, outreachRefreshKey]);

  const sectorOptions = useMemo(() => {
    const dynamic = allMatches
      .map((m) => m.startup && m.startup.category)
      .filter(Boolean);
    return Array.from(new Set([...BASE_SECTORS, ...dynamic]));
  }, [allMatches]);

  const stageOptions = useMemo(() => {
    const dynamic = allMatches
      .map((m) => m.startup && m.startup.stage)
      .filter(Boolean);
    return Array.from(new Set([...BASE_STAGES, ...dynamic]));
  }, [allMatches]);

  const handleReset = () => {
    setSearch('');
    setCategory('');
    setStage('');
    setMinScore(0);
  };

  const handleImportExcel = async (e) => {
    e.preventDefault();
    setImportError('');
    setImportResult(null);

    if (!excelFile) {
      setImportError('Please select an .xlsx, .xls, or .csv spreadsheet first.');
      return;
    }

    setImporting(true);
    try {
      const res = await importExcelSheet(excelFile);
      setImportResult(res);
      setExcelFile(null);
      if (excelInputRef.current) excelInputRef.current.value = '';
      await loadMatches();
    } catch (err) {
      setImportError(err.message || 'Failed to import Excel sheet.');
    } finally {
      setImporting(false);
    }
  };

  const hasActiveFilters = Boolean(search || category || stage || minScore > 0);
  const topMatchScore = matches.length > 0 ? matches[0].score : 0;
  const activeSkillsCount = Array.isArray(profile?.skills) ? profile.skills.length : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="sp-text text-2xl font-semibold tracking-tight">
            Discover &amp; Matches
          </h1>
          <p className="sp-text-secondary mt-1 text-sm">
            Curated &amp; imported Indian startups and founders ranked transparently against your profile.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start">
          <button
            type="button"
            onClick={() => setShowImportPanel((v) => !v)}
            className="sp-btn-secondary text-xs"
          >
            <FileSpreadsheet className="h-4 w-4" style={{ color: 'var(--sp-accent-solid)' }} />
            Import Excel (.xlsx / .csv)
            {showImportPanel ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={onNavigateProfile}
            className="sp-btn-secondary text-xs"
          >
            Edit Profile ({activeSkillsCount} skills)
          </button>
        </div>
      </div>

      {/* Expandable Excel Sheet Importer Card */}
      {showImportPanel && (
        <section className="sp-card p-5 space-y-4">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="sp-text text-sm font-semibold">
                Import Startups &amp; Founders from Excel / CSV
              </h2>
              <p className="sp-text-secondary mt-0.5 text-xs">
                Upload an <span className="font-mono">.xlsx</span>, <span className="font-mono">.xls</span>, or{' '}
                <span className="font-mono">.csv</span> file. Columns like Startup, Founder, Role, Sector, Stage, Location, Website, Email, Source, Notes, and Focus are mapped automatically without fabricating missing data.
              </p>
            </div>
          </div>

          <form onSubmit={handleImportExcel} className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <label className="sp-surface-alt sp-border flex flex-1 cursor-pointer items-center gap-3 rounded-xl border border-dashed px-4 py-3 text-xs">
              <Upload className="h-4 w-4 shrink-0" style={{ color: 'var(--sp-accent-solid)' }} />
              <span className="sp-text truncate font-medium">
                {excelFile ? `${excelFile.name} (${(excelFile.size / 1024).toFixed(1)} KB)` : 'Choose .xlsx, .xls, or .csv spreadsheet...'}
              </span>
              <input
                ref={excelInputRef}
                type="file"
                accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
                onChange={(e) => {
                  setExcelFile(e.target.files && e.target.files[0] ? e.target.files[0] : null);
                  setImportError('');
                }}
                className="hidden"
              />
            </label>

            <button
              type="submit"
              disabled={importing}
              className="sp-btn-primary shrink-0 text-xs"
            >
              <FileSpreadsheet className="h-4 w-4" />
              {importing ? 'Importing…' : 'Upload & Merge Sheet'}
            </button>
          </form>

          {importError && (
            <ErrorBanner
              title="Spreadsheet import error"
              message={importError}
              onDismiss={() => setImportError('')}
            />
          )}

          {importResult && (
            <div role="status" className="sp-badge-positive flex flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-3 text-xs font-medium">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  Imported {importResult.importedStartups} startups &amp; {importResult.importedFounders} founders into {importResult.storageMode}.
                </span>
              </div>
              <span className="font-mono">
                Total: {importResult.totalStartups} startups / {importResult.totalFounders} founders
              </span>
            </div>
          )}
        </section>
      )}

      {/* Top KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="sp-card p-4">
          <div className="sp-text-muted flex items-center justify-between text-xs font-medium">
            <span>Ranked Founders</span>
            <Users className="h-4 w-4" style={{ color: 'var(--sp-accent-solid)' }} />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="sp-text font-mono text-2xl font-semibold">
              {matches.length}
            </span>
            {hasActiveFilters && totalFounders > 0 && (
              <span className="sp-text-muted font-mono text-xs">/ {totalFounders}</span>
            )}
          </div>
        </div>

        <div className="sp-card p-4">
          <div className="sp-text-muted flex items-center justify-between text-xs font-medium">
            <span>Top Match Score</span>
            <Award className="h-4 w-4" style={{ color: 'var(--sp-accent-soft-text)' }} />
          </div>
          <div className="mt-2 flex items-baseline gap-1">
            <span
              className="font-mono text-2xl font-semibold"
              style={{ color: 'var(--sp-accent-soft-text)' }}
            >
              {topMatchScore}
            </span>
            <span className="sp-text-muted font-mono text-xs">/ 100</span>
          </div>
        </div>

        <div className="sp-card p-4">
          <div className="sp-text-muted flex items-center justify-between text-xs font-medium">
            <span>Drafted &amp; Test Emails</span>
            <Send className="h-4 w-4" style={{ color: 'var(--sp-warning-text)' }} />
          </div>
          <div className="sp-text mt-2 font-mono text-2xl font-semibold">
            {outreachTotal}
          </div>
        </div>

        <div className="sp-card p-4">
          <div className="sp-text-muted flex items-center justify-between text-xs font-medium">
            <span>Active Profile Skills</span>
            <Cpu className="h-4 w-4" style={{ color: 'var(--sp-accent-solid)' }} />
          </div>
          <div className="sp-text mt-2 font-mono text-2xl font-semibold">
            {activeSkillsCount}
          </div>
        </div>
      </div>

      {/* Search & Filters Bar */}
      <section className="sp-card p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="sp-text-muted pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" />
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
              <option value="">All Sectors</option>
              {sectorOptions.map((sec) => (
                <option key={sec} value={sec}>
                  {sec}
                </option>
              ))}
            </select>

            <select
              value={stage}
              onChange={(e) => setStage(e.target.value)}
              aria-label="Filter by stage"
              className="sp-input lg:w-44"
            >
              <option value="">All Stages</option>
              {stageOptions.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-2">
              <SlidersHorizontal className="sp-text-muted hidden h-4 w-4 shrink-0 lg:block" />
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

      {loading && matches.length === 0 ? (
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
          {matches.map((item, idx) => (
            <StartupCard
              key={
                item.founder?._id ||
                item.founder?.slug ||
                `${item.startup?.slug || 'startup'}-${item.founder?.name || idx}`
              }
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
