import React from 'react';
import { AlertTriangle, Inbox, RefreshCw } from 'lucide-react';

export function LoadingSkeletonGrid({ count = 6 }) {
  return (
    <div
      className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
      aria-busy="true"
      aria-label="Loading content"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="sp-card animate-pulse p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-2 flex-1">
              <div className="h-4 w-2/3 rounded bg-slate-200" />
              <div className="h-3 w-1/2 rounded bg-slate-100" />
            </div>
            <div className="h-7 w-14 rounded-full bg-slate-200" />
          </div>
          <div className="mt-4 space-y-2">
            <div className="h-3 w-full rounded bg-slate-100" />
            <div className="h-3 w-5/6 rounded bg-slate-100" />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <div className="h-5 w-16 rounded-md bg-slate-100" />
            <div className="h-5 w-20 rounded-md bg-slate-100" />
            <div className="h-5 w-14 rounded-md bg-slate-100" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function LoadingPanel({ lines = 4 }) {
  return (
    <div className="sp-card animate-pulse p-6" aria-busy="true" aria-label="Loading panel">
      <div className="h-5 w-48 rounded bg-slate-200" />
      <div className="mt-2 h-3.5 w-72 max-w-full rounded bg-slate-100" />
      <div className="mt-6 space-y-3">
        {Array.from({ length: lines }).map((_, idx) => (
          <div
            key={idx}
            className="h-10 rounded-lg bg-slate-100"
            style={{ width: idx === lines - 1 ? '75%' : '100%' }}
          />
        ))}
      </div>
    </div>
  );
}

export function EmptyState({
  icon: Icon = Inbox,
  badge,
  title = 'Nothing here yet',
  description = 'Once data is added, it will appear in this view.',
  actionLabel,
  onAction,
}) {
  return (
    <div className="sp-card flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
        <Icon className="h-6 w-6" />
      </div>
      {badge && (
        <span className="mt-3 inline-flex items-center rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 font-mono text-xs font-medium text-[#475569]">
          {badge}
        </span>
      )}
      <h3 className="mt-3 text-base font-semibold text-[#0F172A]">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-[#475569]">{description}</p>
      {actionLabel && onAction && (
        <button type="button" onClick={onAction} className="sp-btn-primary mt-5">
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function ErrorBanner({
  title = 'Something went wrong',
  message = 'Unable to complete the request. Please try again.',
  onRetry,
  onDismiss,
}) {
  // Keep displayed error concise and strip accidental multiline trace noise
  const cleanMessage = String(message || 'Unable to complete the request.')
    .split('\n')[0]
    .trim();

  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]" />
        <div>
          <p className="text-sm font-semibold text-[#0F172A]">{title}</p>
          <p className="mt-0.5 text-sm text-[#B45309]">{cleanMessage}</p>
        </div>
      </div>
      <div className="flex items-center gap-2 self-end sm:self-center">
        {onRetry && (
          <button type="button" onClick={onRetry} className="sp-btn-secondary text-xs">
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        )}
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="rounded-md px-2.5 py-1.5 text-xs font-medium text-[#475569] hover:bg-amber-100/60 hover:text-[#0F172A]"
          >
            Dismiss
          </button>
        )}
      </div>
    </div>
  );
}

