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
            <div className="flex-1 space-y-2">
              <div className="sp-skeleton h-4 w-2/3 rounded" />
              <div className="sp-skeleton-soft h-3 w-1/2 rounded" />
            </div>
            <div className="sp-skeleton h-7 w-14 rounded-full" />
          </div>
          <div className="mt-4 space-y-2">
            <div className="sp-skeleton-soft h-3 w-full rounded" />
            <div className="sp-skeleton-soft h-3 w-5/6 rounded" />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <div className="sp-skeleton-soft h-5 w-16 rounded-md" />
            <div className="sp-skeleton-soft h-5 w-20 rounded-md" />
            <div className="sp-skeleton-soft h-5 w-14 rounded-md" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function LoadingPanel({ lines = 4 }) {
  return (
    <div className="sp-card animate-pulse p-6" aria-busy="true" aria-label="Loading panel">
      <div className="sp-skeleton h-5 w-48 rounded" />
      <div className="sp-skeleton-soft mt-2 h-3.5 w-72 max-w-full rounded" />
      <div className="mt-6 space-y-3">
        {Array.from({ length: lines }).map((_, idx) => (
          <div
            key={idx}
            className="sp-skeleton-soft h-10 rounded-lg"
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
      <div className="sp-surface-alt sp-border sp-text-secondary flex h-12 w-12 items-center justify-center rounded-xl border">
        <Icon className="h-6 w-6" />
      </div>
      {badge && (
        <span className="sp-badge-neutral mt-3 inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-xs font-medium">
          {badge}
        </span>
      )}
      <h3 className="sp-text mt-3 text-base font-semibold">{title}</h3>
      <p className="sp-text-secondary mt-1.5 max-w-md text-sm">{description}</p>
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
  const cleanMessage = String(message || 'Unable to complete the request.')
    .split('\n')[0]
    .trim();

  return (
    <div
      role="alert"
      className="sp-badge-warning flex flex-col gap-3 rounded-xl px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
        <div>
          <p className="sp-text text-sm font-semibold">{title}</p>
          <p className="mt-0.5 text-sm">{cleanMessage}</p>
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
            className="sp-btn-secondary text-xs"
          >
            Dismiss
          </button>
        )}
      </div>
    </div>
  );
}
