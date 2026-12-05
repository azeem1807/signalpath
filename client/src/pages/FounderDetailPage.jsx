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

  // Ensure compact founder switcher has options even if user navigated directly via sidebar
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
              className="shrink-0 text-xs font-medium text-[#64748B]"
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
                  <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
                    {founder.name}
                  </h1>
                  <span className="rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-[#4F46E5]">
                    {founder.role}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#475569]">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#0F172A]">
                    <Building2 className="h-4 w-4 text-[#4F46E5]" />
                    {startup.name}
                  </span>
                  <span className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-xs font-medium text-[#475569]">
                    {startup.category}
                  </span>
                  {startup.stage && (
                    <span className="inline-flex items-center gap-1 text-xs text-[#64748B]">
                      <Layers className="h-3.5 w-3.5" />
                      {startup.stage}
                    </span>
                  )}
                  {startup.headquarters && (
                    <span className="inline-flex items-center gap-1 text-xs text-[#64748B]">
                      <MapPin className="h-3.5 w-3.5" />
                      {startup.headquarters}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-xs font-medium ${
                    founder.emailVerificationStatus === 'verified'
                      ? 'sp-badge-positive'
                      : 'sp-badge-warning'
                  }`}
                >
                  <ShieldAlert className="h-3.5 w-3.5" />
                  {founder.emailVerificationStatus === 'verified'
                    ? 'verified'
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
            <div className="mt-5 grid grid-cols-1 gap-5 border-t border-[#E2E8F0] pt-5 lg:grid-cols-2">
              <div className="space-y-3">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                  Founder Background
                </h2>
                <p className="text-sm leading-relaxed text-[#0F172A]">{founder.bio}</p>
                {founder.notableBackground && (
                  <p className="text-xs leading-relaxed text-[#475569]">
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
                <h2 className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                  About {startup.name}
                </h2>
                <p className="text-sm leading-relaxed text-[#0F172A]">{startup.description}</p>
                {startup.productSummary && (
                  <p className="text-xs leading-relaxed text-[#475569]">
                    {startup.productSummary}
                  </p>
                )}
                {techOrFocusTags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {techOrFocusTags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 font-mono text-[11px] font-medium text-[#475569]"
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
                <div className="sp-card p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-[#4F46E5]" />
                    <h3 className="text-sm font-semibold text-[#0F172A]">
                      Explainable Match Reasons
                    </h3>
                  </div>
                  <ul className="space-y-2 text-sm leading-relaxed text-[#475569]">
                    {match.reasons.map((reason, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#4F46E5]" />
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

