const path = require('path');
const crypto = require('crypto');
const XLSX = require('xlsx');

const { getDbStatus, readLocalStore, writeLocalStore } = require('../config/db');
const Startup = require('../models/Startup');
const Founder = require('../models/Founder');

const COLUMN_ALIASES = {
  startupName: ['startup', 'startupname', 'company', 'companyname', 'organization', 'venture', 'brand'],
  founderName: ['founder', 'foundername', 'founders', 'cofounder', 'name', 'contactname', 'leader'],
  role: ['role', 'designation', 'title', 'position', 'founderrole'],
  category: ['sector', 'industry', 'category', 'domain', 'vertical', 'space'],
  stage: ['stage', 'fundingstage', 'round', 'series'],
  headquarters: ['location', 'city', 'headquarters', 'hq', 'basedin', 'country'],
  websiteUrl: ['website', 'websiteurl', 'url', 'site', 'companyurl', 'link', 'web'],
  email: ['email', 'founderemail', 'contactemail', 'mail', 'emailaddress'],
  sourceUrl: ['source', 'sourceurl', 'reference', 'linkedin', 'profileurl', 'sourcelink'],
  notes: ['notes', 'description', 'about', 'summary', 'details', 'overview'],
  focus: ['focus', 'focusareas', 'tags', 'techstack', 'stack', 'keywords'],
};

function normalizeHeaderKey(header) {
  return String(header || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function slugify(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function splitList(raw) {
  return String(raw || '')
    .split(/[,;|]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function normalizeUrlField(raw) {
  const clean = String(raw || '').trim();
  if (!clean) return '';
  if (/^https?:\/\//i.test(clean)) return clean;
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(clean)) return `https://${clean}`;
  return clean;
}

function mapRowValues(row) {
  const normalizedEntries = Object.entries(row || {}).map(([k, v]) => [
    normalizeHeaderKey(k),
    String(v == null ? '' : v).trim(),
  ]);

  const mapped = {};
  for (const [field, aliases] of Object.entries(COLUMN_ALIASES)) {
    const exact = normalizedEntries.find(([nk, val]) => val && aliases.includes(nk));
    if (exact) {
      mapped[field] = exact[1];
      continue;
    }
    const partial = normalizedEntries.find(
      ([nk, val]) => val && aliases.some((alias) => nk.includes(alias))
    );
    mapped[field] = partial ? partial[1] : '';
  }

  return mapped;
}

/**
 * Parses an .xlsx, .xls, or .csv buffer into structured Startup and Founder records
 * without fabricating any missing founder details.
 * @param {{ buffer: Buffer, originalname?: string }} file
 * @returns {{ startups: Array, founders: Array, skippedRows: number }}
 */
function parseSpreadsheetFile(file) {
  if (!file || !file.buffer) {
    const err = new Error('Please upload an .xlsx, .xls, or .csv file.');
    err.statusCode = 400;
    throw err;
  }

  const ext = path.extname(file.originalname || '').toLowerCase();
  if (!['.xlsx', '.xls', '.csv'].includes(ext)) {
    const err = new Error('Unsupported spreadsheet format. Upload .xlsx, .xls, or .csv.');
    err.statusCode = 400;
    throw err;
  }

  let workbook;
  try {
    workbook = XLSX.read(file.buffer, { type: 'buffer' });
  } catch (parseErr) {
    const err = new Error(`Could not read spreadsheet: ${parseErr.message}`);
    err.statusCode = 400;
    throw err;
  }

  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    const err = new Error('The uploaded spreadsheet contains no sheets.');
    err.statusCode = 400;
    throw err;
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' });

  const startupsBySlug = new Map();
  const foundersBySlug = new Map();
  let skippedRows = 0;

  rows.forEach((rawRow, rowIndex) => {
    const row = mapRowValues(rawRow);
    const startupName = row.startupName || '';
    const founderName = row.founderName || '';

    if (!startupName && !founderName) {
      skippedRows += 1;
      return;
    }

    const effectiveStartupName = startupName || `${founderName} Venture`;
    const startupSlug =
      slugify(effectiveStartupName) || `startup-row-${rowIndex + 1}-${crypto.randomBytes(3).toString('hex')}`;

    const focusList = splitList(row.focus);
    const websiteUrl = normalizeUrlField(row.websiteUrl);
    const sourceUrl = normalizeUrlField(row.sourceUrl);
    const category = row.category || 'General';

    if (!startupsBySlug.has(startupSlug)) {
      startupsBySlug.set(startupSlug, {
        slug: startupSlug,
        name: effectiveStartupName,
        category,
        stage: row.stage || '',
        headquarters: row.headquarters || '',
        description: row.notes || '',
        productSummary: '',
        techStack: focusList,
        tags: focusList,
        websiteUrl,
        sourceUrl,
        importSource: 'excel_import',
      });
    } else {
      const existing = startupsBySlug.get(startupSlug);
      if (!existing.category || existing.category === 'General') existing.category = category;
      if (!existing.stage && row.stage) existing.stage = row.stage;
      if (!existing.headquarters && row.headquarters) existing.headquarters = row.headquarters;
      if (!existing.description && row.notes) existing.description = row.notes;
      if (!existing.websiteUrl && websiteUrl) existing.websiteUrl = websiteUrl;
      if (!existing.sourceUrl && sourceUrl) existing.sourceUrl = sourceUrl;
      if (focusList.length > 0) {
        existing.tags = Array.from(new Set([...existing.tags, ...focusList]));
        existing.techStack = Array.from(new Set([...existing.techStack, ...focusList]));
      }
    }

    if (founderName) {
      const baseFounderSlug =
        slugify(`${founderName}-${startupSlug}`) || `founder-${crypto.randomBytes(3).toString('hex')}`;
      const founderSlug = foundersBySlug.has(baseFounderSlug)
        ? `${baseFounderSlug}-r${rowIndex + 1}`
        : baseFounderSlug;

      const cleanEmail = String(row.email || '').trim().toLowerCase();
      let emailVerificationStatus = 'not_provided';
      if (cleanEmail) {
        emailVerificationStatus = cleanEmail.endsWith('.invalid')
          ? 'test_placeholder'
          : 'unverified';
      }

      foundersBySlug.set(founderSlug, {
        slug: founderSlug,
        name: founderName,
        role: row.role || '',
        startupSlug,
        startupName: effectiveStartupName,
        email: cleanEmail,
        emailVerificationStatus,
        bio: row.notes || '',
        focusAreas: focusList,
        websiteUrl,
        sourceUrl,
        importSource: 'excel_import',
      });
    }
  });

  return {
    startups: Array.from(startupsBySlug.values()),
    founders: Array.from(foundersBySlug.values()),
    skippedRows,
  };
}

function deterministicId(prefix, slug) {
  return crypto.createHash('sha1').update(`${prefix}:${slug}`).digest('hex').slice(0, 24);
}

/**
 * Parses and saves imported startups & founders into the active database
 * (MongoDB or localDb.json). Defaults to mode = "replace" so old sample/previous
 * startup & founder records are replaced with the uploaded sheet.
 * @param {{ buffer: Buffer, originalname?: string }} file
 * @param {{ mode?: 'replace' | 'merge' }} [options]
 * @returns {Promise<object>}
 */
async function importExcelAndSave(file, options = {}) {
  const mode = options && options.mode === 'merge' ? 'merge' : 'replace';
  const { startups, founders, skippedRows } = parseSpreadsheetFile(file);

  if (startups.length === 0 && founders.length === 0) {
    const err = new Error('No valid startup or founder rows found in the uploaded sheet.');
    err.statusCode = 400;
    throw err;
  }

  const dbStatus = getDbStatus();

  if (dbStatus.mode === 'mongodb') {
    if (mode === 'replace') {
      await Promise.all([Founder.deleteMany({}), Startup.deleteMany({})]);
    }

    const startupDocBySlug = new Map();

    for (const s of startups) {
      const doc = await Startup.findOneAndUpdate(
        { slug: s.slug },
        { $set: s },
        { upsert: true, new: true, runValidators: true }
      );
      startupDocBySlug.set(doc.slug, doc);
    }

    for (const f of founders) {
      const linkedStartup = startupDocBySlug.get(f.startupSlug);
      await Founder.findOneAndUpdate(
        { slug: f.slug },
        {
          $set: {
            ...f,
            startupId: linkedStartup ? linkedStartup._id : null,
          },
        },
        { upsert: true, new: true, runValidators: true }
      );
    }

    const [totalStartups, totalFounders] = await Promise.all([
      Startup.countDocuments(),
      Founder.countDocuments(),
    ]);

    return {
      mode,
      importedStartups: startups.length,
      importedFounders: founders.length,
      skippedRows,
      totalStartups,
      totalFounders,
      storageMode: 'mongodb',
    };
  }

  const store = readLocalStore();
  const now = new Date().toISOString();
  const startupMap = mode === 'replace'
    ? new Map()
    : new Map((store.startups || []).map((s) => [s.slug, s]));
  const founderMap = mode === 'replace'
    ? new Map()
    : new Map((store.founders || []).map((f) => [f.slug, f]));

  for (const s of startups) {
    const prev = startupMap.get(s.slug);
    startupMap.set(s.slug, {
      _id: (prev && prev._id) || deterministicId('startup', s.slug),
      ...(prev || {}),
      ...s,
      createdAt: (prev && prev.createdAt) || now,
      updatedAt: now,
    });
  }

  for (const f of founders) {
    const prev = founderMap.get(f.slug);
    const linkedStartup = startupMap.get(f.startupSlug);
    founderMap.set(f.slug, {
      _id: (prev && prev._id) || deterministicId('founder', f.slug),
      ...(prev || {}),
      ...f,
      startupId: linkedStartup ? linkedStartup._id : null,
      createdAt: (prev && prev.createdAt) || now,
      updatedAt: now,
    });
  }

  const nextStartups = Array.from(startupMap.values());
  const nextFounders = Array.from(founderMap.values());
  writeLocalStore({
    ...store,
    startups: nextStartups,
    founders: nextFounders,
  });

  return {
    mode,
    importedStartups: startups.length,
    importedFounders: founders.length,
    skippedRows,
    totalStartups: nextStartups.length,
    totalFounders: nextFounders.length,
    storageMode: 'json',
  };
}

module.exports = {
  parseSpreadsheetFile,
  importExcelAndSave,
};