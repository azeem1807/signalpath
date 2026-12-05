const express = require('express');
const multer = require('multer');
const { importExcelAndSave } = require('../services/excelImporter');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB max Excel/CSV upload
  },
});

/**
 * POST /api/startups/import-excel
 * Accepts .xlsx, .xls, or .csv via multipart form-data (field "file" or "sheet")
 * and merges parsed startups & founders into the active store.
 */
router.post('/import-excel', (req, res) => {
  upload.any()(req, res, async (uploadErr) => {
    if (uploadErr) {
      return res.status(400).json({
        status: 'error',
        message: uploadErr.message || 'Spreadsheet upload failed.',
      });
    }

    try {
      const files = Array.isArray(req.files) ? req.files : [];
      const file = files[0] || req.file;
      const result = await importExcelAndSave(file);
      return res.status(200).json(result);
    } catch (err) {
      return res.status(err.statusCode || 500).json({
        status: 'error',
        message: err.message,
      });
    }
  });
});

module.exports = router;

