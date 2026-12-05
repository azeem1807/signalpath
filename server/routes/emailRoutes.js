const express = require('express');
const {
  getActiveProfile,
  findFounderByIdOrKey,
  createOutreach,
  updateOutreach,
} = require('../services/dataStore');
const { scoreCandidateMatch } = require('../services/matchingEngine');
const { generatePersonalisedEmail } = require('../services/emailGenerator');
const { sendSafeTestEmail } = require('../services/safeMailer');

const router = express.Router();

/**
 * POST /api/email/generate
 * Body: { founderId, tone }
 * Generates a fact-grounded personalized cold email (<150 words) for the active user profile.
 */
router.post('/generate', async (req, res) => {
  try {
    const founderIdentifier =
      (req.body && (req.body.founderId || req.body.founderSlug || req.body.id)) || '';
    const tone = (req.body && req.body.tone) || 'builder';

    if (!String(founderIdentifier).trim()) {
      return res.status(400).json({
        status: 'error',
        message: 'founderId is required to generate an email.',
      });
    }

    const [{ founder, startup }, { profile }] = await Promise.all([
      findFounderByIdOrKey(founderIdentifier),
      getActiveProfile(),
    ]);

    if (!founder) {
      return res.status(404).json({
        status: 'error',
        message: `Founder not found for identifier "${founderIdentifier}".`,
      });
    }

    const match = scoreCandidateMatch(profile, startup || {}, founder);
    const result = await generatePersonalisedEmail({
      profile,
      founder,
      startup: startup || {},
      match,
      tone,
    });

    return res.status(200).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      status: 'error',
      message: err.message,
    });
  }
});

/**
 * POST /api/email/test-send
 * Body: { founderId, subject, body, testRecipientEmail, outreachId }
 * Enforces safety guardrails, sends/simulates test email, and creates/updates an OutreachRecord.
 */
router.post('/test-send', async (req, res) => {
  try {
    const {
      founderId,
      founderSlug,
      subject,
      body,
      testRecipientEmail,
      outreachId,
      tone,
      groundedFacts,
      generatorMode,
    } = req.body || {};

    const founderIdentifier = founderId || founderSlug || '';
    const { profile } = await getActiveProfile();

    let founder = null;
    let startup = null;
    if (String(founderIdentifier).trim()) {
      const lookup = await findFounderByIdOrKey(founderIdentifier);
      founder = lookup.founder;
      startup = lookup.startup;
      if (!founder) {
        return res.status(404).json({
          status: 'error',
          message: `Founder not found for identifier "${founderIdentifier}".`,
        });
      }
    }

    const configuredTestEmail = profile.testRecipientEmail || process.env.TEST_EMAIL_TO || '';
    const targetEmail = testRecipientEmail || configuredTestEmail;

    const delivery = await sendSafeTestEmail({
      to: targetEmail,
      subject,
      body,
      founder: founder || {},
      startup: startup || {},
      testRecipientEmail: configuredTestEmail,
    });

    const match = founder ? scoreCandidateMatch(profile, startup || {}, founder) : null;

    const recordPayload = {
      userProfileId: profile._id || null,
      startupId: (startup && startup._id) || null,
      founderId: (founder && founder._id) || null,
      startupSlug: (startup && startup.slug) || (founder && founder.startupSlug) || '',
      founderSlug: (founder && founder.slug) || '',
      startupName: (startup && startup.name) || (founder && founder.startupName) || '',
      founderName: (founder && founder.name) || '',
      founderRole: (founder && founder.role) || '',
      recipientEmail: (founder && founder.email) || delivery.deliveredTo,
      testSentTo: delivery.deliveredTo,
      testRedirectEmail: delivery.deliveredTo,
      subject: String(subject).trim(),
      body: String(body).trim(),
      status: 'test_sent',
      sentAt: delivery.sentAt,
      ...(tone ? { tone } : {}),
      ...(generatorMode ? { generatorMode } : {}),
      ...(Array.isArray(groundedFacts) ? { groundedFacts } : {}),
      ...(match ? { matchScore: match.score, matchReasons: match.reasons } : {}),
    };

    let saved;
    if (outreachId) {
      const updated = await updateOutreach(outreachId, recordPayload);
      if (updated.record) {
        saved = updated;
      }
    }
    if (!saved) {
      saved = await createOutreach(recordPayload);
    }

    return res.status(200).json({
      ...delivery,
      outreachRecord: saved.record,
      storageMode: saved.storageMode,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      status: 'error',
      message: err.message,
    });
  }
});

module.exports = router;

