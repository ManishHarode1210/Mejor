const express = require('express');
const { db } = require('../config/db');
const { optionalAuth } = require('../middleware/auth');
const {
  getProviderStatus,
  generateRtiDraft,
  generateFirstAppealDraft,
  checkDraftQuality,
  improveQuery,
  recommendDepartments,
  answerRtiQuestion,
} = require('../services/llmService');
const { generatePdfBuffer, generateDocxBuffer, sanitizeFilename } = require('../services/exportService');

const router = express.Router();

// GET /api/ai/provider-status
router.get('/provider-status', (req, res) => {
  return res.json(getProviderStatus());
});

// POST /api/ai/generate-draft
router.post('/generate-draft', optionalAuth, async (req, res) => {
  const started = Date.now();
  const simulateError = req.headers['x-simulate-llm-error'] === 'true' || req.body.simulateError === true;
  const language = req.body.language === 'hi' ? 'hi' : 'en';
  const department = String(req.body.department || '').trim();
  const description = String(req.body.description || '').trim();

  // Required field validation (Test Case 3)
  const missingFields = [];
  if (!department) missingFields.push('department');
  if (description.length < 10) missingFields.push('description');
  if (missingFields.length > 0) {
    return res.status(400).json({
      error:
        language === 'hi'
          ? 'कृपया विभाग चुनें और अपनी जानकारी की आवश्यकता का कम से कम संक्षिप्त विवरण (10+ अक्षर) दर्ज करें।'
          : 'Please select or enter a department and describe the information you need (at least 10 characters).',
      missingFields,
      guidance:
        language === 'hi'
          ? 'स्पष्ट ड्राफ्ट के लिए स्थान, समयावधि और वांछित अभिलेख (जैसे कार्य आदेश, बिल, रिपोर्ट) का उल्लेख करें।'
          : 'For a clearer draft, mention the location, time period, and specific existing records (e.g., work order, bills, reports).',
    });
  }

  try {
    const result = await generateRtiDraft(
      {
        department,
        location: String(req.body.location || '').trim(),
        language,
        description,
        period: String(req.body.period || '').trim(),
        applicantName: String(req.body.applicantName || '').trim(),
        applicantAddress: String(req.body.applicantAddress || '').trim(),
        applicantEmail: String(req.body.applicantEmail || '').trim(),
        applicantPhone: String(req.body.applicantPhone || '').trim(),
        isBpl: Boolean(req.body.isBpl),
      },
      { simulateError }
    );

    await db.usageLogs.create({
      userId: req.user?.id || 'guest',
      action: 'generate_draft',
      provider: result.providerUsed,
      language,
      success: true,
      durationMs: Date.now() - started,
    });

    return res.json(result);
  } catch (err) {
    await db.usageLogs.create({
      userId: req.user?.id || 'guest',
      action: 'generate_draft',
      provider: getProviderStatus().activeProvider,
      language,
      success: false,
      durationMs: Date.now() - started,
      errorCode: err.code || 'LLM_ERROR',
    });

    return res.status(err.status || 503).json({
      error: err.message || 'AI service is temporarily unavailable. Your input is preserved — please retry.',
      code: err.code || 'LLM_UNAVAILABLE',
      retryable: true,
    });
  }
});

// POST /api/ai/improve-query
router.post('/improve-query', optionalAuth, async (req, res) => {
  const description = String(req.body.description || '').trim();
  const department = String(req.body.department || '').trim();
  const language = req.body.language === 'hi' ? 'hi' : 'en';

  if (description.length < 2) {
    return res.status(400).json({
      error: language === 'hi' ? 'कृपया पहले अपना प्रश्न या विवरण दर्ज करें।' : 'Please enter your request description first.',
    });
  }

  const result = improveQuery({ description, department, language });
  return res.json(result);
});

// POST /api/ai/quality-check
router.post('/quality-check', optionalAuth, async (req, res) => {
  const result = checkDraftQuality({
    draftText: String(req.body.draftText || ''),
    description: String(req.body.description || ''),
    department: String(req.body.department || ''),
    location: String(req.body.location || ''),
    period: String(req.body.period || ''),
    applicantName: String(req.body.applicantName || ''),
    applicantAddress: String(req.body.applicantAddress || ''),
    language: req.body.language === 'hi' ? 'hi' : 'en',
  });
  return res.json(result);
});

// POST /api/ai/recommend-department
router.post('/recommend-department', optionalAuth, async (req, res) => {
  try {
    const query = String(req.body.query || '').trim();
    const location = String(req.body.location || '').trim();
    const departments = await db.departments.findAll();
    const recommendations = recommendDepartments({ query, location, departments });

    return res.json({
      recommendations,
      note: 'Suggestions are matched against our verified department directory. Always verify official jurisdiction before submitting.',
    });
  } catch (err) {
    return res.status(500).json({ error: 'Unable to recommend departments right now.' });
  }
});

// POST /api/ai/first-appeal
router.post('/first-appeal', optionalAuth, async (req, res) => {
  const started = Date.now();
  const simulateError = req.headers['x-simulate-llm-error'] === 'true' || req.body.simulateError === true;
  const language = req.body.language === 'hi' ? 'hi' : 'en';
  const department = String(req.body.department || '').trim();

  if (!department) {
    return res.status(400).json({
      error:
        language === 'hi'
          ? 'प्रथम अपील ड्राफ्ट के लिए संबंधित विभाग / सार्वजनिक प्राधिकरण आवश्यक है।'
          : 'Please specify the concerned department / public authority for the First Appeal.',
    });
  }

  try {
    const result = await generateFirstAppealDraft(
      {
        department,
        location: String(req.body.location || '').trim(),
        language,
        originalRtiDate: String(req.body.originalRtiDate || '').trim(),
        acknowledgementNo: String(req.body.acknowledgementNo || '').trim(),
        pioResponseDate: String(req.body.pioResponseDate || '').trim(),
        appealReason: String(req.body.appealReason || '').trim(),
        originalRequestSummary: String(req.body.originalRequestSummary || '').trim(),
        applicantName: String(req.body.applicantName || '').trim(),
        applicantAddress: String(req.body.applicantAddress || '').trim(),
        applicantEmail: String(req.body.applicantEmail || '').trim(),
        applicantPhone: String(req.body.applicantPhone || '').trim(),
      },
      { simulateError }
    );

    await db.usageLogs.create({
      userId: req.user?.id || 'guest',
      action: 'first_appeal_draft',
      provider: result.providerUsed,
      language,
      success: true,
      durationMs: Date.now() - started,
    });

    return res.json(result);
  } catch (err) {
    return res.status(err.status || 503).json({
      error: err.message || 'AI service unavailable. Please retry.',
      code: err.code || 'LLM_UNAVAILABLE',
      retryable: true,
    });
  }
});

// POST /api/ai/chat
router.post('/chat', optionalAuth, async (req, res) => {
  const started = Date.now();
  const simulateError = req.headers['x-simulate-llm-error'] === 'true' || req.body.simulateError === true;
  const question = String(req.body.question || '').trim();
  const language = req.body.language === 'hi' ? 'hi' : 'en';

  if (question.length < 2) {
    return res.status(400).json({ error: 'Please type a question about the RTI process.' });
  }

  try {
    const reply = await answerRtiQuestion({ question, language }, { simulateError });

    // Persist chat history for authenticated users
    if (req.user) {
      await db.chatMessages.create({
        userId: req.user.id,
        role: 'user',
        language,
        content: question,
      });
      await db.chatMessages.create({
        userId: req.user.id,
        role: 'assistant',
        language,
        content: reply.answer,
        references: reply.references,
        providerUsed: reply.providerUsed,
      });
    }

    await db.usageLogs.create({
      userId: req.user?.id || 'guest',
      action: 'chatbot_query',
      provider: reply.providerUsed,
      language,
      success: true,
      durationMs: Date.now() - started,
    });

    return res.json(reply);
  } catch (err) {
    return res.status(err.status || 503).json({
      error: err.message || 'Chatbot unavailable. Please retry.',
      retryable: true,
    });
  }
});

// GET /api/ai/chat/history
router.get('/chat/history', optionalAuth, async (req, res) => {
  if (!req.user) {
    return res.json({ messages: [] });
  }
  const messages = await db.chatMessages.findAll({ userId: req.user.id }, { sort: { createdAt: 1 }, limit: 60 });
  return res.json({ messages });
});

// POST /api/ai/export-preview (Export the live edited draft directly without requiring save first)
router.post('/export-preview', optionalAuth, async (req, res) => {
  try {
    const format = String(req.body.format || 'pdf').toLowerCase();
    const draftText = String(req.body.draftText || '');
    const title = String(req.body.title || 'SMART RTI Draft').trim();
    const type = req.body.type === 'first_appeal' ? 'first_appeal' : 'rti';
    const language = req.body.language === 'hi' ? 'hi' : 'en';

    if (!draftText.trim()) {
      return res.status(400).json({ error: 'Draft text is empty. Generate or type your draft before exporting.' });
    }

    const baseName = sanitizeFilename(title);
    if (format === 'docx') {
      const buf = await generateDocxBuffer({ title, draftText, type });
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      res.setHeader('Content-Disposition', `attachment; filename="${baseName}.docx"`);
      return res.send(buf);
    }

    const buf = await generatePdfBuffer({ title, draftText, type, language });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${baseName}.pdf"`);
    return res.send(buf);
  } catch (err) {
    console.error('[AI] export-preview error:', err);
    return res.status(500).json({ error: 'Failed to export the draft document.' });
  }
});

module.exports = router;
