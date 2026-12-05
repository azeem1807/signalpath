const express = require('express');
const multer = require('multer');
const { getActiveProfile, saveActiveProfile } = require('../services/dataStore');
const { parseAndSaveResume } = require('../services/resumeParser');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB max resume upload
  },
});

/**
 * GET /api/profile
 * Returns the active user profile, or a clean default profile object if none is saved yet.
 */
router.get('/', async (req, res) => {
  try {
    const { profile, isDefault, storageMode } = await getActiveProfile();
    res.status(200).json({
      ...profile,
      isDefault,
      storageMode,
    });
  } catch (err) {
    res.status(500).json({
      status: 'error',
      message: err.message,
    });
  }
});

/**
 * PUT /api/profile
 * Updates and saves profile fields in MongoDB or localDb.json.
 */
router.put('/', async (req, res) => {
  try {
    const allowedFields = [
      'name',
      'email',
      'headline',
      'bio',
      'education',
      'skills',
      'projects',
      'interests',
      'targetRoles',
      'testRecipientEmail',
      'preferredCategories',
      'preferredLocations',
      'preferredStages',
      'experienceYears',
    ];

    const payload = {};
    for (const key of allowedFields) {
      if (Object.prototype.hasOwnProperty.call(req.body || {}, key)) {
        payload[key] = req.body[key];
      }
    }

    const { profile, storageMode } = await saveActiveProfile(payload);
    res.status(200).json({
      ...profile,
      isDefault: false,
      storageMode,
    });
  } catch (err) {
    res.status(500).json({
      status: 'error',
      message: err.message,
    });
  }
});

/**
 * POST /api/profile/resume
 * Accepts multipart upload (field "resume") or JSON { rawText }, extracts structured fields,
 * merges/persists into the active profile, and returns { extracted, profile }.
 */
router.post('/resume', (req, res) => {
  upload.single('resume')(req, res, async (uploadErr) => {
    if (uploadErr) {
      return res.status(400).json({
        status: 'error',
        message: uploadErr.message || 'Resume upload failed.',
      });
    }

    try {
      const rawText = req.body && req.body.rawText ? req.body.rawText : '';
      const replace = Boolean(
        req.body && (req.body.replace === true || req.body.replace === 'true')
      );

      const result = await parseAndSaveResume({
        file: req.file,
        rawText,
        replace,
      });

      return res.status(200).json({
        extracted: result.extracted,
        profile: result.profile,
        storageMode: result.storageMode,
      });
    } catch (err) {
      const code = err.statusCode || 500;
      return res.status(code).json({
        status: 'error',
        message: err.message,
      });
    }
  });
});

module.exports = router;

