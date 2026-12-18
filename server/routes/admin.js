const express = require('express');
const { db } = require('../config/db');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { getProviderStatus } = require('../services/llmService');

const router = express.Router();

// Strictly protect all admin routes
router.use(requireAuth, requireAdmin);

// GET /api/admin/metrics
router.get('/metrics', async (req, res) => {
  try {
    const [users, applications, documents, departments, logs] = await Promise.all([
      db.users.findAll(),
      db.applications.findAll(),
      db.documents.findAll(),
      db.departments.findAll(),
      db.usageLogs.findAll({}, { sort: { createdAt: -1 }, limit: 200 }),
    ]);

    const statusBreakdown = {};
    const languageBreakdown = { en: 0, hi: 0 };
    const typeBreakdown = { rti: 0, first_appeal: 0 };
    for (const app of applications) {
      statusBreakdown[app.status] = (statusBreakdown[app.status] || 0) + 1;
      languageBreakdown[app.language === 'hi' ? 'hi' : 'en'] += 1;
      typeBreakdown[app.type === 'first_appeal' ? 'first_appeal' : 'rti'] += 1;
    }

    const totalAiCalls = logs.length;
    const successfulCalls = logs.filter((l) => l.success).length;
    const avgLatencyMs =
      totalAiCalls > 0
        ? Math.round(logs.reduce((sum, l) => sum + (Number(l.durationMs) || 0), 0) / totalAiCalls)
        : 0;

    return res.json({
      totals: {
        users: users.length,
        applications: applications.length,
        documentsAnalyzed: documents.length,
        verifiedDepartments: departments.length,
      },
      statusBreakdown,
      languageBreakdown,
      typeBreakdown,
      apiHealth: {
        totalLoggedActions: totalAiCalls,
        successRate: totalAiCalls ? Math.round((successfulCalls / totalAiCalls) * 100) : 100,
        avgLatencyMs,
        databaseMode: db.getMode(),
        llm: getProviderStatus(),
      },
      recentLogs: logs.slice(0, 20),
    });
  } catch (err) {
    console.error('[Admin] metrics error:', err);
    return res.status(500).json({ error: 'Unable to load admin metrics.' });
  }
});

// POST /api/admin/departments
router.post('/departments', async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const pioDesignation = String(req.body.pioDesignation || '').trim();
    if (!name || !pioDesignation) {
      return res.status(400).json({ error: 'Department name and PIO designation are required.' });
    }

    const topics = Array.isArray(req.body.topics)
      ? req.body.topics.map((t) => String(t).trim()).filter(Boolean)
      : String(req.body.topics || '')
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean);

    const sampleRecords = Array.isArray(req.body.sampleRecords)
      ? req.body.sampleRecords.map((t) => String(t).trim()).filter(Boolean)
      : String(req.body.sampleRecords || '')
          .split('\n')
          .map((t) => t.trim())
          .filter(Boolean);

    const created = await db.departments.create({
      name,
      level: String(req.body.level || 'State / Central').trim(),
      category: String(req.body.category || 'General').trim(),
      jurisdiction: String(req.body.jurisdiction || '').trim(),
      pioDesignation,
      faaDesignation: String(req.body.faaDesignation || '').trim(),
      topics,
      officialPortal: String(req.body.officialPortal || 'https://rtionline.gov.in').trim(),
      sampleRecords,
      verified: req.body.verified !== false,
      notes: String(req.body.notes || '').trim(),
    });

    return res.status(201).json({ department: created });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to create department.' });
  }
});

// PUT /api/admin/departments/:id
router.put('/departments/:id', async (req, res) => {
  try {
    const existing = await db.departments.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Department not found.' });

    const patch = {};
    const fields = ['name', 'level', 'category', 'jurisdiction', 'pioDesignation', 'faaDesignation', 'officialPortal', 'verified', 'notes'];
    for (const f of fields) {
      if (req.body[f] !== undefined) patch[f] = req.body[f];
    }
    if (req.body.topics !== undefined) {
      patch.topics = Array.isArray(req.body.topics)
        ? req.body.topics.map((t) => String(t).trim()).filter(Boolean)
        : String(req.body.topics)
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean);
    }
    if (req.body.sampleRecords !== undefined) {
      patch.sampleRecords = Array.isArray(req.body.sampleRecords)
        ? req.body.sampleRecords.map((t) => String(t).trim()).filter(Boolean)
        : String(req.body.sampleRecords)
            .split('\n')
            .map((t) => t.trim())
            .filter(Boolean);
    }

    const updated = await db.departments.updateById(existing.id, patch);
    return res.json({ department: updated });
  } catch {
    return res.status(500).json({ error: 'Failed to update department.' });
  }
});

// DELETE /api/admin/departments/:id
router.delete('/departments/:id', async (req, res) => {
  try {
    const deleted = await db.departments.deleteById(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Department not found.' });
    return res.json({ deleted: true });
  } catch {
    return res.status(500).json({ error: 'Failed to delete department.' });
  }
});

module.exports = router;
