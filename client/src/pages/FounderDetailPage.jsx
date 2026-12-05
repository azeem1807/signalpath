import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ExternalLink,
  MapPin,
  Layers,
  ShieldAlert,
  Sparkles,
  Building2,
  UserCheck,
} from 'lucide-react';
import { fetchFounderDetail, fetchMatches } from '../api/client';
import MatchBreakdown from '../components/MatchBreakdown';
import EmailComposer from '../components/EmailComposer';
import { EmptyState, ErrorBanner, LoadingPanel } from '../components/StateViews';

export default function FounderDetailPage({
  founderId,
  foundersList = [],
  profile,
  autoDraft = false,
  initialDraft = null,
  onSelectFounder,
  onBackToDiscover,
  onOutreachSaved,
}) {
  const [detail, setDetail] = useState(null);
  const [switcherOptions, setSwitcherOptions] = useState(foundersList);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const composerRef = useRef(null);

  useEffect(() => {
    if (foundersList && foundersList.length > 0) {
      setSwitcherOptions(foundersList);
      return;
    }

    let cancelled = false;
    fetchMatches()
      .then((res) => {
        if (cancelled) return;
        const list = res.matches || [];
        setSwitcherOptions(list);
        if (!founderId && list.length > 0 && onSelectFounder) {
          onSelectFounder(list[0].founder.slug || list[0].founder._id);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [foundersList, founderId, onSelectFounder]);

  const loadFounder = useCallback(async () => {
    if (!founderId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await fetchFounderDetail(founderId);
      setDetail(res);
    } catch (err) {
      setError(err.message || 'Unable to load founder profile.');
      setDetail(null);
    } finally {
      setLoading(false);
    }
  }, [founderId]);

  useEffect(() => {
    loadFounder();
  }, [loadFounder]);

  useEffect(() => {
    if (autoDraft && !loading && detail && composerRef.current) {
      composerRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [autoDraft, loading, detail]);

  if (!founderId && loading) {
    return <LoadingPanel lines={6} />;
  }

  if (!founderId && !loading) {
    return (
      <EmptyState
        icon={UserCheck}
        title="No founder selected"
        description="Choose a startup & founder from Discover & Matches to inspect fit and draft a personalized email."
        actionLabel="Back to Discover"
        onAction={onBackToDiscover}
      />
    );
  }

  const founder = detail && detail.founder;
  const startup = detail && detail.startup;
  const match = detail && detail.match;

  const techOrFocusTags = Array.from(
    new Set([
      ...((startup && startup.techStack) || []),
      ...((startup && startup.tags) || []),
    ])
  );

  return (
    <div className="space-y-6">
      {/* Top Bar: Back button & Founder Switcher */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={onBackToDiscover}
          className="sp-btn-secondary self-start text-xs"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Discover
        </button>

        {switcherOptions.length > 0 && (
          <div className="flex items-center gap-2">
            <label
              htmlFor="founder-switcher"
              className="sp-text-muted shrink-0 text-xs font-medium"
            >
              Switch Founder:
            </label>
            <select
              id="founder-switcher"
              value={founderId || ''}
              onChange={(e) => onSelectFounder && onSelectFounder(e.target.value)}
              className="sp-input w-full sm:w-72"
            >
              {switcherOptions.map((item) => {
                const idVal = item.founder.slug || item.founder._id;
                return (
                  <option key={idVal} value={idVal}>
                    {item.founder.name} — {item.startup.name} ({item.score}%)
                  </option>
                );
              })}
            </select>
          </div>
        )}
      </div>

      {error && (
        <ErrorBanner
          title="Could not load founder profile"
          message={error}
          onRetry={loadFounder}
        />
      )}

      {loading ? (
        <div className="space-y-6">
          <LoadingPanel lines={5} />
          <LoadingPanel lines={6} />
        </div>
      ) : founder && startup ? (
        <>
          {/* Founder & Startup Header Card */}
          <section className="sp-card p-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="sp-text text-2xl font-semibold tracking-tight">
                    {founder.name}
                  </h1>
                  {founder.role && (
                    <span className="sp-badge-positive rounded-md px-2.5 py-0.5 text-xs font-medium">
                      {founder.role}
                    </span>
                  )}
                </div>

                <div className="sp-text-secondary flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                  <span className="sp-text inline-flex items-center gap-1.5 font-medium">
                    <Building2
                      className="h-4 w-4"
                      style={{ color: 'var(--sp-accent-solid)' }}
                    />
                    {startup.name}
                  </span>
                  <span className="sp-badge-neutral rounded-md px-2 py-0.5 text-xs font-medium">
                    {startup.category || 'General'}
                  </span>
                  {startup.stage && (
                    <span className="sp-text-muted inline-flex items-center gap-1 text-xs">
                      <Layers className="h-3.5 w-3.5" />
                      {startup.stage}
                    </span>
                  )}
                  {startup.headquarters && (
                    <span className="sp-text-muted inline-flex items-center gap-1 text-xs">
                      <MapPin className="h-3.5 w-3.5" />
                      {startup.headquarters}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-xs font-medium ${
                    founder.emailVerificationStatus === 'verified'
                      ? 'sp-badge-positive'
                      : 'sp-badge-warning'
                  }`}
                >
                  <ShieldAlert className="h-3.5 w-3.5" />
                  {founder.emailVerificationStatus === 'verified'
                    ? 'verified'
                    : founder.emailVerificationStatus === 'not_provided'
                      ? 'not_provided'
                      : 'test_placeholder (no real email)'}
                </span>

                {startup.websiteUrl && (
                  <a
                    href={startup.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="sp-btn-secondary text-xs"
                  >
                    Website
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}

                {(founder.sourceUrl || startup.sourceUrl) && (
                  <a
                    href={founder.sourceUrl || startup.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="sp-btn-secondary text-xs"
                  >
                    Public Source
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </div>

            {/* Founder Bio & Startup Overview */}
            <div className="sp-border mt-5 grid grid-cols-1 gap-5 border-t pt-5 lg:grid-cols-2">
              <div className="space-y-3">
                <h2 className="sp-text-muted text-xs font-semibold uppercase tracking-wide">
                  Founder Background
                </h2>
                <p className="sp-text text-sm leading-relaxed">
                  {founder.bio || 'No additional founder bio provided in source data.'}
                </p>
                {founder.notableBackground && (
                  <p className="sp-text-secondary text-xs leading-relaxed">
                    {founder.notableBackground}
                  </p>
                )}
                {Array.isArray(founder.focusAreas) && founder.focusAreas.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {founder.focusAreas.map((area) => (
                      <span
                        key={area}
                        className="sp-badge-positive rounded-md px-2.5 py-0.5 text-xs font-medium"
                      >
                        {area}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <h2 className="sp-text-muted text-xs font-semibold uppercase tracking-wide">
                  About {startup.name}
                </h2>
                <p className="sp-text text-sm leading-relaxed">
                  {startup.description || 'No startup description provided in source data.'}
                </p>
                {startup.productSummary && (
                  <p className="sp-text-secondary text-xs leading-relaxed">
                    {startup.productSummary}
                  </p>
                )}
                {techOrFocusTags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {techOrFocusTags.map((tag) => (
                      <span
                        key={tag}
                        className="sp-badge-neutral rounded-md px-2 py-0.5 font-mono text-[11px] font-medium"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Match Breakdown & Reasons + Email Composer */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <div className="space-y-6 xl:col-span-5">
              <MatchBreakdown
                breakdown={(match && match.breakdown) || {}}
                score={match ? match.score : undefined}
              />

              {match && Array.isArray(match.reasons) && match.reasons.length > 0 && (
                <div className="sp-card space-y-3 p-5">
                  <div className="flex items-center gap-2">
                    <Sparkles
                      className="h-4 w-4"
                      style={{ color: 'var(--sp-accent-solid)' }}
                    />
                    <h3 className="sp-text text-sm font-semibold">
                      Explainable Match Reasons
                    </h3>
                  </div>
                  <ul className="sp-text-secondary space-y-2 text-sm leading-relaxed">
                    {match.reasons.map((reason, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <span
                          className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{ backgroundColor: 'var(--sp-accent-solid)' }}
                        />
                        <span>{reason}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div ref={composerRef} className="xl:col-span-7">
              <EmailComposer
                founder={founder}
                startup={startup}
                profile={profile}
                initialDraft={initialDraft}
                autoGenerate={autoDraft}
                onOutreachSaved={onOutreachSaved}
              />
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
