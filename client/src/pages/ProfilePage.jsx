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

function normalizeFormState(profile = {}) {
  const edu = Array.isArray(profile.education)
    ? profile.education
    : profile.education
      ? [String(profile.education)]
      : [];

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
    education: edu,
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
  badgeClassName = 'bg-slate-100 text-[#0F172A] border-[#E2E8F0]',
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
        <label className="block text-sm font-medium text-[#0F172A]">{label}</label>
        {hint && <span className="text-xs text-[#64748B]">{hint}</span>}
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
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium ${badgeClassName}`}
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
  const [educationDraft, setEducationDraft] = useState('');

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
    const clean = educationDraft.trim();
    if (!clean) return;
    setForm((prev) => ({
      ...prev,
      education: mergeUniqueTags(prev.education, [clean]),
    }));
    setEducationDraft('');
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
      const payload = {
        name: form.name.trim(),
        headline: form.headline.trim(),
        education: form.education,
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
        <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">My Profile</h1>
        <p className="mt-1 text-sm text-[#475569]">
          Upload your resume or edit your builder profile to power transparent founder matching and fact-grounded outreach drafts.
        </p>
      </div>

      {/* Resume Upload & Extraction Card */}
      <section className="sp-card p-6">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">
              Resume Upload &amp; Extraction
            </h2>
            <p className="mt-0.5 text-sm text-[#475569]">
              Drop a <span className="font-mono text-xs">.pdf</span> or{' '}
              <span className="font-mono text-xs">.txt</span> resume, or paste plain text to extract and merge signals automatically.
            </p>
          </div>
          {form.resumeFilename && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 font-mono text-xs text-[#475569]">
              <FileText className="h-3.5 w-3.5 text-[#4F46E5]" />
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
              className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-5 py-7 text-center transition-colors cursor-pointer ${
                dragActive
                  ? 'border-[#4F46E5] bg-indigo-50/60'
                  : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#CBD5E1]'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.txt,application/pdf,text/plain"
                onChange={(e) => handleFilePick(e.target.files && e.target.files[0])}
                className="hidden"
              />
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#4F46E5]">
                <Upload className="h-5 w-5" />
              </div>
              {selectedFile ? (
                <div className="mt-3">
                  <p className="text-sm font-medium text-[#0F172A]">{selectedFile.name}</p>
                  <p className="mt-0.5 font-mono text-xs text-[#64748B]">
                    {(selectedFile.size / 1024).toFixed(1)} KB selected
                  </p>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedFile(null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="mt-2 text-xs font-medium text-[#B45309] hover:underline cursor-pointer"
                  >
                    Clear file
                  </button>
                </div>
              ) : (
                <div className="mt-3">
                  <p className="text-sm font-medium text-[#0F172A]">
                    Drop .pdf or .txt here, or <span className="text-[#4F46E5]">browse</span>
                  </p>
                  <p className="mt-1 text-xs text-[#64748B]">
                    Deterministic local parsing • Max 5 MB • Zero external AI APIs
                  </p>
                </div>
              )}
            </div>

            {/* Raw Text Paste */}
            <div className="flex flex-col">
              <label
                htmlFor="raw-resume-text"
                className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-[#64748B]"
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
            <p className="text-xs text-[#64748B]">
              Extracted skills, education, projects, interests, and target roles are merged into your profile below.
            </p>
            <button
              type="submit"
              disabled={extracting}
              className="sp-btn-primary"
            >
              <Sparkles className="h-4 w-4" />
              {extracting ? 'Extracting…' : 'Extract & Merge Resume'}
            </button>
          </div>
        </form>

        {/* Extracted Highlights Preview */}
        {extractedHighlights && (
          <div className="mt-5 rounded-xl border border-[#CCFBF1] bg-[#F0FDFA] p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4.5 w-4.5 text-[#0F766E]" />
                <span className="text-sm font-semibold text-[#0F172A]">
                  Extracted Highlights Merged
                </span>
              </div>
              <span className="font-mono text-xs text-[#0F766E]">
                source: {extractedHighlights.sourceType}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <span className="font-semibold text-[#0F172A]">Skills ({extractedHighlights.skills?.length || 0}):</span>{' '}
                <span className="text-[#475569]">
                  {extractedHighlights.skills?.length
                    ? extractedHighlights.skills.slice(0, 8).join(', ')
                    : 'None detected'}
                </span>
              </div>
              <div>
                <span className="font-semibold text-[#0F172A]">Education ({extractedHighlights.education?.length || 0}):</span>{' '}
                <span className="text-[#475569]">
                  {extractedHighlights.education?.length
                    ? extractedHighlights.education.join(' · ')
                    : 'None detected'}
                </span>
              </div>
              <div>
                <span className="font-semibold text-[#0F172A]">Projects ({extractedHighlights.projects?.length || 0}):</span>{' '}
                <span className="text-[#475569]">
                  {extractedHighlights.projects?.length
                    ? extractedHighlights.projects.map((p) => p.title).join(', ')
                    : 'None detected'}
                </span>
              </div>
              <div>
                <span className="font-semibold text-[#0F172A]">Interests:</span>{' '}
                <span className="text-[#475569]">
                  {extractedHighlights.interests?.length
                    ? extractedHighlights.interests.join(', ')
                    : 'None detected'}
                </span>
              </div>
              <div>
                <span className="font-semibold text-[#0F172A]">Target Roles:</span>{' '}
                <span className="text-[#475569]">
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
      <form onSubmit={handleSaveProfile} className="sp-card p-6 space-y-6">
        <div className="border-b border-[#E2E8F0] pb-4">
          <h2 className="text-base font-semibold text-[#0F172A]">
            Candidate Profile &amp; Safe Test Recipient
          </h2>
          <p className="mt-0.5 text-sm text-[#475569]">
            Refine extracted details and configure the inbox used for safe test email delivery.
          </p>
        </div>

        {/* Name & Headline */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="profile-name" className="block text-sm font-medium text-[#0F172A]">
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
            <label htmlFor="profile-headline" className="block text-sm font-medium text-[#0F172A]">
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
        <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]" />
            <div className="flex-1">
              <label
                htmlFor="test-recipient-email"
                className="block text-sm font-semibold text-[#0F172A]"
              >
                Safe Test Recipient Email
              </label>
              <p className="mt-0.5 text-xs text-[#B45309]">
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
                className="sp-input mt-2.5 max-w-md bg-white"
              />
            </div>
          </div>
        </div>

        {/* Education */}
        <div>
          <label className="block text-sm font-medium text-[#0F172A]">Education</label>
          <div className="mt-1.5 flex gap-2">
            <input
              type="text"
              value={educationDraft}
              onChange={(e) => setEducationDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addEducation();
                }
              }}
              placeholder="e.g. B.Tech in Computer Science, IIT Bombay (2025)"
              className="sp-input"
            />
            <button type="button" onClick={addEducation} className="sp-btn-secondary shrink-0">
              <Plus className="h-4 w-4" />
              Add
            </button>
          </div>
          {form.education.length > 0 && (
            <ul className="mt-2.5 space-y-2">
              {form.education.map((edu, idx) => (
                <li
                  key={`${edu}-${idx}`}
                  className="flex items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A]"
                >
                  <div className="flex items-center gap-2">
                    <GraduationCap className="h-4 w-4 shrink-0 text-[#4F46E5]" />
                    <span>{edu}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeEducation(idx)}
                    aria-label={`Remove ${edu}`}
                    className="rounded p-1 text-[#64748B] hover:bg-slate-200/70 hover:text-[#0F172A] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Skills */}
        <TagChipsField
          label="Skills"
          hint="Comma-separated quick add supported"
          tags={form.skills}
          onChange={(next) => setForm((prev) => ({ ...prev, skills: next }))}
          placeholder="TypeScript, Node.js, React, PostgreSQL..."
          badgeClassName="bg-indigo-50 text-[#4F46E5] border-indigo-200"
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
            badgeClassName="bg-slate-100 text-[#0F172A] border-[#E2E8F0]"
          />
        </div>

        {/* Projects */}
        <div>
          <div className="flex items-center justify-between gap-2">
            <div>
              <label className="block text-sm font-medium text-[#0F172A]">Projects</label>
              <p className="text-xs text-[#64748B]">
                Concrete projects boost domain alignment scoring and are cited in outreach drafts.
              </p>
            </div>
            <button type="button" onClick={addProject} className="sp-btn-secondary">
              <Plus className="h-4 w-4" />
              Add Project
            </button>
          </div>

          {form.projects.length === 0 ? (
            <div className="mt-3 rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] px-4 py-6 text-center text-sm text-[#64748B]">
              No projects added yet. Click &ldquo;Add Project&rdquo; or extract a resume above.
            </div>
          ) : (
            <div className="mt-3 space-y-4">
              {form.projects.map((proj, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#475569]">
                      <FolderGit2 className="h-4 w-4 text-[#4F46E5]" />
                      <span>Project {idx + 1}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeProject(idx)}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#B45309] hover:bg-amber-100/60 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-[#475569]">Title</label>
                      <input
                        type="text"
                        value={proj.title}
                        onChange={(e) => updateProjectField(idx, 'title', e.target.value)}
                        placeholder="e.g. AgentBridge"
                        className="sp-input mt-1 bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#475569]">
                        Tech Stack (comma-separated)
                      </label>
                      <input
                        type="text"
                        value={(proj.techStack || []).join(', ')}
                        onChange={(e) =>
                          updateProjectField(idx, 'techStack', parseTagInput(e.target.value))
                        }
                        placeholder="TypeScript, Node.js, OAuth"
                        className="sp-input mt-1 bg-white font-mono text-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#475569]">Summary</label>
                    <textarea
                      rows={2}
                      value={proj.summary}
                      onChange={(e) => updateProjectField(idx, 'summary', e.target.value)}
                      placeholder="What did you build and what technical problem did it solve?"
                      className="sp-input mt-1 bg-white"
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
            className="flex items-center gap-2.5 rounded-xl border border-[#CCFBF1] bg-[#F0FDFA] px-4 py-3 text-sm font-medium text-[#0F766E]"
          >
            <CheckCircle2 className="h-4.5 w-4.5 shrink-0" />
            <span>{saveSuccess}</span>
          </div>
        )}

        <div className="flex items-center justify-end border-t border-[#E2E8F0] pt-4">
          <button type="submit" disabled={saving} className="sp-btn-primary">
            <Save className="h-4 w-4" />
            {saving ? 'Saving Profile…' : 'Save Profile'}
          </button>
        </div>
      </form>
    </div>
  );
}

