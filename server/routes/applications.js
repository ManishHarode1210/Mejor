const express = require('express');
const { db } = require('../config/db');
const { requireAuth } = require('../middleware/auth');
const { checkDraftQuality } = require('../services/llmService');
const { generatePdfBuffer, generateDocxBuffer, sanitizeFilename } = require('../services/exportService');

const router = express.Router();

const VALID_STATUSES = [
  'Draft',
  'Reviewed & Ready',
  'Submitted Externally',
  'Reply Received',
  'First Appeal Drafted',
  'Closed',
];

// All application routes are strictly private and require authentication
router.use(requireAuth);

// GET /api/applications
router.get('/', async (req, res) => {
  try {
    const filter = { userId: req.user.id };
    if (req.query.status && VALID_STATUSES.includes(req.query.status)) {
      filter.status = req.query.status;
    }
    if (req.query.type === 'rti' || req.query.type === 'first_appeal') {
      filter.type = req.query.type;
    }
    let items = await db.applications.findAll(filter, { sort: { updatedAt: -1 } });
    if (req.query.search) {
      const q = String(req.query.search).toLowerCase();
      items = items.filter(
        (a) =>
          (a.title || '').toLowerCase().includes(q) ||
          (a.department || '').toLowerCase().includes(q) ||
          (a.draftText || '').toLowerCase().includes(q)
      );
    }
    return res.json({ applications: items });
  } catch (err) {
    console.error('[Applications] list error:', err);
    return res.status(500).json({ error: 'Unable to load your saved applications.' });
  }
});

// GET /api/applications/:id
router.get('/:id', async (req, res) => {
  try {
    const app = await db.applications.findById(req.params.id);
    if (!app) {
      return res.status(404).json({ error: 'Application not found.' });
    }
    if (app.userId !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'You do not have permission to view this application.' });
    }
    return res.json({ application: app });
  } catch {
    return res.status(500).json({ error: 'Unable to load application.' });
  }
});

// POST /api/applications
router.post('/', async (req, res) => {
  try {
    const {
      type = 'rti',
      title,
      department,
      location = '',
      language = 'en',
      description = '',
      period = '',
      applicantName = '',
      applicantAddress = '',
      applicantEmail = '',
      applicantPhone = '',
      isBpl = false,
      draftText,
      status = 'Draft',
      filedDate = '',
      acknowledgementNo = '',
      notes = '',
      llmProviderUsed = 'builtin',
      originalRtiDate = '',
      appealReason = '',
      pioResponseDate = '',
    } = req.body;

    if (!department || !String(department).trim()) {
      return res.status(400).json({ error: 'Department / Public Authority is required to save a draft.' });
    }
    if (!draftText || !String(draftText).trim()) {
      return res.status(400).json({ error: 'Draft content cannot be empty.' });
    }

    const safeStatus = VALID_STATUSES.includes(status) ? status : 'Draft';
    const safeLang = language === 'hi' ? 'hi' : 'en';
    const safeType = type === 'first_appeal' ? 'first_appeal' : 'rti';

    const quality = checkDraftQuality({
      draftText,
      description: description || draftText,
      department,
      location,
      period,
      applicantName,
      applicantAddress,
      language: safeLang,
    });

    const computedTitle =
      String(title || '').trim() ||
      (safeType === 'first_appeal'
        ? `First Appeal — ${String(department).trim()}`
        : `RTI — ${String(department).trim()}`);

    const created = await db.applications.create({
      userId: req.user.id,
      type: safeType,
      title: computedTitle,
      department: String(department).trim(),
      location: String(location || '').trim(),
      language: safeLang,
      description: String(description || '').trim(),
      period: String(period || '').trim(),
      applicantName: String(applicantName || '').trim(),
      applicantAddress: String(applicantAddress || '').trim(),
      applicantEmail: String(applicantEmail || '').trim(),
      applicantPhone: String(applicantPhone || '').trim(),
      isBpl: Boolean(isBpl),
      draftText: String(draftText),
      status: safeStatus,
      filedDate: String(filedDate || '').trim(),
      acknowledgementNo: String(acknowledgementNo || '').trim(),
      notes: String(notes || '').trim(),
      qualityScore: quality.score,
      llmProviderUsed,
      originalRtiDate: String(originalRtiDate || '').trim(),
      appealReason: String(appealReason || '').trim(),
      pioResponseDate: String(pioResponseDate || '').trim(),
    });

    return res.status(201).json({ application: created });
  } catch (err) {
    console.error('[Applications] create error:', err);
    return res.status(500).json({ error: 'Failed to save draft.' });
  }
});

// PUT /api/applications/:id
router.put('/:id', async (req, res) => {
  try {
    const existing = await db.applications.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Application not found.' });
    }
    if (existing.userId !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'You do not have permission to edit this application.' });
    }

    const allowedFields = [
      'title',
      'department',
      'location',
      'language',
      'description',
      'period',
      'applicantName',
      'applicantAddress',
      'applicantEmail',
      'applicantPhone',
      'isBpl',
      'draftText',
      'status',
      'filedDate',
      'acknowledgementNo',
      'notes',
      'originalRtiDate',
      'appealReason',
      'pioResponseDate',
    ];

    const patch = {};
    for (const key of allowedFields) {
      if (req.body[key] !== undefined) {
        patch[key] = req.body[key];
      }
    }

    if (patch.status && !VALID_STATUSES.includes(patch.status)) {
      return res.status(400).json({ error: `Invalid status. Allowed: ${VALID_STATUSES.join(', ')}` });
    }

    const merged = { ...existing, ...patch };
    if (patch.draftText !== undefined || patch.department !== undefined || patch.applicantName !== undefined) {
      const quality = checkDraftQuality(merged);
      patch.qualityScore = quality.score;
    }

    const updated = await db.applications.updateById(existing.id, patch);
    return res.json({ application: updated });
  } catch (err) {
    console.error('[Applications] update error:', err);
    return res.status(500).json({ error: 'Failed to update application.' });
  }
});

// DELETE /api/applications/:id
router.delete('/:id', async (req, res) => {
  try {
    const existing = await db.applications.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Application not found.' });
    }
    if (existing.userId !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'You do not have permission to delete this application.' });
    }
    await db.applications.deleteById(existing.id);
    return res.json({ deleted: true, id: existing.id });
  } catch {
    return res.status(500).json({ error: 'Failed to delete application.' });
  }
});

// GET /api/applications/:id/export?format=pdf|docx
router.get('/:id/export', async (req, res) => {
  try {
    const existing = await db.applications.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Application not found.' });
    }
    if (existing.userId !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Unauthorized export request.' });
    }
    const format = String(req.query.format || 'pdf').toLowerCase();
    const baseName = sanitizeFilename(existing.title || 'smart-rti-draft');

    if (format === 'docx') {
      const buf = await generateDocxBuffer({
        title: existing.title,
        draftText: existing.draftText,
        type: existing.type,
      });
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      res.setHeader('Content-Disposition', `attachment; filename="${baseName}.docx"`);
      return res.send(buf);
    }

    const buf = await generatePdfBuffer({
      title: existing.title,
      draftText: existing.draftText,
      type: existing.type,
      language: existing.language,
    });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${baseName}.pdf"`);
    return res.send(buf);
  } catch (err) {
    console.error('[Applications] export error:', err);
    return res.status(500).json({ error: 'Failed to export document.' });
  }
});

module.exports = router;
