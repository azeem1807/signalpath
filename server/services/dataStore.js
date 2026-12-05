const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const mongoose = require('mongoose');

const { getDbStatus, readLocalStore, writeLocalStore } = require('../config/db');
const UserProfile = require('../models/UserProfile');
const Startup = require('../models/Startup');
const Founder = require('../models/Founder');
const OutreachRecord = require('../models/OutreachRecord');

const SEED_FILE_PATH = path.join(__dirname, '..', 'data', 'startupsSeed.json');

/**
 * Returns a clean default profile object when no user profile has been saved yet.
 * @returns {object}
 */
function getDefaultProfile() {
  return {
    name: '',
    email: '',
    testRecipientEmail: process.env.TEST_EMAIL_TO || '',
    headline: '',
    bio: '',
    education: [],
    skills: [],
    projects: [],
    interests: [],
    targetRoles: [],
    preferredCategories: [],
    preferredLocations: [],
    preferredStages: [],
    experienceYears: 0,
    resumeText: '',
    resumeFilename: '',
  };
}

/**
 * Normalizes an array or comma-separated string into a deduplicated list of trimmed strings.
 * @param {string|string[]|undefined|null} value
 * @returns {string[]}
 */
function normalizeStringArray(value) {
  if (!value) return [];
  const rawList = Array.isArray(value)
    ? value
    : String(value)
        .split(/[\n,;]+/)
        .map((s) => s.trim());

  const seen = new Set();
  const result = [];
  for (const item of rawList) {
    const clean = typeof item === 'string' ? item.trim() : String(item || '').trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(clean);
    }
  }
  return result;
}

/**
 * Parses a plain education line into a structured Education object.
 * @param {string} rawLine
 * @returns {{ institution: string, degree: string, branch: string, duration: string, cgpa: string }}
 */
function parseEducationLine(rawLine) {
  let text = String(rawLine || '').replace(/^[-•*]\s*/, '').trim();
  if (!text) return null;

  let cgpa = '';
  const cgpaMatch = text.match(/\b((?:cgpa|gpa|grade|score)\s*:?\s*[\d.]+\s*(?:\/\s*[\d.]+)?|[\d.]+\s*\/\s*10\b|[\d.]+%)\b/i);
  if (cgpaMatch) {
    cgpa = cgpaMatch[0].trim();
    text = text.replace(cgpaMatch[0], '').trim();
  }

  let duration = '';
  const durationMatch = text.match(/\b(19|20)\d{2}\s*(?:[-–—to]+\s*(?:(19|20)\d{2}|present|current|ongoing))?\b/i);
  if (durationMatch) {
    duration = durationMatch[0].trim();
    text = text.replace(new RegExp(`\\(?${duration.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\)?`), '').trim();
  }

  const degreeRx = /\b(B\.?\s?Tech|M\.?\s?Tech|B\.?\s?E\.?|M\.?\s?E\.?|B\.?\s?Sc|M\.?\s?Sc|BCA|MCA|MBA|Ph\.?\s?D|Bachelor(?:\s+of\s+[A-Za-z]+)?|Master(?:\s+of\s+[A-Za-z]+)?|12th|HSC|SSC|Diploma)\b/i;
  let degree = '';
  const degMatch = text.match(degreeRx);
  if (degMatch) {
    degree = degMatch[0].trim();
  }

  let branch = '';
  const branchMatch = text.match(/\b(?:in|of)\s+([A-Za-z&/\s]{2,45}?)(?=,|\||-|–|@|\bat\b|$)/i)
    || text.match(/\b(Computer Science(?:\s*(?:and|&)\s*Engineering)?|CSE|Information Technology|IT|Electronics(?:\s*(?:and|&)\s*Communication)?|ECE|AI\s*(?:and|&)\s*ML|Data Science|Mechanical|Civil)\b/i);
  if (branchMatch) {
    branch = (branchMatch[1] || branchMatch[0]).trim();
  }

  let institution = '';
  const parts = text.split(/[|,–—]/).map((p) => p.replace(/^[\s,(-]+|[\s,)-]+$/g, '').trim()).filter(Boolean);
  const instCandidate = parts.find((p) =>
    /\b(IIT|NIT|IIIT|BITS|University|Institute|College|School|Academy)\b/i.test(p)
  ) || parts.find((p) => p !== degree && p !== branch);
  if (instCandidate) {
    institution = instCandidate
      .replace(degreeRx, '')
      .replace(branch ? new RegExp(`\\b(?:in|of)?\\s*${branch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i') : /$^/, '')
      .replace(/^[\s,\-|–—]+|[\s,\-|–—]+$/g, '')
      .trim() || instCandidate;
  }

  if (!institution && !degree && !branch && !duration && !cgpa) {
    return { institution: String(rawLine).trim(), degree: '', branch: '', duration: '', cgpa: '' };
  }

  return { institution, degree, branch, duration, cgpa };
}

/**
 * Formats an education entry (structured object or string) as a single readable line.
 * @param {object|string} entry
 * @returns {string}
 */
function formatEducationEntry(entry) {
  if (!entry) return '';
  if (typeof entry === 'string') return entry.trim();
  if (typeof entry === 'object') {
    const degreePart = [entry.degree, entry.branch].filter(Boolean).join(' in ');
    const base = [degreePart, entry.institution].filter(Boolean).join(', ');
    const meta = [entry.duration, entry.cgpa].filter(Boolean).join(' · ');
    return [base, meta ? `(${meta})` : ''].filter(Boolean).join(' ').trim();
  }
  return '';
}

/**
 * Normalizes education entries into structured objects:
 * { institution, degree, branch, duration, cgpa }.
 * @param {string|Array|undefined|null} value
 * @returns {Array<object>}
 */
function normalizeEducation(value) {
  if (!value) return [];
  const rawEntries = Array.isArray(value)
    ? value
    : typeof value === 'string'
      ? value.split(/\n+/).map((s) => s.trim()).filter(Boolean)
      : [value];

  const normalized = [];
  const seen = new Set();

  for (const entry of rawEntries) {
    let obj = null;
    if (typeof entry === 'string') {
      obj = parseEducationLine(entry);
    } else if (entry && typeof entry === 'object') {
      obj = {
        institution: String(entry.institution || entry.college || entry.school || '').trim(),
        degree: String(entry.degree || entry.qualification || '').trim(),
        branch: String(entry.branch || entry.specialization || entry.field || '').trim(),
        duration: String(entry.duration || entry.year || entry.period || '').trim(),
        cgpa: String(entry.cgpa || entry.gpa || entry.percentage || '').trim(),
      };
    }

    if (!obj) continue;
    const hasContent = Object.values(obj).some(Boolean);
    if (!hasContent) continue;

    const dedupeKey = `${obj.institution}|${obj.degree}|${obj.branch}|${obj.duration}`.toLowerCase();
    if (!seen.has(dedupeKey)) {
      seen.add(dedupeKey);
      normalized.push(obj);
    }
  }

  return normalized;
}

/**
 * Normalizes project inputs (strings or objects) into ProjectSchema-compatible objects.
 * @param {Array|string|undefined|null} value
 * @returns {Array<object>}
 */
function normalizeProjects(value) {
  if (!value) return [];
  const items = Array.isArray(value) ? value : [value];

  return items
    .map((item) => {
      if (typeof item === 'string') {
        const clean = item.trim();
        if (!clean) return null;
        return { title: clean, summary: '', techStack: [], url: '' };
      }
      if (item && typeof item === 'object') {
        const title = String(item.title || item.name || '').trim();
        const summary = String(item.summary || item.description || '').trim();
        if (!title && !summary) return null;
        return {
          title: title || summary.slice(0, 60),
          summary,
          techStack: normalizeStringArray(item.techStack || item.technologies || item.skills),
          url: String(item.url || item.link || '').trim(),
        };
      }
      return null;
    })
    .filter(Boolean);
}

/**
 * Sanitizes incoming profile updates so only known, cleanly typed fields are persisted.
 * @param {object} payload
 * @returns {object}
 */
function sanitizeProfileInput(payload = {}) {
  const sanitized = {};

  if (payload.name !== undefined) sanitized.name = String(payload.name || '').trim();
  if (payload.email !== undefined) sanitized.email = String(payload.email || '').trim().toLowerCase();
  if (payload.testRecipientEmail !== undefined) {
    sanitized.testRecipientEmail = String(payload.testRecipientEmail || '').trim().toLowerCase();
  }
  if (payload.headline !== undefined) sanitized.headline = String(payload.headline || '').trim();
  if (payload.bio !== undefined) sanitized.bio = String(payload.bio || '').trim();
  if (payload.education !== undefined) sanitized.education = normalizeEducation(payload.education);
  if (payload.skills !== undefined) sanitized.skills = normalizeStringArray(payload.skills);
  if (payload.interests !== undefined) sanitized.interests = normalizeStringArray(payload.interests);
  if (payload.targetRoles !== undefined) sanitized.targetRoles = normalizeStringArray(payload.targetRoles);
  if (payload.preferredCategories !== undefined) {
    sanitized.preferredCategories = normalizeStringArray(payload.preferredCategories);
  }
  if (payload.preferredLocations !== undefined) {
    sanitized.preferredLocations = normalizeStringArray(payload.preferredLocations);
  }
  if (payload.preferredStages !== undefined) {
    sanitized.preferredStages = normalizeStringArray(payload.preferredStages);
  }
  if (payload.experienceYears !== undefined) {
    const num = Number(payload.experienceYears);
    sanitized.experienceYears = Number.isFinite(num) && num >= 0 ? num : 0;
  }
  if (payload.projects !== undefined) sanitized.projects = normalizeProjects(payload.projects);
  if (payload.resumeText !== undefined) sanitized.resumeText = String(payload.resumeText || '');
  if (payload.resumeFilename !== undefined) sanitized.resumeFilename = String(payload.resumeFilename || '').trim();

  return sanitized;
}

/**
 * Retrieves the active user profile (or default object if none has been saved).
 * @returns {Promise<{ profile: object, isDefault: boolean, storageMode: string }>}
 */
async function getActiveProfile() {
  const status = getDbStatus();

  if (status.mode === 'mongodb') {
    const doc = await UserProfile.findOne().sort({ updatedAt: -1 }).lean();
    if (!doc) {
      return {
        profile: getDefaultProfile(),
        isDefault: true,
        storageMode: status.mode,
      };
    }
    return {
      profile: { ...getDefaultProfile(), ...doc },
      isDefault: false,
      storageMode: status.mode,
    };
  }

  const store = readLocalStore();
  const profiles = store.userProfiles || [];
  if (profiles.length === 0) {
    return {
      profile: getDefaultProfile(),
      isDefault: true,
      storageMode: status.mode,
    };
  }

  const latest = profiles[profiles.length - 1];
  return {
    profile: { ...getDefaultProfile(), ...latest },
    isDefault: false,
    storageMode: status.mode,
  };
}

/**
 * Saves or updates the active user profile in MongoDB or local JSON storage.
 * @param {object} fields
 * @returns {Promise<{ profile: object, storageMode: string }>}
 */
async function saveActiveProfile(fields) {
  const status = getDbStatus();
  const updates = sanitizeProfileInput(fields);

  if (status.mode === 'mongodb') {
    const existing = await UserProfile.findOne().sort({ updatedAt: -1 });
    if (existing) {
      Object.assign(existing, updates);
      await existing.save();
      return {
        profile: { ...getDefaultProfile(), ...existing.toObject() },
        storageMode: status.mode,
      };
    }

    const created = await UserProfile.create({
      ...getDefaultProfile(),
      ...updates,
    });
    return {
      profile: { ...getDefaultProfile(), ...created.toObject() },
      storageMode: status.mode,
    };
  }

  const store = readLocalStore();
  const profiles = Array.isArray(store.userProfiles) ? [...store.userProfiles] : [];
  const now = new Date().toISOString();

  if (profiles.length > 0) {
    const idx = profiles.length - 1;
    const updated = {
      ...getDefaultProfile(),
      ...profiles[idx],
      ...updates,
      updatedAt: now,
    };
    profiles[idx] = updated;
    writeLocalStore({ ...store, userProfiles: profiles });
    return { profile: updated, storageMode: status.mode };
  }

  const created = {
    _id: crypto.randomBytes(12).toString('hex'),
    ...getDefaultProfile(),
    ...updates,
    createdAt: now,
    updatedAt: now,
  };
  profiles.push(created);
  writeLocalStore({ ...store, userProfiles: profiles });
  return { profile: created, storageMode: status.mode };
}

/**
 * Loads all startups and founders from the active database, falling back to
 * startupsSeed.json if the database has not been seeded yet.
 * @returns {Promise<{ source: string, startups: Array, founders: Array }>}
 */
async function getAllStartupsAndFounders() {
  const status = getDbStatus();

  if (status.mode === 'mongodb') {
    const [startups, founders] = await Promise.all([
      Startup.find().lean(),
      Founder.find().lean(),
    ]);
    if (startups.length > 0 || founders.length > 0) {
      return { source: 'mongodb', startups, founders };
    }
  } else {
    const store = readLocalStore();
    if ((store.startups && store.startups.length > 0) || (store.founders && store.founders.length > 0)) {
      return {
        source: 'json_store',
        startups: store.startups || [],
        founders: store.founders || [],
      };
    }
  }

  const raw = fs.readFileSync(SEED_FILE_PATH, 'utf8');
  const parsed = JSON.parse(raw);
  return {
    source: 'seed_file',
    startups: parsed.startups || [],
    founders: parsed.founders || [],
  };
}

/**
 * Looks up a founder by _id, slug, key, or founderKey, along with their startup.
 * @param {string} identifier
 * @returns {Promise<{ founder: object|null, startup: object|null, source: string }>}
 */
async function findFounderByIdOrKey(identifier) {
  const rawId = String(identifier || '').trim();
  if (!rawId) return { founder: null, startup: null, source: getDbStatus().mode };

  const normalizedKey = rawId.toLowerCase();
  const status = getDbStatus();

  if (status.mode === 'mongodb') {
    const orConditions = [
      { slug: normalizedKey },
      { key: normalizedKey },
      { founderKey: normalizedKey },
    ];
    if (mongoose.Types.ObjectId.isValid(rawId)) {
      orConditions.unshift({ _id: rawId });
    }

    const founder = await Founder.findOne({ $or: orConditions }).lean();
    if (founder) {
      let startup = null;
      if (founder.startupId) {
        startup = await Startup.findById(founder.startupId).lean();
      }
      if (!startup && founder.startupSlug) {
        startup = await Startup.findOne({ slug: founder.startupSlug }).lean();
      }
      return { founder, startup, source: 'mongodb' };
    }
  }

  const dataset = await getAllStartupsAndFounders();
  const founder = dataset.founders.find((f) => {
    const idMatch = f._id && String(f._id) === rawId;
    const slugMatch = f.slug && String(f.slug).toLowerCase() === normalizedKey;
    const keyMatch = f.key && String(f.key).toLowerCase() === normalizedKey;
    const founderKeyMatch = f.founderKey && String(f.founderKey).toLowerCase() === normalizedKey;
    return idMatch || slugMatch || keyMatch || founderKeyMatch;
  });

  if (!founder) {
    return { founder: null, startup: null, source: dataset.source };
  }

  const startup =
    dataset.startups.find(
      (s) =>
        (founder.startupId && s._id && String(s._id) === String(founder.startupId)) ||
        (founder.startupSlug && s.slug && s.slug.toLowerCase() === founder.startupSlug.toLowerCase())
    ) || null;

  return { founder, startup, source: dataset.source };
}

const OUTREACH_STATUSES = ['draft', 'test_sent', 'sent', 'replied', 'follow_up', 'archived', 'failed'];

function toValidObjectId(val) {
  if (!val) return null;
  const str = String(val);
  return mongoose.Types.ObjectId.isValid(str) ? str : null;
}

function computeOutreachStatusCounts(records = []) {
  const counts = { total: records.length };
  for (const st of OUTREACH_STATUSES) {
    counts[st] = 0;
  }
  for (const rec of records) {
    const st = rec.status || 'draft';
    counts[st] = (counts[st] || 0) + 1;
  }
  return counts;
}

function sanitizeOutreachPayload(payload = {}, isUpdate = false) {
  const out = {};

  if (!isUpdate || payload.userProfileId !== undefined) {
    const uid = toValidObjectId(payload.userProfileId);
    if (uid) out.userProfileId = uid;
  }
  if (!isUpdate || payload.startupId !== undefined) {
    const sid = toValidObjectId(payload.startupId);
    if (sid) out.startupId = sid;
  }
  if (!isUpdate || payload.founderId !== undefined) {
    const fid = toValidObjectId(payload.founderId);
    if (fid) out.founderId = fid;
  }

  const stringFields = [
    'startupSlug',
    'founderSlug',
    'startupName',
    'founderName',
    'founderRole',
    'recipientEmail',
    'testSentTo',
    'testRedirectEmail',
    'tone',
    'generatorMode',
    'subject',
    'body',
    'notes',
  ];

  for (const key of stringFields) {
    if (payload[key] !== undefined) {
      let val = String(payload[key] || '').trim();
      if (['startupSlug', 'founderSlug', 'recipientEmail', 'testSentTo', 'testRedirectEmail'].includes(key)) {
        val = val.toLowerCase();
      }
      out[key] = val;
    }
  }

  if (payload.matchScore !== undefined) {
    const num = Number(payload.matchScore);
    if (Number.isFinite(num)) {
      out.matchScore = Math.max(0, Math.min(100, Math.round(num)));
    }
  }
  if (payload.matchReasons !== undefined) {
    out.matchReasons = normalizeStringArray(payload.matchReasons);
  }
  if (payload.groundedFacts !== undefined) {
    out.groundedFacts = normalizeStringArray(payload.groundedFacts);
  }
  if (payload.citedFacts !== undefined && Array.isArray(payload.citedFacts)) {
    out.citedFacts = payload.citedFacts
      .filter((item) => item && item.claim && item.sourceUrl)
      .map((item) => ({
        claim: String(item.claim).trim(),
        sourceUrl: String(item.sourceUrl).trim(),
      }));
  }
  if (payload.status !== undefined) {
    let st = String(payload.status).trim().toLowerCase();
    if (st === 'drafted') st = 'draft';
    if (OUTREACH_STATUSES.includes(st)) {
      out.status = st;
    } else {
      const err = new Error(`Invalid status "${payload.status}". Allowed: ${OUTREACH_STATUSES.join(', ')}.`);
      err.statusCode = 400;
      throw err;
    }
  }
  if (payload.sentAt !== undefined) {
    out.sentAt = payload.sentAt ? new Date(payload.sentAt).toISOString() : null;
  }

  return out;
}

/**
 * Lists outreach records (optionally filtered by status), sorted descending by updatedAt,
 * along with aggregate status counts.
 * @param {{ status?: string }} filter
 * @returns {Promise<{ records: Array, counts: object, storageMode: string }>}
 */
async function listOutreach({ status } = {}) {
  const dbStatus = getDbStatus();
  let normalizedStatus = status ? String(status).trim().toLowerCase() : '';
  if (normalizedStatus === 'all') normalizedStatus = '';
  if (normalizedStatus === 'drafted') normalizedStatus = 'draft';

  if (dbStatus.mode === 'mongodb') {
    const allRecords = await OutreachRecord.find().sort({ updatedAt: -1 }).lean();
    const counts = computeOutreachStatusCounts(allRecords);
    const records = normalizedStatus
      ? allRecords.filter((r) => String(r.status || '').toLowerCase() === normalizedStatus)
      : allRecords;
    return { records, counts, storageMode: dbStatus.mode };
  }

  const store = readLocalStore();
  const allRecords = [...(store.outreachRecords || [])].sort(
    (a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0)
  );
  const counts = computeOutreachStatusCounts(allRecords);
  const records = normalizedStatus
    ? allRecords.filter((r) => String(r.status || '').toLowerCase() === normalizedStatus)
    : allRecords;

  return { records, counts, storageMode: dbStatus.mode };
}

/**
 * Creates a new outreach record in MongoDB or localDb.json.
 * @param {object} payload
 * @returns {Promise<{ record: object, storageMode: string }>}
 */
async function createOutreach(payload = {}) {
  const dbStatus = getDbStatus();
  const data = sanitizeOutreachPayload(payload, false);

  if (!data.subject || !data.body) {
    const err = new Error('Both subject and body are required to save an outreach record.');
    err.statusCode = 400;
    throw err;
  }

  if (dbStatus.mode === 'mongodb') {
    const created = await OutreachRecord.create({
      status: 'draft',
      ...data,
    });
    return { record: created.toObject(), storageMode: dbStatus.mode };
  }

  const store = readLocalStore();
  const now = new Date().toISOString();
  const record = {
    _id: crypto.randomBytes(12).toString('hex'),
    userProfileId: null,
    startupId: null,
    founderId: null,
    startupSlug: '',
    founderSlug: '',
    startupName: '',
    founderName: '',
    founderRole: '',
    recipientEmail: '',
    testSentTo: '',
    testRedirectEmail: '',
    tone: 'builder',
    generatorMode: 'deterministic',
    matchScore: 0,
    matchReasons: [],
    groundedFacts: [],
    citedFacts: [],
    status: 'draft',
    sentAt: null,
    notes: '',
    ...data,
    createdAt: now,
    updatedAt: now,
  };

  const outreachRecords = [record, ...(store.outreachRecords || [])];
  writeLocalStore({ ...store, outreachRecords });
  return { record, storageMode: dbStatus.mode };
}

/**
 * Updates an existing outreach record by _id.
 * @param {string} id
 * @param {object} updates
 * @returns {Promise<{ record: object|null, storageMode: string }>}
 */
async function updateOutreach(id, updates = {}) {
  const dbStatus = getDbStatus();
  const cleanUpdates = sanitizeOutreachPayload(updates, true);
  const rawId = String(id || '').trim();

  if (!rawId) {
    return { record: null, storageMode: dbStatus.mode };
  }

  if (dbStatus.mode === 'mongodb') {
    if (!mongoose.Types.ObjectId.isValid(rawId)) {
      return { record: null, storageMode: dbStatus.mode };
    }
    const updated = await OutreachRecord.findByIdAndUpdate(
      rawId,
      { $set: cleanUpdates },
      { new: true, runValidators: true }
    ).lean();
    return { record: updated, storageMode: dbStatus.mode };
  }

  const store = readLocalStore();
  const records = [...(store.outreachRecords || [])];
  const idx = records.findIndex((r) => String(r._id) === rawId);
  if (idx === -1) {
    return { record: null, storageMode: dbStatus.mode };
  }

  const updated = {
    ...records[idx],
    ...cleanUpdates,
    updatedAt: new Date().toISOString(),
  };
  records[idx] = updated;
  writeLocalStore({ ...store, outreachRecords: records });
  return { record: updated, storageMode: dbStatus.mode };
}

/**
 * Deletes an outreach record by _id.
 * @param {string} id
 * @returns {Promise<{ deleted: boolean, storageMode: string }>}
 */
async function deleteOutreach(id) {
  const dbStatus = getDbStatus();
  const rawId = String(id || '').trim();
  if (!rawId) return { deleted: false, storageMode: dbStatus.mode };

  if (dbStatus.mode === 'mongodb') {
    if (!mongoose.Types.ObjectId.isValid(rawId)) {
      return { deleted: false, storageMode: dbStatus.mode };
    }
    const res = await OutreachRecord.findByIdAndDelete(rawId).lean();
    return { deleted: Boolean(res), storageMode: dbStatus.mode };
  }

  const store = readLocalStore();
  const records = store.outreachRecords || [];
  const nextRecords = records.filter((r) => String(r._id) !== rawId);
  if (nextRecords.length === records.length) {
    return { deleted: false, storageMode: dbStatus.mode };
  }
  writeLocalStore({ ...store, outreachRecords: nextRecords });
  return { deleted: true, storageMode: dbStatus.mode };
}

module.exports = {
  getDefaultProfile,
  normalizeStringArray,
  normalizeEducation,
  parseEducationLine,
  formatEducationEntry,
  normalizeProjects,
  sanitizeProfileInput,
  getActiveProfile,
  saveActiveProfile,
  getAllStartupsAndFounders,
  findFounderByIdOrKey,
  listOutreach,
  createOutreach,
  updateOutreach,
  deleteOutreach,
  OUTREACH_STATUSES,
};

