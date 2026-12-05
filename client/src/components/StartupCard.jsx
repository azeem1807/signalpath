import React from 'react';
import { MapPin, Layers, ShieldAlert, UserCheck, Mail } from 'lucide-react';

function getScoreBadgeClasses(score) {
  if (score >= 60) {
    return 'sp-badge-positive';
  }
  if (score >= 35) {
    return 'border-indigo-200 bg-indigo-50 text-[#4F46E5]';
  }
  return 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]';
}

function getVerificationLabel(status) {
  if (status === 'verified') return 'Verified Public Contact';
  if (status === 'test_placeholder') return 'test_placeholder · No real email exposed';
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
  const isPlaceholder = founder.emailVerificationStatus !== 'verified';

  return (
    <article className="sp-card flex h-full flex-col justify-between p-5 transition-shadow hover:shadow-md">
      <div>
        {/* Header: Startup + Match Score */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="truncate text-base font-semibold text-[#0F172A]">
                {startup.name}
              </h3>
              <span className="inline-flex items-center rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-medium text-[#475569]">
                {startup.category}
              </span>
            </div>

            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#64748B]">
              {startup.stage && (
                <span className="inline-flex items-center gap-1">
                  <Layers className="h-3.5 w-3.5 text-[#64748B]" />
                  {startup.stage}
                </span>
              )}
              {startup.headquarters && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-[#64748B]" />
                  {startup.headquarters}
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
        <div className="mt-3.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[#0F172A]">{founder.name}</p>
              <p className="truncate text-xs text-[#475569]">{founder.role}</p>
            </div>
          </div>
          <div className="mt-2">
            <span
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium ${
                isPlaceholder ? 'sp-badge-warning' : 'sp-badge-positive'
              }`}
            >
              <ShieldAlert className="h-3 w-3 shrink-0" />
              {getVerificationLabel(founder.emailVerificationStatus)}
            </span>
          </div>
        </div>

        {/* Top 2-3 Match Reasons */}
        {reasons.length > 0 && (
          <div className="mt-3.5 space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
              Why you match
            </p>
            <ul className="space-y-1.5 text-xs leading-relaxed text-[#475569]">
              {reasons.slice(0, 3).map((reason, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#4F46E5]" />
                  <span>{reason}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="mt-5 flex items-center gap-2 border-t border-[#E2E8F0] pt-3.5">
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

