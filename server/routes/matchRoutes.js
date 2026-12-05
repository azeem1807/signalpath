const express = require('express');
const {
  getActiveProfile,
  getAllStartupsAndFounders,
  findFounderByIdOrKey,
} = require('../services/dataStore');
const { scoreCandidateMatch } = require('../services/matchingEngine');

const router = express.Router();

/**
 * GET /api/matches
 * Query params: ?search=, ?category= / ?sector=, ?stage=, ?minScore=
 * Returns founders joined with startup details and { score, breakdown, reasons } sorted descending by score.
 */
router.get('/matches', async (req, res) => {
  try {
    const search = String(req.query.search || '').trim().toLowerCase();
    const categoryOrSector = String(req.query.category || req.query.sector || '').trim().toLowerCase();
    const stageFilter = String(req.query.stage || '').trim().toLowerCase();
    const minScoreParam = req.query.minScore !== undefined ? Number(req.query.minScore) : 0;
    const minScore = Number.isFinite(minScoreParam) ? minScoreParam : 0;

    const [{ profile, isDefault, storageMode }, dataset] = await Promise.all([
      getActiveProfile(),
      getAllStartupsAndFounders(),
    ]);

    const startupById = new Map();
    const startupBySlug = new Map();
    for (const startup of dataset.startups) {
      if (startup._id) startupById.set(String(startup._id), startup);
      if (startup.slug) startupBySlug.set(String(startup.slug).toLowerCase(), startup);
    }

    const results = [];

    for (const founder of dataset.founders) {
      const startup =
        (founder.startupId && startupById.get(String(founder.startupId))) ||
        (founder.startupSlug && startupBySlug.get(String(founder.startupSlug).toLowerCase())) ||
        null;

      if (!startup) continue;

      if (categoryOrSector) {
        const sCat = String(startup.category || '').toLowerCase();
        if (sCat !== categoryOrSector && !sCat.includes(categoryOrSector)) {
          continue;
        }
      }

      if (stageFilter) {
        const sStage = String(startup.stage || '').toLowerCase();
        if (!sStage.includes(stageFilter)) {
          continue;
        }
      }

      if (search) {
        const searchable = [
          founder.name,
          founder.role,
          founder.bio,
          founder.notableBackground,
          ...(founder.focusAreas || []),
          startup.name,
          startup.category,
          startup.stage,
          startup.headquarters,
          startup.description,
          startup.productSummary,
          ...(startup.techStack || []),
          ...(startup.tags || []),
          ...(startup.targetRoles || []),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();

        if (!searchable.includes(search)) {
          continue;
        }
      }

      const { score, breakdown, reasons } = scoreCandidateMatch(profile, startup, founder);

      if (score < minScore) {
        continue;
      }

      results.push({
        founder,
        startup,
        score,
        breakdown,
        reasons,
      });
    }

    results.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return String(a.startup.name || '').localeCompare(String(b.startup.name || ''));
    });

    res.status(200).json({
      total: dataset.founders.length,
      count: results.length,
      storageMode,
      source: dataset.source,
      profileSummary: {
        isDefault,
        name: profile.name || '',
        headline: profile.headline || '',
        skillsCount: (profile.skills || []).length,
        projectsCount: (profile.projects || []).length,
      },
      matches: results,
    });
  } catch (err) {
    res.status(500).json({
      status: 'error',
      message: err.message,
    });
  }
});

/**
 * GET /api/founders/:id
 * Looks up a founder by _id, slug, key, or founderKey (supporting MongoDB and JSON fallback),
 * returning { founder, startup, match }.
 */
router.get('/founders/:id', async (req, res) => {
  try {
    const [{ founder, startup, source }, { profile, storageMode }] = await Promise.all([
      findFounderByIdOrKey(req.params.id),
      getActiveProfile(),
    ]);

    if (!founder) {
      return res.status(404).json({
        status: 'error',
        message: `Founder not found for identifier "${req.params.id}".`,
      });
    }

    const match = scoreCandidateMatch(profile, startup || {}, founder);

    return res.status(200).json({
      founder,
      startup,
      match,
      storageMode,
      source,
    });
  } catch (err) {
    return res.status(500).json({
      status: 'error',
      message: err.message,
    });
  }
});

module.exports = router;

