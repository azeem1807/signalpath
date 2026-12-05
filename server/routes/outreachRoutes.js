const express = require('express');
const {
  getActiveProfile,
  findFounderByIdOrKey,
  listOutreach,
  createOutreach,
  updateOutreach,
  deleteOutreach,
} = require('../services/dataStore');
const { scoreCandidateMatch } = require('../services/matchingEngine');

const router = express.Router();

/**
 * GET /api/outreach
 * Optional ?status= filter, sorted by updatedAt descending, plus status counts.
 */
router.get('/', async (req, res) => {
  try {
    const { status } = req.query;
    const { records, counts, storageMode } = await listOutreach({ status });

    return res.status(200).json({
      count: records.length,
      counts,
      storageMode,
      records,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      status: 'error',
      message: err.message,
    });
  }
});

/**
 * POST /api/outreach
 * Saves a draft or outreach record.
 */
router.post('/', async (req, res) => {
  try {
    const body = req.body || {};
    const founderIdentifier = body.founderId || body.founderSlug || '';
    const payload = { ...body };

    const { profile } = await getActiveProfile();
    if (profile && profile._id && !payload.userProfileId) {
      payload.userProfileId = profile._id;
    }

    if (String(founderIdentifier).trim()) {
      const { founder, startup } = await findFounderByIdOrKey(founderIdentifier);
      if (founder) {
        payload.founderId = founder._id || null;
        payload.founderSlug = payload.founderSlug || founder.slug || '';
        payload.founderName = payload.founderName || founder.name || '';
        payload.founderRole = payload.founderRole || founder.role || '';
        payload.recipientEmail = payload.recipientEmail || founder.email || '';
        if (startup) {
          payload.startupId = startup._id || null;
          payload.startupSlug = payload.startupSlug || startup.slug || '';
          payload.startupName = payload.startupName || startup.name || '';
        }
        if (payload.matchScore === undefined) {
          const match = scoreCandidateMatch(profile, startup || {}, founder);
          payload.matchScore = match.score;
          payload.matchReasons = match.reasons;
        }
      }
    }

    const { record, storageMode } = await createOutreach(payload);
    return res.status(201).json({
      record,
      storageMode,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      status: 'error',
      message: err.message,
    });
  }
});

/**
 * PATCH /api/outreach/:id
 * Updates status, subject, body, or notes on an outreach record.
 */
router.patch('/:id', async (req, res) => {
  try {
    const allowedFields = [
      'status',
      'subject',
      'body',
      'notes',
      'tone',
      'recipientEmail',
      'testSentTo',
      'testRedirectEmail',
      'sentAt',
      'groundedFacts',
    ];

    const updates = {};
    for (const key of allowedFields) {
      if (Object.prototype.hasOwnProperty.call(req.body || {}, key)) {
        updates[key] = req.body[key];
      }
    }

    if (updates.status === 'sent' && updates.sentAt === undefined) {
      updates.sentAt = new Date().toISOString();
    }

    const { record, storageMode } = await updateOutreach(req.params.id, updates);
    if (!record) {
      return res.status(404).json({
        status: 'error',
        message: `Outreach record not found for id "${req.params.id}".`,
      });
    }

    return res.status(200).json({
      record,
      storageMode,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      status: 'error',
      message: err.message,
    });
  }
});

/**
 * DELETE /api/outreach/:id
 * Deletes an outreach record by id.
 */
router.delete('/:id', async (req, res) => {
  try {
    const { deleted, storageMode } = await deleteOutreach(req.params.id);
    if (!deleted) {
      return res.status(404).json({
        status: 'error',
        message: `Outreach record not found for id "${req.params.id}".`,
      });
    }

    return res.status(200).json({
      ok: true,
      deletedId: req.params.id,
      storageMode,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      status: 'error',
      message: err.message,
    });
  }
});

module.exports = router;

