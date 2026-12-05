import React from 'react';
import { MapPin, Layers, ShieldAlert, UserCheck, Mail, Globe } from 'lucide-react';

function getScoreBadgeClasses(score) {
  if (score >= 60) return 'sp-brand-gradient border-transparent shadow-xs';
  if (score >= 35) return 'sp-badge-positive';
  return 'sp-badge-neutral';
}

function getVerificationLabel(status) {
  if (status === 'verified') return 'Verified Public Contact';
  if (status === 'test_placeholder') return 'test_placeholder · Safe demo inbox';
  if (status === 'not_provided') return 'No email in sheet';
  return 'Unverified Contact';
}

export default function StartupCard({
  startup,
  founder,
  score,
  reasons = [],
  onViewProfile,
  onDraftEmail,
}) {
  const founderId = founder.slug || founder._id;
  const isVerified = founder.emailVerificationStatus === 'verified';
  const tags = Array.from(
    new Set([...(startup.techStack || []), ...(startup.tags || [])])
  ).slice(0, 4);

  return (
    <article className="sp-card sp-card-interactive flex h-full flex-col justify-between p-5 transition-colors duration-150">
      <div>
        {/* Header: Startup + Match Score */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="sp-text truncate text-base font-semibold">
                {startup.name}
              </h3>
              <span className="sp-badge-positive inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium">
                {startup.category || 'General'}
              </span>
            </div>

            <div className="sp-text-muted mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              {startup.stage && (
                <span className="inline-flex items-center gap-1">
                  <Layers className="h-3.5 w-3.5" />
                  {startup.stage}
                </span>
              )}
              {startup.headquarters && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" />
                  {startup.headquarters}
                </span>
              )}
              {startup.websiteUrl && (
                <span className="inline-flex items-center gap-1">
                  <Globe className="h-3.5 w-3.5" />
                  {startup.websiteUrl.replace(/^https?:\/\/(www\.)?/i, '').split('/')[0]}
                </span>
              )}
            </div>
          </div>

          <div
            className={`shrink-0 rounded-full border px-2.5 py-1 font-mono text-xs font-semibold ${getScoreBadgeClasses(
              score
            )}`}
            title="Explainable candidate match score"
          >
            {score}/100
          </div>
        </div>

        {/* Founder Info & Verification Badge */}
        <div className="sp-surface-alt sp-border mt-3.5 rounded-xl border px-3.5 py-2.5">
          <div className="min-w-0">
            <p className="sp-text truncate text-sm font-semibold">{founder.name}</p>
            <p className="sp-text-secondary truncate text-xs">
              {founder.role || 'Founder'}
            </p>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-[11px] font-medium ${
                isVerified ? 'sp-badge-positive' : 'sp-badge-warning'
              }`}
            >
              <ShieldAlert className="h-3 w-3 shrink-0" />
              {getVerificationLabel(founder.emailVerificationStatus)}
            </span>
            {startup.importSource === 'excel_import' && (
              <span className="sp-badge-neutral rounded-md px-2 py-0.5 font-mono text-[10px] font-medium">
                Excel Import
              </span>
            )}
          </div>
        </div>

        {/* Structured Stack / Focus Tags */}
        {tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {tags.map((tag) => (
              <span
                key={tag}
                className="sp-badge-neutral rounded-md px-2 py-0.5 font-mono text-[11px] font-medium"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        {/* Top 2-3 Match Reasons */}
        {reasons.length > 0 && (
          <div className="mt-3.5 space-y-1.5">
            <p className="sp-text-muted text-[11px] font-semibold uppercase tracking-wide">
              Why you match
            </p>
            <ul className="sp-text-secondary space-y-1.5 text-xs leading-relaxed">
              {reasons.slice(0, 3).map((reason, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span
                    className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: 'var(--sp-accent-solid)' }}
                  />
                  <span>{reason}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="sp-border mt-5 flex items-center gap-2 border-t pt-3.5">
        <button
          type="button"
          onClick={() => onViewProfile(founderId)}
          className="sp-btn-secondary flex-1 text-xs"
        >
          <UserCheck className="h-3.5 w-3.5" />
          View Profile
        </button>
        <button
          type="button"
          onClick={() => onDraftEmail(founderId)}
          className="sp-btn-primary flex-1 text-xs"
        >
          <Mail className="h-3.5 w-3.5" />
          Draft Email
        </button>
      </div>
    </article>
  );
}
