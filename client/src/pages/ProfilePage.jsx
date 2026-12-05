import React, { useEffect, useRef, useState } from 'react';
import {
  Upload,
  FileText,
  Sparkles,
  Plus,
  X,
  Trash2,
  CheckCircle2,
  ShieldCheck,
  Save,
  GraduationCap,
  FolderGit2,
} from 'lucide-react';
import { updateProfile, uploadResume } from '../api/client';
import { ErrorBanner, LoadingPanel } from '../components/StateViews';

function parseTagInput(raw) {
  return String(raw || '')
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function mergeUniqueTags(existing = [], additions = []) {
  const seen = new Set(existing.map((item) => item.toLowerCase()));
  const next = [...existing];
  for (const item of additions) {
    const clean = item.trim();
    if (clean && !seen.has(clean.toLowerCase())) {
      seen.add(clean.toLowerCase());
      next.push(clean);
    }
  }
  return next;
}

function emptyEducationCard() {
  return {
    institution: '',
    degree: '',
    branch: '',
    duration: '',
    cgpa: '',
  };
}

function normalizeEducationForForm(eduList) {
  if (!Array.isArray(eduList)) {
    if (typeof eduList === 'string' && eduList.trim()) {
      return [{ ...emptyEducationCard(), institution: eduList.trim() }];
    }
    return [];
  }
  return eduList
    .map((entry) => {
      if (typeof entry === 'string') {
        const trimmed = entry.trim();
        return trimmed ? { ...emptyEducationCard(), institution: trimmed } : null;
      }
      if (entry && typeof entry === 'object') {
        return {
          institution: entry.institution || entry.college || '',
          degree: entry.degree || entry.qualification || '',
          branch: entry.branch || entry.specialization || entry.field || '',
          duration: entry.duration || entry.year || '',
          cgpa: entry.cgpa || entry.gpa || entry.percentage || '',
        };
      }
      return null;
    })
    .filter(Boolean);
}

function formatEduHighlight(entry) {
  if (!entry) return '';
  if (typeof entry === 'string') return entry;
  const deg = [entry.degree, entry.branch].filter(Boolean).join(' in ');
  const main = [deg, entry.institution].filter(Boolean).join(', ');
  const meta = [entry.duration, entry.cgpa].filter(Boolean).join(' · ');
  return [main, meta ? `(${meta})` : ''].filter(Boolean).join(' ');
}

function normalizeFormState(profile = {}) {
  const projects = Array.isArray(profile.projects)
    ? profile.projects.map((p) => ({
        title: p.title || '',
        summary: p.summary || '',
        techStack: Array.isArray(p.techStack) ? p.techStack : [],
        url: p.url || '',
      }))
    : [];

  return {
    name: profile.name || '',
    headline: profile.headline || '',
    education: normalizeEducationForForm(profile.education),
    skills: Array.isArray(profile.skills) ? profile.skills : [],
    projects,
    interests: Array.isArray(profile.interests) ? profile.interests : [],
    targetRoles: Array.isArray(profile.targetRoles) ? profile.targetRoles : [],
    testRecipientEmail: profile.testRecipientEmail || '',
    resumeFilename: profile.resumeFilename || '',
  };
}

function TagChipsField({
  label,
  hint,
  tags,
  onChange,
  placeholder,
  badgeClassName = 'sp-badge-neutral',
}) {
  const [draft, setDraft] = useState('');

  const handleAdd = () => {
    const additions = parseTagInput(draft);
    if (additions.length === 0) return;
    onChange(mergeUniqueTags(tags, additions));
    setDraft('');
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAdd();
    }
  };

  const removeTag = (indexToRemove) => {
    onChange(tags.filter((_, idx) => idx !== indexToRemove));
  };

  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <label className="sp-text block text-sm font-medium">{label}</label>
        {hint && <span className="sp-text-muted text-xs">{hint}</span>}
      </div>

      <div className="mt-1.5 flex gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="sp-input"
        />
        <button type="button" onClick={handleAdd} className="sp-btn-secondary shrink-0">
          <Plus className="h-4 w-4" />
          Add
        </button>
      </div>

      {tags.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {tags.map((tag, idx) => (
            <span
              key={`${tag}-${idx}`}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium ${badgeClassName}`}
            >
              <span>{tag}</span>
              <button
                type="button"
                onClick={() => removeTag(idx)}
                aria-label={`Remove ${tag}`}
                className="rounded-xs p-0.5 opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ProfilePage({ profile, loading, onProfileUpdated }) {
  const [form, setForm] = useState(() => normalizeFormState(profile));

  // Resume extraction state
  const [selectedFile, setSelectedFile] = useState(null);
  const [rawResumeText, setRawResumeText] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [extractedHighlights, setExtractedHighlights] = useState(null);
  const [extractError, setExtractError] = useState('');

  // Save state
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState('');
  const [saveError, setSaveError] = useState('');

  const fileInputRef = useRef(null);

  useEffect(() => {
    setForm(normalizeFormState(profile));
  }, [profile]);

  if (loading) {
    return (
      <div className="space-y-6">
        <LoadingPanel lines={4} />
        <LoadingPanel lines={6} />
      </div>
    );
  }

  const handleFilePick = (file) => {
    if (!file) return;
    setSelectedFile(file);
    setExtractError('');
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragActive(false);
    const dropped = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (dropped) handleFilePick(dropped);
  };

  const handleExtractResume = async (e) => {
    e.preventDefault();
    setExtractError('');
    setSaveSuccess('');

    if (!selectedFile && !rawResumeText.trim()) {
      setExtractError('Please select a .pdf or .txt file or paste resume text first.');
      return;
    }

    setExtracting(true);
    try {
      const data = await uploadResume({
        file: selectedFile || undefined,
        rawText: selectedFile ? undefined : rawResumeText,
      });

      setExtractedHighlights(data.extracted);
      if (data.profile) {
        setForm(normalizeFormState(data.profile));
        if (onProfileUpdated) onProfileUpdated(data.profile);
      }
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      setExtractError(err.message || 'Failed to extract resume details.');
    } finally {
      setExtracting(false);
    }
  };

  const addEducation = () => {
    setForm((prev) => ({
      ...prev,
      education: [...prev.education, emptyEducationCard()],
    }));
  };

  const updateEducationField = (index, field, value) => {
    setForm((prev) => ({
      ...prev,
      education: prev.education.map((edu, idx) =>
        idx === index ? { ...edu, [field]: value } : edu
      ),
    }));
  };

  const removeEducation = (index) => {
    setForm((prev) => ({
      ...prev,
      education: prev.education.filter((_, idx) => idx !== index),
    }));
  };

  const addProject = () => {
    setForm((prev) => ({
      ...prev,
      projects: [
        ...prev.projects,
        { title: '', summary: '', techStack: [], url: '' },
      ],
    }));
  };

  const updateProjectField = (index, field, value) => {
    setForm((prev) => ({
      ...prev,
      projects: prev.projects.map((proj, idx) =>
        idx === index ? { ...proj, [field]: value } : proj
      ),
    }));
  };

  const removeProject = (index) => {
    setForm((prev) => ({
      ...prev,
      projects: prev.projects.filter((_, idx) => idx !== index),
    }));
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaveError('');
    setSaveSuccess('');

    try {
      const cleanedEducation = form.education
        .map((edu) => ({
          institution: String(edu.institution || '').trim(),
          degree: String(edu.degree || '').trim(),
          branch: String(edu.branch || '').trim(),
          duration: String(edu.duration || '').trim(),
          cgpa: String(edu.cgpa || '').trim(),
        }))
        .filter((edu) => Object.values(edu).some(Boolean));

      const payload = {
        name: form.name.trim(),
        headline: form.headline.trim(),
        education: cleanedEducation,
        skills: form.skills,
        projects: form.projects.filter((p) => p.title.trim() || p.summary.trim()),
        interests: form.interests,
        targetRoles: form.targetRoles,
        testRecipientEmail: form.testRecipientEmail.trim(),
      };

      const saved = await updateProfile(payload);
      setForm(normalizeFormState(saved));
      if (onProfileUpdated) onProfileUpdated(saved);
      setSaveSuccess('Profile saved. Candidate matching scores and email drafts will use these details.');
    } catch (err) {
      setSaveError(err.message || 'Failed to save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="sp-text text-2xl font-semibold tracking-tight">My Profile</h1>
        <p className="sp-text-secondary mt-1 text-sm">
          Upload your resume or edit your builder profile to power transparent founder matching and fact-grounded outreach drafts.
        </p>
      </div>

      {/* Resume Upload & Extraction Card */}
      <section className="sp-card p-6">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="sp-text text-base font-semibold">
              Resume Upload &amp; Extraction
            </h2>
            <p className="sp-text-secondary mt-0.5 text-sm">
              Drop a <span className="font-mono text-xs">.pdf</span> or{' '}
              <span className="font-mono text-xs">.txt</span> resume, or paste plain text to extract and merge signals automatically.
            </p>
          </div>
          {form.resumeFilename && (
            <span className="sp-badge-neutral inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-xs">
              <FileText className="h-3.5 w-3.5" style={{ color: 'var(--sp-accent-solid)' }} />
              Last file: {form.resumeFilename}
            </span>
          )}
        </div>

        <form onSubmit={handleExtractResume} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* File Dropzone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current && fileInputRef.current.click()}
              className="sp-surface-alt sp-border flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-5 py-7 text-center transition-colors"
              style={dragActive ? { borderColor: 'var(--sp-accent-solid)' } : undefined}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.txt,application/pdf,text/plain"
                onChange={(e) => handleFilePick(e.target.files && e.target.files[0])}
                className="hidden"
              />
              <div
                className="sp-border flex h-10 w-10 items-center justify-center rounded-lg border"
                style={{
                  backgroundColor: 'var(--sp-surface)',
                  color: 'var(--sp-accent-solid)',
                }}
              >
                <Upload className="h-5 w-5" />
              </div>
              {selectedFile ? (
                <div className="mt-3">
                  <p className="sp-text text-sm font-medium">{selectedFile.name}</p>
                  <p className="sp-text-muted mt-0.5 font-mono text-xs">
                    {(selectedFile.size / 1024).toFixed(1)} KB selected
                  </p>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedFile(null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="mt-2 cursor-pointer text-xs font-medium hover:underline"
                    style={{ color: 'var(--sp-warning-text)' }}
                  >
                    Clear file
                  </button>
                </div>
              ) : (
                <div className="mt-3">
                  <p className="sp-text text-sm font-medium">
                    Drop .pdf or .txt here, or{' '}
                    <span style={{ color: 'var(--sp-accent-solid)' }}>browse</span>
                  </p>
                  <p className="sp-text-muted mt-1 text-xs">
                    Deterministic local parsing · Max 5 MB · Zero external AI APIs
                  </p>
                </div>
              )}
            </div>

            {/* Raw Text Paste */}
            <div className="flex flex-col">
              <label
                htmlFor="raw-resume-text"
                className="sp-text-muted mb-1.5 block text-xs font-medium uppercase tracking-wide"
              >
                Or Paste Resume Text
              </label>
              <textarea
                id="raw-resume-text"
                rows={6}
                value={rawResumeText}
                onChange={(e) => setRawResumeText(e.target.value)}
                placeholder="Paste your resume text (Name, Headline, Education, Skills, Projects, Interests)..."
                className="sp-input flex-1 resize-y font-sans text-sm"
              />
            </div>
          </div>

          {extractError && (
            <ErrorBanner
              title="Resume extraction error"
              message={extractError}
              onDismiss={() => setExtractError('')}
            />
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="sp-text-muted text-xs">
              Extracted skills, structured education, projects, interests, and target roles are merged into your profile below.
            </p>
            <button type="submit" disabled={extracting} className="sp-btn-primary">
              <Sparkles className="h-4 w-4" />
              {extracting ? 'Extracting…' : 'Extract & Merge Resume'}
            </button>
          </div>
        </form>

        {/* Extracted Highlights Preview */}
        {extractedHighlights && (
          <div className="sp-badge-positive mt-5 rounded-xl p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4.5 w-4.5" />
                <span className="sp-text text-sm font-semibold">
                  Extracted Highlights Merged
                </span>
              </div>
              <span className="font-mono text-xs">
                source: {extractedHighlights.sourceType}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <span className="sp-text font-semibold">
                  Skills ({extractedHighlights.skills?.length || 0}):
                </span>{' '}
                <span className="sp-text-secondary">
                  {extractedHighlights.skills?.length
                    ? extractedHighlights.skills.slice(0, 8).join(', ')
                    : 'None detected'}
                </span>
              </div>
              <div>
                <span className="sp-text font-semibold">
                  Education ({extractedHighlights.education?.length || 0}):
                </span>{' '}
                <span className="sp-text-secondary">
                  {extractedHighlights.education?.length
                    ? extractedHighlights.education.map(formatEduHighlight).join(' · ')
                    : 'None detected'}
                </span>
              </div>
              <div>
                <span className="sp-text font-semibold">
                  Projects ({extractedHighlights.projects?.length || 0}):
                </span>{' '}
                <span className="sp-text-secondary">
                  {extractedHighlights.projects?.length
                    ? extractedHighlights.projects.map((p) => p.title).join(', ')
                    : 'None detected'}
                </span>
              </div>
              <div>
                <span className="sp-text font-semibold">Interests:</span>{' '}
                <span className="sp-text-secondary">
                  {extractedHighlights.interests?.length
                    ? extractedHighlights.interests.join(', ')
                    : 'None detected'}
                </span>
              </div>
              <div>
                <span className="sp-text font-semibold">Target Roles:</span>{' '}
                <span className="sp-text-secondary">
                  {extractedHighlights.targetRoles?.length
                    ? extractedHighlights.targetRoles.join(', ')
                    : 'None detected'}
                </span>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Profile & Safe Test Recipient Form */}
      <form onSubmit={handleSaveProfile} className="sp-card space-y-6 p-6">
        <div className="sp-border border-b pb-4">
          <h2 className="sp-text text-base font-semibold">
            Candidate Profile &amp; Safe Test Recipient
          </h2>
          <p className="sp-text-secondary mt-0.5 text-sm">
            Refine extracted details and configure the inbox used for safe test email delivery.
          </p>
        </div>

        {/* Name & Headline */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="profile-name" className="sp-text block text-sm font-medium">
              Full Name
            </label>
            <input
              id="profile-name"
              type="text"
              value={form.name}
              onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
              placeholder="e.g. Aarav Mehta"
              className="sp-input mt-1.5"
            />
          </div>

          <div>
            <label htmlFor="profile-headline" className="sp-text block text-sm font-medium">
              Headline
            </label>
            <input
              id="profile-headline"
              type="text"
              value={form.headline}
              onChange={(e) => setForm((prev) => ({ ...prev, headline: e.target.value }))}
              placeholder="e.g. Full-Stack & AI DevTools Engineer"
              className="sp-input mt-1.5"
            />
          </div>
        </div>

        {/* Safe Test Recipient Email */}
        <div className="sp-badge-warning rounded-xl p-4">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" />
            <div className="flex-1">
              <label
                htmlFor="test-recipient-email"
                className="sp-text block text-sm font-semibold"
              >
                Safe Test Recipient Email
              </label>
              <p className="mt-0.5 text-xs">
                Test emails only go to this address (or a dry-run simulation if SMTP is unconfigured). Real founder and startup domains are strictly blocked.
              </p>
              <input
                id="test-recipient-email"
                type="email"
                value={form.testRecipientEmail}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, testRecipientEmail: e.target.value }))
                }
                placeholder="you@example.com"
                className="sp-input mt-2.5 max-w-md"
              />
            </div>
          </div>
        </div>

        {/* Structured Education Cards */}
        <div>
          <div className="flex items-center justify-between gap-2">
            <div>
              <label className="sp-text block text-sm font-medium">Education</label>
              <p className="sp-text-muted text-xs">
                Structured academic entries auto-filled from your resume or added manually.
              </p>
            </div>
            <button type="button" onClick={addEducation} className="sp-btn-secondary">
              <Plus className="h-4 w-4" />
              Add Education
            </button>
          </div>

          {form.education.length === 0 ? (
            <div className="sp-surface-alt sp-border sp-text-muted mt-3 rounded-xl border border-dashed px-4 py-6 text-center text-sm">
              No education entries added yet. Click &ldquo;Add Education&rdquo; or extract a resume above.
            </div>
          ) : (
            <div className="mt-3 space-y-4">
              {form.education.map((edu, idx) => (
                <div
                  key={idx}
                  className="sp-surface-alt sp-border space-y-3 rounded-xl border p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="sp-text-secondary flex items-center gap-2 text-xs font-semibold uppercase tracking-wide">
                      <GraduationCap
                        className="h-4 w-4"
                        style={{ color: 'var(--sp-accent-solid)' }}
                      />
                      <span>Education {idx + 1}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeEducation(idx)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs font-medium hover:opacity-80"
                      style={{ color: 'var(--sp-warning-text)' }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className="sp-text-secondary block text-xs font-medium">
                        Institution / College
                      </label>
                      <input
                        type="text"
                        value={edu.institution}
                        onChange={(e) =>
                          updateEducationField(idx, 'institution', e.target.value)
                        }
                        placeholder="e.g. IIT Bombay / NIT Surathkal"
                        className="sp-input mt-1"
                      />
                    </div>

                    <div>
                      <label className="sp-text-secondary block text-xs font-medium">
                        Degree / Qualification
                      </label>
                      <input
                        type="text"
                        value={edu.degree}
                        onChange={(e) =>
                          updateEducationField(idx, 'degree', e.target.value)
                        }
                        placeholder="e.g. B.Tech"
                        className="sp-input mt-1"
                      />
                    </div>

                    <div>
                      <label className="sp-text-secondary block text-xs font-medium">
                        Branch / Specialization
                      </label>
                      <input
                        type="text"
                        value={edu.branch}
                        onChange={(e) =>
                          updateEducationField(idx, 'branch', e.target.value)
                        }
                        placeholder="e.g. Computer Science & Engineering"
                        className="sp-input mt-1"
                      />
                    </div>

                    <div>
                      <label className="sp-text-secondary block text-xs font-medium">
                        Duration
                      </label>
                      <input
                        type="text"
                        value={edu.duration}
                        onChange={(e) =>
                          updateEducationField(idx, 'duration', e.target.value)
                        }
                        placeholder="e.g. 2024 – 2028"
                        className="sp-input mt-1 font-mono text-xs"
                      />
                    </div>

                    <div>
                      <label className="sp-text-secondary block text-xs font-medium">
                        CGPA / Percentage
                      </label>
                      <input
                        type="text"
                        value={edu.cgpa}
                        onChange={(e) =>
                          updateEducationField(idx, 'cgpa', e.target.value)
                        }
                        placeholder="e.g. 8.9 CGPA or 91%"
                        className="sp-input mt-1 font-mono text-xs"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Skills */}
        <TagChipsField
          label="Skills"
          hint="Comma-separated quick add supported"
          tags={form.skills}
          onChange={(next) => setForm((prev) => ({ ...prev, skills: next }))}
          placeholder="TypeScript, Node.js, React, PostgreSQL..."
          badgeClassName="sp-badge-positive"
        />

        {/* Interests & Target Roles */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <TagChipsField
            label="Interests"
            hint="Domains or sectors"
            tags={form.interests}
            onChange={(next) => setForm((prev) => ({ ...prev, interests: next }))}
            placeholder="AI/DevTools, Fintech/Infra, Open Source..."
            badgeClassName="sp-badge-positive"
          />

          <TagChipsField
            label="Target Roles"
            hint="Roles you're exploring"
            tags={form.targetRoles}
            onChange={(next) => setForm((prev) => ({ ...prev, targetRoles: next }))}
            placeholder="Backend Engineer, Founding Engineer..."
            badgeClassName="sp-badge-neutral"
          />
        </div>

        {/* Projects */}
        <div>
          <div className="flex items-center justify-between gap-2">
            <div>
              <label className="sp-text block text-sm font-medium">Projects</label>
              <p className="sp-text-muted text-xs">
                Concrete projects boost domain alignment scoring and are cited in outreach drafts.
              </p>
            </div>
            <button type="button" onClick={addProject} className="sp-btn-secondary">
              <Plus className="h-4 w-4" />
              Add Project
            </button>
          </div>

          {form.projects.length === 0 ? (
            <div className="sp-surface-alt sp-border sp-text-muted mt-3 rounded-xl border border-dashed px-4 py-6 text-center text-sm">
              No projects added yet. Click &ldquo;Add Project&rdquo; or extract a resume above.
            </div>
          ) : (
            <div className="mt-3 space-y-4">
              {form.projects.map((proj, idx) => (
                <div
                  key={idx}
                  className="sp-surface-alt sp-border space-y-3 rounded-xl border p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="sp-text-secondary flex items-center gap-2 text-xs font-semibold uppercase tracking-wide">
                      <FolderGit2
                        className="h-4 w-4"
                        style={{ color: 'var(--sp-accent-solid)' }}
                      />
                      <span>Project {idx + 1}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeProject(idx)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs font-medium hover:opacity-80"
                      style={{ color: 'var(--sp-warning-text)' }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="sp-text-secondary block text-xs font-medium">
                        Title
                      </label>
                      <input
                        type="text"
                        value={proj.title}
                        onChange={(e) => updateProjectField(idx, 'title', e.target.value)}
                        placeholder="e.g. AgentBridge"
                        className="sp-input mt-1"
                      />
                    </div>
                    <div>
                      <label className="sp-text-secondary block text-xs font-medium">
                        Tech Stack (comma-separated)
                      </label>
                      <input
                        type="text"
                        value={(proj.techStack || []).join(', ')}
                        onChange={(e) =>
                          updateProjectField(idx, 'techStack', parseTagInput(e.target.value))
                        }
                        placeholder="TypeScript, Node.js, OAuth"
                        className="sp-input mt-1 font-mono text-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="sp-text-secondary block text-xs font-medium">
                      Summary
                    </label>
                    <textarea
                      rows={2}
                      value={proj.summary}
                      onChange={(e) => updateProjectField(idx, 'summary', e.target.value)}
                      placeholder="What did you build and what technical problem did it solve?"
                      className="sp-input mt-1"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Save Status & Action */}
        {saveError && (
          <ErrorBanner
            title="Could not save profile"
            message={saveError}
            onDismiss={() => setSaveError('')}
          />
        )}

        {saveSuccess && (
          <div
            role="status"
            className="sp-badge-positive flex items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-medium"
          >
            <CheckCircle2 className="h-4.5 w-4.5 shrink-0" />
            <span>{saveSuccess}</span>
          </div>
        )}

        <div className="sp-border flex items-center justify-end border-t pt-4">
          <button type="submit" disabled={saving} className="sp-btn-primary">
            <Save className="h-4 w-4" />
            {saving ? 'Saving Profile…' : 'Save Profile'}
          </button>
        </div>
      </form>
    </div>
  );
}
