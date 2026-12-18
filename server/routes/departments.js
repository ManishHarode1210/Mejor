const express = require('express');
const { db } = require('../config/db');
const { RTI_KNOWLEDGE_BASE } = require('../data/seedData');

const router = express.Router();

// GET /api/departments (Public verified directory)
router.get('/', async (req, res) => {
  try {
    let list = await db.departments.findAll();
    if (req.query.search) {
      const q = String(req.query.search).toLowerCase();
      list = list.filter(
        (d) =>
          (d.name || '').toLowerCase().includes(q) ||
          (d.category || '').toLowerCase().includes(q) ||
          (d.jurisdiction || '').toLowerCase().includes(q) ||
          (d.topics || []).some((t) => t.toLowerCase().includes(q))
      );
    }
    if (req.query.category && req.query.category !== 'All') {
      list = list.filter((d) => d.category === req.query.category);
    }
    return res.json({ departments: list });
  } catch (err) {
    return res.status(500).json({ error: 'Unable to load verified departments.' });
  }
});

// GET /api/departments/knowledge-base (Public verified reference snippets for Help page)
router.get('/knowledge-base', (req, res) => {
  return res.json({ topics: RTI_KNOWLEDGE_BASE });
});

module.exports = router;
