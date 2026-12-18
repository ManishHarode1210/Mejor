const express = require('express');
const multer = require('multer');
const config = require('../config/env');
const { db } = require('../config/db');
const { optionalAuth, requireAuth } = require('../middleware/auth');
const { isSupportedFile, extractTextFromFile } = require('../services/replyService');
const { summarizeGovernmentReply } = require('../services/llmService');

const router = express.Router();

const maxBytes = config.maxUploadSizeMb * 1024 * 1024;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxBytes },
});

function handleSingleUpload(req, res, next) {
  upload.single('file')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({
          error: `File exceeds the ${config.maxUploadSizeMb} MB limit. Please upload a smaller PDF or TXT file.`,
          code: 'FILE_TOO_LARGE',
        });
      }
      return res.status(400).json({ error: `Upload error: ${err.message}`, code: 'UPLOAD_ERROR' });
    }
    if (err) {
      return res.status(400).json({ error: err.message || 'File upload failed.', code: 'UPLOAD_ERROR' });
    }
    return next();
  });
}

// POST /api/replies/analyze (Supports uploaded PDF/TXT file OR raw pasted text)
router.post('/analyze', optionalAuth, handleSingleUpload, async (req, res) => {
  const started = Date.now();
  const language = req.body.language === 'hi' ? 'hi' : 'en';
  const applicationId = req.body.applicationId || null;
  const simulateError = req.headers['x-simulate-llm-error'] === 'true' || req.body.simulateError === 'true';

  try {
    let extractedText = '';
    let fileName = 'pasted-reply.txt';
    let mimeType = 'text/plain';
    let sizeBytes = 0;
    let pages = 1;
    let extractionMethod = 'manual-text';

    if (req.file) {
      // Safe file type validation (Test Case 5)
      if (!isSupportedFile(req.file)) {
        return res.status(415).json({
          error: 'Unsupported file type. For security, only PDF (.pdf) and plain text (.txt) files are accepted.',
          code: 'UNSUPPORTED_FILE_TYPE',
        });
      }
      const extracted = await extractTextFromFile(req.file);
      extractedText = extracted.text;
      pages = extracted.pages;
      extractionMethod = extracted.method;
      fileName = req.file.originalname;
      mimeType = req.file.mimetype;
      sizeBytes = req.file.size;

      if (!extractedText) {
        return res.status(422).json({
          error:
            'No readable text could be extracted from this PDF (it may be a scanned image). Please paste the reply text below or use an OCR-enabled PDF.',
          code: 'EMPTY_EXTRACTION',
        });
      }
    } else if (req.body.text && String(req.body.text).trim().length >= 15) {
      extractedText = String(req.body.text).trim();
      sizeBytes = Buffer.byteLength(extractedText, 'utf8');
    } else {
      return res.status(400).json({
        error: 'Please upload a PDF/TXT reply file or paste at least 15 characters of the government reply text.',
        code: 'MISSING_INPUT',
      });
    }

    const summary = await summarizeGovernmentReply({ text: extractedText, language }, { simulateError });

    let savedDocument = null;
    if (req.user) {
      savedDocument = await db.documents.create({
        userId: req.user.id,
        applicationId,
        fileName,
        mimeType,
        sizeBytes,
        extractedText: extractedText.slice(0, 12000),
        summary,
        llmProviderUsed: summary.providerUsed,
      });
    }

    await db.usageLogs.create({
      userId: req.user?.id || 'guest',
      action: 'analyze_reply',
      provider: summary.providerUsed,
      language,
      success: true,
      durationMs: Date.now() - started,
    });

    return res.json({
      fileName,
      pages,
      sizeBytes,
      extractionMethod,
      extractedText: extractedText.slice(0, 8000),
      summary,
      documentId: savedDocument?.id || null,
    });
  } catch (err) {
    console.error('[Replies] analyze error:', err);
    await db.usageLogs.create({
      userId: req.user?.id || 'guest',
      action: 'analyze_reply',
      provider: 'system',
      language,
      success: false,
      durationMs: Date.now() - started,
      errorCode: err.code || 'ANALYZE_ERROR',
    });

    return res.status(err.status || 422).json({
      error: err.message || 'Could not process the uploaded reply safely. Please check the file and retry.',
      code: err.code || 'ANALYZE_ERROR',
      retryable: err.code === 'LLM_UNAVAILABLE',
    });
  }
});

// GET /api/replies/history (Authenticated user's analyzed documents)
router.get('/history', requireAuth, async (req, res) => {
  try {
    const docs = await db.documents.findAll({ userId: req.user.id }, { sort: { createdAt: -1 }, limit: 25 });
    return res.json({ documents: docs });
  } catch {
    return res.status(500).json({ error: 'Unable to load analyzed reply history.' });
  }
});

// DELETE /api/replies/:id
router.delete('/:id', requireAuth, async (req, res) => {
  try {
    const existing = await db.documents.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Document not found.' });
    if (existing.userId !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Unauthorized.' });
    }
    await db.documents.deleteById(existing.id);
    return res.json({ deleted: true });
  } catch {
    return res.status(500).json({ error: 'Failed to delete document.' });
  }
});

module.exports = router;
