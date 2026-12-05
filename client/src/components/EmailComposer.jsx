import React, { useCallback, useEffect, useState } from 'react';
import {
  Sparkles,
  ShieldCheck,
  BookmarkPlus,
  Send,
  CheckCircle2,
  Eye,
  Edit3,
  RefreshCw,
} from 'lucide-react';
import {
  generateEmail,
  sendTestEmail,
  createOutreach,
  updateOutreach,
} from '../api/client';
import { ErrorBanner } from './StateViews';

const TONES = [
  { id: 'builder', label: 'Builder Pitch' },
  { id: 'internship', label: 'Internship Inquiry' },
  { id: 'product_note', label: 'Product Note' },
];

function countWords(text) {
  return String(text || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

export default function EmailComposer({
  founder,
  startup,
  profile,
  initialDraft = null,
  autoGenerate = false,
  onOutreachSaved,
}) {
  const founderId = (founder && (founder.slug || founder._id)) || '';

  const [tone, setTone] = useState((initialDraft && initialDraft.tone) || 'builder');
  const [subject, setSubject] = useState((initialDraft && initialDraft.subject) || '');
  const [body, setBody] = useState((initialDraft && initialDraft.body) || '');
  const [groundedFacts, setGroundedFacts] = useState(
    (initialDraft && initialDraft.groundedFacts) || []
  );
  const [generatorMode, setGeneratorMode] = useState(
    (initialDraft && initialDraft.generatorMode) || 'deterministic'
  );
  const [outreachId, setOutreachId] = useState((initialDraft && initialDraft._id) || '');

  const [testRecipientEmail, setTestRecipientEmail] = useState(
    (profile && profile.testRecipientEmail) || ''
  );
  const [recipientTouched, setRecipientTouched] = useState(false);

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [saveNotice, setSaveNotice] = useState('');
  const [sendResult, setSendResult] = useState(null);
  const [showMobilePreview, setShowMobilePreview] = useState(false);

  useEffect(() => {
    if (!recipientTouched && profile && profile.testRecipientEmail) {
      setTestRecipientEmail(profile.testRecipientEmail);
    }
  }, [profile, recipientTouched]);

  const handleGenerate = useCallback(
    async (requestedTone = tone) => {
      if (!founderId) return;
      setGenerating(true);
      setError('');
      setSaveNotice('');
      setSendResult(null);

      try {
        const res = await generateEmail({ founderId, tone: requestedTone });
        setTone(res.tone || requestedTone);
        setSubject(res.subject || '');
        setBody(res.body || '');
        setGroundedFacts(res.groundedFacts || []);
        setGeneratorMode(res.generatorMode || 'deterministic');
      } catch (err) {
        setError(err.message || 'Failed to generate personalized email.');
      } finally {
        setGenerating(false);
      }
    },
    [founderId, tone]
  );

  useEffect(() => {
    if (initialDraft) {
      setTone(initialDraft.tone || 'builder');
      setSubject(initialDraft.subject || '');
      setBody(initialDraft.body || '');
      setGroundedFacts(initialDraft.groundedFacts || []);
      setGeneratorMode(initialDraft.generatorMode || 'deterministic');
      setOutreachId(initialDraft._id || '');
      setSendResult(null);
      setSaveNotice('');
      setError('');
      return;
    }

    setOutreachId('');
    setSendResult(null);
    setSaveNotice('');
    setError('');

    if (autoGenerate && founderId) {
      handleGenerate('builder');
    } else {
      setSubject('');
      setBody('');
      setGroundedFacts([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [founderId, initialDraft]);

  const handleToneClick = (nextTone) => {
    setTone(nextTone);
    handleGenerate(nextTone);
  };

  const handleSaveToTracker = async () => {
    if (!subject.trim() || !body.trim()) {
      setError('Generate or write a subject and email body before saving to the tracker.');
      return;
    }

    setSaving(true);
    setError('');
    setSaveNotice('');

    try {
      let res;
      if (outreachId) {
        res = await updateOutreach(outreachId, {
          subject: subject.trim(),
          body: body.trim(),
          tone,
          groundedFacts,
        });
      } else {
        res = await createOutreach({
          founderId,
          subject: subject.trim(),
          body: body.trim(),
          tone,
          generatorMode,
          groundedFacts,
          status: 'draft',
        });
      }

      if (res && res.record) {
        setOutreachId(res.record._id);
        setSaveNotice(
          outreachId ? 'Draft updated in Outreach Tracker.' : 'Saved draft to Outreach Tracker.'
        );
        if (onOutreachSaved) onOutreachSaved(res.record);
      }
    } catch (err) {
      setError(err.message || 'Could not save draft to Outreach Tracker.');
    } finally {
      setSaving(false);
    }
  };

  const handleSendSafeTest = async () => {
    if (!subject.trim() || !body.trim()) {
      setError('Generate or enter a subject and body before sending a safe test email.');
      return;
    }

    setSending(true);
    setError('');
    setSaveNotice('');
    setSendResult(null);

    try {
      const res = await sendTestEmail({
        founderId,
        subject: subject.trim(),
        body: body.trim(),
        testRecipientEmail: testRecipientEmail.trim(),
        outreachId: outreachId || undefined,
        tone,
        groundedFacts,
        generatorMode,
      });

      setSendResult(res);
      if (res.outreachRecord && res.outreachRecord._id) {
        setOutreachId(res.outreachRecord._id);
      }
      if (onOutreachSaved && res.outreachRecord) {
        onOutreachSaved(res.outreachRecord);
      }
    } catch (err) {
      setError(err.message || 'Failed to send safe test email.');
    } finally {
      setSending(false);
    }
  };

  const wordCount = countWords(body);
  const withinLimit = wordCount > 0 && wordCount < 150;

  return (
    <section className="sp-card space-y-5 p-6" aria-label="Email Composer">
      {/* Header & Tone Selector */}
      <div className="sp-border flex flex-col gap-3 border-b pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="sp-text text-base font-semibold">
            Fact-Grounded Cold Email Studio
          </h2>
          <p className="sp-text-secondary mt-0.5 text-xs">
            Drafted strictly from your profile, {startup?.name || 'startup'} details, and match signals.
          </p>
        </div>

        <button
          type="button"
          onClick={() => handleGenerate(tone)}
          disabled={generating || !founderId}
          className="sp-btn-primary self-start text-xs sm:self-center"
        >
          {generating ? (
            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Sparkles className="h-3.5 w-3.5" />
          )}
          {subject || body ? 'Regenerate Draft' : 'Generate Draft'}
        </button>
      </div>

      {/* Safety Banner */}
      <div className="sp-badge-warning flex items-start gap-2.5 rounded-xl px-3.5 py-2.5">
        <ShieldCheck className="mt-0.5 h-4.5 w-4.5 shrink-0" />
        <p className="text-xs font-medium leading-relaxed">
          Safe test mode only — real founders are never emailed during this assignment.
        </p>
      </div>

      {/* Tone Switcher */}
      <div>
        <span className="sp-text-muted block text-xs font-semibold uppercase tracking-wide">
          Tone
        </span>
        <div className="mt-2 flex flex-wrap gap-2">
          {TONES.map((item) => {
            const active = tone === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={generating}
                onClick={() => handleToneClick(item.id)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                  active ? 'sp-nav-active border-transparent' : 'sp-btn-secondary'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <ErrorBanner
          title="Email action blocked or failed"
          message={error}
          onDismiss={() => setError('')}
        />
      )}

      {/* Editor & Live Preview */}
      <div className="flex items-center justify-between lg:hidden">
        <span className="sp-text-muted text-xs font-medium">Draft Editor</span>
        <button
          type="button"
          onClick={() => setShowMobilePreview((v) => !v)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
          style={{ color: 'var(--sp-accent-solid)' }}
        >
          {showMobilePreview ? (
            <>
              <Edit3 className="h-3.5 w-3.5" />
              Edit Draft
            </>
          ) : (
            <>
              <Eye className="h-3.5 w-3.5" />
              Preview
            </>
          )}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Editable Inputs */}
        <div className={`space-y-3.5 ${showMobilePreview ? 'hidden lg:block' : 'block'}`}>
          <div>
            <label htmlFor="email-subject" className="sp-text block text-xs font-medium">
              Subject Line
            </label>
            <input
              id="email-subject"
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Click Generate Draft or enter a subject line..."
              className="sp-input mt-1"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="email-body" className="sp-text block text-xs font-medium">
                Email Body
              </label>
              <span
                className="font-mono text-[11px] font-medium"
                style={{
                  color:
                    wordCount === 0
                      ? 'var(--sp-text-muted)'
                      : withinLimit
                        ? 'var(--sp-accent-soft-text)'
                        : 'var(--sp-warning-text)',
                }}
              >
                {wordCount} words {wordCount > 0 ? '(target <150)' : ''}
              </span>
            </div>
            <textarea
              id="email-body"
              rows={9}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Click Generate Draft to compose a short, fact-grounded note..."
              className="sp-input mt-1 resize-y leading-relaxed"
            />
          </div>
        </div>

        {/* Live Formatted Preview */}
        <div
          className={`sp-surface-alt sp-border flex flex-col rounded-xl border p-4 ${
            showMobilePreview ? 'block' : 'hidden lg:flex'
          }`}
        >
          <div className="sp-border flex items-center justify-between border-b pb-2.5">
            <span className="sp-text-muted text-xs font-semibold uppercase tracking-wide">
              Live Email Preview
            </span>
            <span className="sp-text-muted font-mono text-[11px]">
              mode: {generatorMode}
            </span>
          </div>

          <div className="sp-text-muted mt-3 space-y-2 text-xs">
            <div>
              <span className="sp-text-secondary font-semibold">To:</span>{' '}
              <span className="sp-text font-mono">
                {testRecipientEmail.trim() || '(no test recipient set)'}
              </span>
            </div>
            <div>
              <span className="sp-text-secondary font-semibold">Subject:</span>{' '}
              <span className="sp-text font-medium">
                {subject.trim() || '(empty subject)'}
              </span>
            </div>
          </div>

          <div
            className="sp-border sp-text mt-3 flex-1 rounded-lg border p-3.5 text-sm leading-relaxed whitespace-pre-wrap"
            style={{ backgroundColor: 'var(--sp-surface)' }}
          >
            {body.trim() || (
              <span className="sp-text-muted text-xs">
                Your formatted cold email preview will appear here once generated or typed.
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Grounded Facts Used */}
      {groundedFacts.length > 0 && (
        <div className="space-y-2">
          <span className="sp-text-muted block text-xs font-semibold uppercase tracking-wide">
            Grounded Facts Used
          </span>
          <div className="flex flex-wrap gap-1.5">
            {groundedFacts.map((fact, idx) => (
              <span
                key={idx}
                className="sp-badge-positive inline-flex items-center rounded-md px-2.5 py-1 text-[11px] font-medium"
              >
                {fact}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Safe Test Recipient & Action Buttons */}
      <div className="sp-border space-y-4 border-t pt-4">
        <div>
          <label
            htmlFor="composer-test-recipient"
            className="sp-text block text-xs font-medium"
          >
            Test Recipient Email
          </label>
          <input
            id="composer-test-recipient"
            type="email"
            value={testRecipientEmail}
            onChange={(e) => {
              setRecipientTouched(true);
              setTestRecipientEmail(e.target.value);
            }}
            placeholder="your.test.inbox@example.com"
            className="sp-input mt-1 max-w-md"
          />
          {!profile?.testRecipientEmail && (
            <p className="sp-text-muted mt-1 text-xs">
              No default test recipient saved in My Profile yet — enter your personal test email above.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleSaveToTracker}
            disabled={saving || generating}
            className="sp-btn-secondary"
          >
            <BookmarkPlus className="h-4 w-4" />
            {saving ? 'Saving…' : outreachId ? 'Update Tracker Draft' : 'Save to Tracker'}
          </button>

          <button
            type="button"
            onClick={handleSendSafeTest}
            disabled={sending || generating}
            className="sp-btn-primary"
          >
            <Send className="h-4 w-4" />
            {sending ? 'Sending Safe Test…' : 'Send Safe Test Email'}
          </button>
        </div>

        {saveNotice && (
          <div
            role="status"
            className="sp-badge-positive flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-medium"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{saveNotice}</span>
          </div>
        )}

        {sendResult && (
          <div
            role="status"
            className="sp-badge-positive space-y-1 rounded-xl p-3.5 text-xs"
          >
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Test email processed ({sendResult.mode})</span>
            </div>
            <p className="sp-text-secondary">
              Delivered to{' '}
              <span className="sp-text font-mono font-medium">{sendResult.deliveredTo}</span> at{' '}
              <span className="font-mono">
                {sendResult.sentAt ? new Date(sendResult.sentAt).toLocaleString() : 'just now'}
              </span>
              .
            </p>
            {sendResult.note && <p>{sendResult.note}</p>}
          </div>
        )}
      </div>
    </section>
  );
}
