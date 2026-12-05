const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const mongoose = require('mongoose');

const { getDbStatus, readLocalStore, writeLocalStore } = require('../config/db');
const UserProfile = require('../models/UserProfile');
const Startup = require('../models/Startup');
const Founder = require('../models/Founder');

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
 * Normalizes education entries into a clean array of strings (or preserves structured objects).
 * @param {string|Array|undefined|null} value
 * @returns {Array}
 */
function normalizeEducation(value) {
  if (!value) return [];
  if (typeof value === 'string') {
    return value
      .split(/\n+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  if (Array.isArray(value)) {
    return value
      .map((entry) => {
        if (typeof entry === 'string') return entry.trim();
        if (entry && typeof entry === 'object') {
          const parts = [entry.degree, entry.field, entry.institution, entry.year]
            .map((p) => (p ? String(p).trim() : ''))
            .filter(Boolean);
          return parts.length > 0 ? parts.join(' - ') : '';
        }
        return '';
      })
      .filter(Boolean);
  }
  return [];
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

module.exports = {
  getDefaultProfile,
  normalizeStringArray,
  normalizeEducation,
  normalizeProjects,
  sanitizeProfileInput,
  getActiveProfile,
  saveActiveProfile,
  getAllStartupsAndFounders,
  findFounderByIdOrKey,
};

