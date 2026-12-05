import React from 'react';
import { CheckCircle2 } from 'lucide-react';

const BREAKDOWN_CATEGORIES = [
  { key: 'skillsOverlap', label: 'Skills Overlap', max: 35 },
  { key: 'projectsAndDomain', label: 'Projects & Domain Alignment', max: 25 },
  { key: 'interestsAndRoles', label: 'Interests & Target Roles', max: 20 },
  { key: 'educationAndBuilder', label: 'Education & Builder Context', max: 10 },
  { key: 'profileCompleteness', label: 'Profile Completeness', max: 10 },
];

function getMatchedItems(entry = {}) {
  const items = [];
  if (Array.isArray(entry.matched)) items.push(...entry.matched);
  if (Array.isArray(entry.alignedProjects)) {
    for (const proj of entry.alignedProjects) {
      if (!items.includes(proj)) items.push(`Project: ${proj}`);
    }
  }
  if (items.length === 0 && Array.isArray(entry.completedFields)) {
    items.push(...entry.completedFields);
  }
  return items;
}

export default function MatchBreakdown({ breakdown = {}, score }) {
  return (
    <div className="sp-card space-y-4 p-5">
      <div className="sp-border flex items-center justify-between gap-3 border-b pb-3">
        <div>
          <h3 className="sp-text text-sm font-semibold">Match Score Breakdown</h3>
          <p className="sp-text-muted text-xs">
            Deterministic 100-point rubric across 5 transparent signals
          </p>
        </div>
        {typeof score === 'number' && (
          <span className="sp-brand-gradient inline-flex items-center gap-1 rounded-full px-3 py-1 font-mono text-sm font-semibold">
            {score} / 100
          </span>
        )}
      </div>

      <div className="space-y-4">
        {BREAKDOWN_CATEGORIES.map(({ key, label, max }) => {
          const entry = breakdown[key] || { score: 0, max };
          const earned = Number(entry.score) || 0;
          const cap = Number(entry.max) || max;
          const pct = cap > 0 ? Math.min(100, Math.round((earned / cap) * 100)) : 0;
          const matchedItems = getMatchedItems(entry);

          return (
            <div key={key} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="sp-text font-medium">{label}</span>
                <span className="sp-text-secondary font-mono font-semibold">
                  {earned} / {cap} pts
                </span>
              </div>

              <div className="sp-progress-track h-2 w-full overflow-hidden rounded-full">
                <div
                  className="sp-progress-fill h-full rounded-full transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>

              {matchedItems.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {matchedItems.slice(0, 6).map((item, idx) => (
                    <span
                      key={`${key}-${idx}`}
                      className="sp-badge-neutral inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium"
                    >
                      <CheckCircle2
                        className="h-2.5 w-2.5"
                        style={{ color: 'var(--sp-accent-solid)' }}
                      />
                      {item}
                    </span>
                  ))}
                  {matchedItems.length > 6 && (
                    <span className="sp-text-muted px-1 py-0.5 font-mono text-[11px]">
                      +{matchedItems.length - 6} more
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
