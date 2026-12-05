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
    <div className="sp-card p-5 space-y-4">
      <div className="flex items-center justify-between gap-3 border-b border-[#E2E8F0] pb-3">
        <div>
          <h3 className="text-sm font-semibold text-[#0F172A]">Match Score Breakdown</h3>
          <p className="text-xs text-[#64748B]">
            Deterministic 100-point rubric across 5 transparent signals
          </p>
        </div>
        {typeof score === 'number' && (
          <span className="sp-badge-positive inline-flex items-center gap-1 rounded-full px-3 py-1 font-mono text-sm font-semibold">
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
          const isStrong = pct >= 70;
          const matchedItems = getMatchedItems(entry);

          return (
            <div key={key} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-[#0F172A]">{label}</span>
                <span className="font-mono font-semibold text-[#475569]">
                  {earned} / {cap} pts
                </span>
              </div>

              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    isStrong ? 'bg-[#0F766E]' : 'bg-[#4F46E5]'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>

              {matchedItems.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {matchedItems.slice(0, 6).map((item, idx) => (
                    <span
                      key={`${key}-${idx}`}
                      className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-medium text-[#475569]"
                    >
                      <CheckCircle2 className="h-2.5 w-2.5 text-[#0F766E]" />
                      {item}
                    </span>
                  ))}
                  {matchedItems.length > 6 && (
                    <span className="px-1 py-0.5 font-mono text-[11px] text-[#64748B]">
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

