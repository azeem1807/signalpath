import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Send,
  Trash2,
  ExternalLink,
  Check,
  RefreshCw,
} from 'lucide-react';
import {
  deleteOutreach,
  fetchOutreach,
  updateOutreach,
} from '../api/client';
import { EmptyState, ErrorBanner, LoadingPanel } from '../components/StateViews';

const STATUS_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'drafted', label: 'Drafted' },
  { id: 'test_sent', label: 'Test Sent' },
  { id: 'sent', label: 'Sent' },
  { id: 'follow_up', label: 'Follow-up' },
  { id: 'replied', label: 'Replied' },
];

const STATUS_OPTIONS = [
  { value: 'draft', label: 'Drafted' },
  { value: 'test_sent', label: 'Test Sent' },
  { value: 'sent', label: 'Sent' },
  { value: 'follow_up', label: 'Follow-up' },
  { value: 'replied', label: 'Replied' },
];

function getStatusBadgeClass(status) {
  if (status === 'replied' || status === 'sent') return 'sp-badge-positive';
  if (status === 'test_sent' || status === 'follow_up') return 'border-indigo-200 bg-indigo-50 text-[#4F46E5]';
  return 'sp-badge-warning';
}

export default function OutreachPage({
  foundersList = [],
  refreshKey = 0,
  onOpenDraft,
  onNavigateDiscover,
  onOutreachChanged,
}) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [records, setRecords] = useState([]);
  const [counts, setCounts] = useState({
    total: 0,
    draft: 0,
    test_sent: 0,
    sent: 0,
    follow_up: 0,
    replied: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');
  const [notesDrafts, setNotesDrafts] = useState({});
  const [savedNoteId, setSavedNoteId] = useState('');

  const founderRoleMap = useMemo(() => {
    const map = new Map();
    for (const item of foundersList) {
      if (item && item.founder) {
        if (item.founder.slug) map.set(item.founder.slug, item.founder.role || '');
        if (item.founder._id) map.set(String(item.founder._id), item.founder.role || '');
      }
    }
    return map;
  }, [foundersList]);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchOutreach({
        status: statusFilter !== 'all' ? statusFilter : undefined,
      });
      const list = res.records || [];
      setRecords(list);
      if (res.counts) setCounts(res.counts);

      const initialNotes = {};
      for (const rec of list) {
        initialNotes[rec._id] = rec.notes || '';
      }
      setNotesDrafts(initialNotes);
    } catch (err) {
      setError(err.message || 'Unable to load outreach records.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords, refreshKey]);

  const handleStatusChange = async (id, nextStatus) => {
    setBusyId(id);
    setError('');
    try {
      await updateOutreach(id, { status: nextStatus });
      await loadRecords();
      if (onOutreachChanged) onOutreachChanged();
    } catch (err) {
      setError(err.message || 'Failed to update outreach status.');
    } finally {
      setBusyId('');
    }
  };

  const handleSaveNote = async (rec) => {
    const draftNote = notesDrafts[rec._id] ?? '';
    if (draftNote === (rec.notes || '')) return;

    setBusyId(rec._id);
    setError('');
    try {
      const res = await updateOutreach(rec._id, { notes: draftNote });
      if (res && res.record) {
        setRecords((prev) => prev.map((r) => (r._id === rec._id ? res.record : r)));
      }
      setSavedNoteId(rec._id);
      setTimeout(() => setSavedNoteId((curr) => (curr === rec._id ? '' : curr)), 1800);
      if (onOutreachChanged) onOutreachChanged();
    } catch (err) {
      setError(err.message || 'Failed to save note.');
    } finally {
      setBusyId('');
    }
  };

  const handleDelete = async (id) => {
    setBusyId(id);
    setError('');
    try {
      await deleteOutreach(id);
      await loadRecords();
      if (onOutreachChanged) onOutreachChanged();
    } catch (err) {
      setError(err.message || 'Failed to delete outreach record.');
    } finally {
      setBusyId('');
    }
  };

  const summaryItems = [
    { id: 'all', label: 'Total', value: counts.total ?? 0 },
    { id: 'drafted', label: 'Drafted', value: counts.draft ?? 0 },
    { id: 'test_sent', label: 'Test Sent', value: counts.test_sent ?? 0 },
    { id: 'sent', label: 'Sent', value: counts.sent ?? 0 },
    { id: 'follow_up', label: 'Follow-up', value: counts.follow_up ?? 0 },
    { id: 'replied', label: 'Replied', value: counts.replied ?? 0 },
  ];

  const getFounderRole = (rec) =>
    rec.founderRole ||
    founderRoleMap.get(rec.founderSlug) ||
    founderRoleMap.get(String(rec.founderId || '')) ||
    '';

  const renderNotesControl = (rec) => {
    const noteVal = notesDrafts[rec._id] ?? '';
    const isDirty = noteVal !== (rec.notes || '');
    const justSaved = savedNoteId === rec._id;

    return (
      <div className="flex items-center gap-1.5">
        <input
          type="text"
          value={noteVal}
          onChange={(e) =>
            setNotesDrafts((prev) => ({ ...prev, [rec._id]: e.target.value }))
          }
          onBlur={() => handleSaveNote(rec)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleSaveNote(rec);
            }
          }}
          placeholder="Add follow-up note..."
          aria-label={`Notes for ${rec.founderName || rec.subject}`}
          className="sp-input py-1.5 text-xs"
        />
        {isDirty && (
          <button
            type="button"
            disabled={busyId === rec._id}
            onClick={() => handleSaveNote(rec)}
            className="sp-btn-secondary shrink-0 px-2 py-1.5 text-xs"
            title="Save note"
          >
            Save
          </button>
        )}
        {justSaved && !isDirty && (
          <Check className="h-4 w-4 shrink-0 text-[#0F766E]" aria-label="Note saved" />
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            Outreach Tracker
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Manage generated drafts, safe test sends, follow-up notes, and reply statuses.
          </p>
        </div>

        <button
          type="button"
          onClick={loadRecords}
          disabled={loading}
          className="sp-btn-secondary self-start text-xs"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Compact Status Summary Strip */}
      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
        {summaryItems.map((item) => {
          const active = statusFilter === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setStatusFilter(item.id)}
              className={`sp-card p-3 text-left transition-colors cursor-pointer ${
                active
                  ? 'border-[#4F46E5] ring-2 ring-indigo-500/15'
                  : 'hover:border-[#CBD5E1]'
              }`}
            >
              <div className="text-[11px] font-medium text-[#64748B]">{item.label}</div>
              <div className="mt-1 font-mono text-lg font-semibold text-[#0F172A]">
                {item.value}
              </div>
            </button>
          );
        })}
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {STATUS_FILTERS.map((f) => {
          const active = statusFilter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? 'border-[#4F46E5] bg-indigo-50 text-[#4F46E5]'
                  : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {error && (
        <ErrorBanner
          title="Outreach action error"
          message={error}
          onRetry={loadRecords}
          onDismiss={() => setError('')}
        />
      )}

      {loading ? (
        <LoadingPanel lines={5} />
      ) : records.length === 0 ? (
        <EmptyState
          icon={Send}
          badge={statusFilter === 'all' ? '0 records' : statusFilter}
          title={
            statusFilter === 'all'
              ? 'No outreach records yet'
              : `No "${statusFilter}" outreach records`
          }
          description={
            statusFilter === 'all'
              ? 'Generate a fact-grounded cold email from a founder profile or save a draft to start tracking.'
              : 'Try switching back to All or create a new draft from Discover & Matches.'
          }
          actionLabel={statusFilter === 'all' ? 'Discover & Matches' : 'Show All Records'}
          onAction={
            statusFilter === 'all' ? onNavigateDiscover : () => setStatusFilter('all')
          }
        />
      ) : (
        <>
          {/* Desktop Table */}
          <div className="sp-card hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                    <th className="px-4 py-3">Founder &amp; Startup</th>
                    <th className="px-4 py-3">Match</th>
                    <th className="px-4 py-3">Email Subject</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 min-w-[200px]">Notes</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] text-sm">
                  {records.map((rec) => {
                    const role = getFounderRole(rec);
                    const isBusy = busyId === rec._id;

                    return (
                      <tr key={rec._id} className="hover:bg-[#F8FAFC]/60">
                        <td className="px-4 py-3.5 align-top">
                          <div className="font-semibold text-[#0F172A]">
                            {rec.founderName || 'Founder'}
                          </div>
                          {role && (
                            <div className="text-xs text-[#64748B]">{role}</div>
                          )}
                          <div className="mt-0.5 text-xs font-medium text-[#4F46E5]">
                            {rec.startupName || rec.startupSlug || 'Startup'}
                          </div>
                        </td>

                        <td className="px-4 py-3.5 align-top">
                          <span className="sp-badge-positive inline-flex rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold">
                            {rec.matchScore ?? 0}%
                          </span>
                        </td>

                        <td className="px-4 py-3.5 align-top max-w-xs">
                          <div className="truncate font-medium text-[#0F172A]" title={rec.subject}>
                            {rec.subject}
                          </div>
                          {rec.testSentTo && (
                            <div className="mt-0.5 truncate font-mono text-[11px] text-[#0F766E]">
                              test → {rec.testSentTo}
                            </div>
                          )}
                          <div className="mt-0.5 text-[11px] text-[#64748B]">
                            Updated {new Date(rec.updatedAt || rec.createdAt).toLocaleDateString()}
                          </div>
                        </td>

                        <td className="px-4 py-3.5 align-top">
                          <select
                            value={rec.status || 'draft'}
                            disabled={isBusy}
                            onChange={(e) => handleStatusChange(rec._id, e.target.value)}
                            aria-label={`Status for ${rec.subject}`}
                            className={`rounded-lg border px-2.5 py-1.5 font-mono text-xs font-medium cursor-pointer ${getStatusBadgeClass(
                              rec.status
                            )}`}
                          >
                            {STATUS_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </td>

                        <td className="px-4 py-3.5 align-top">
                          {renderNotesControl(rec)}
                        </td>

                        <td className="px-4 py-3.5 align-top text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onOpenDraft && onOpenDraft(rec)}
                              className="sp-btn-secondary px-2.5 py-1.5 text-xs"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              Open / Edit
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDelete(rec._id)}
                              aria-label={`Delete outreach ${rec.subject}`}
                              className="inline-flex items-center justify-center rounded-lg border border-[#E2E8F0] bg-white p-1.5 text-[#B45309] hover:bg-[#FFFBEB] cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {records.map((rec) => {
              const role = getFounderRole(rec);
              const isBusy = busyId === rec._id;

              return (
                <article key={rec._id} className="sp-card p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-[#0F172A]">
                        {rec.founderName || 'Founder'}
                      </h3>
                      {role && <p className="text-xs text-[#64748B]">{role}</p>}
                      <p className="text-xs font-medium text-[#4F46E5]">
                        {rec.startupName || rec.startupSlug}
                      </p>
                    </div>
                    <span className="sp-badge-positive rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold">
                      {rec.matchScore ?? 0}%
                    </span>
                  </div>

                  <div>
                    <p className="text-sm font-medium text-[#0F172A]">{rec.subject}</p>
                    {rec.testSentTo && (
                      <p className="mt-0.5 font-mono text-[11px] text-[#0F766E]">
                        test → {rec.testSentTo}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-2.5">
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-[#64748B]">
                        Status
                      </label>
                      <select
                        value={rec.status || 'draft'}
                        disabled={isBusy}
                        onChange={(e) => handleStatusChange(rec._id, e.target.value)}
                        className="sp-input py-1.5 text-xs"
                      >
                        {STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-[#64748B]">
                        Notes
                      </label>
                      {renderNotesControl(rec)}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3">
                    <button
                      type="button"
                      onClick={() => onOpenDraft && onOpenDraft(rec)}
                      className="sp-btn-secondary flex-1 text-xs"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Open / Edit
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDelete(rec._id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-medium text-[#B45309] hover:bg-[#FFFBEB] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

