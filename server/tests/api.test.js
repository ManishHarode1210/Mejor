/**
 * Automated Functional Test Suite — SMART RTI
 * Directly verifies all 8 Functional Test Cases from Slide 9 of the presentation:
 *   TC1: Valid English input -> structured English draft
 *   TC2: Valid Hindi input -> structured Hindi draft
 *   TC3: Missing required fields -> validation guidance
 *   TC4: Vague request -> clarification questions
 *   TC5: Unsupported / oversized file -> reject safely with clear message
 *   TC6: LLM unavailable -> retryable error without crashing
 *   TC7: Unauthorized access -> block private application & admin data (401/403)
 *   TC8: Edited draft -> export latest reviewed version (PDF & DOCX)
 */
const assert = require('assert');
const { createApp } = require('../index');
const { connectDB } = require('../config/db');

async function runTests() {
  await connectDB();
  const app = createApp();
  const server = app.listen(0);
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}/api`;
  let passed = 0;

  async function test(name, fn) {
    try {
      await fn();
      passed += 1;
      console.log(`  PASS  ${name}`);
    } catch (err) {
      console.error(`  FAIL  ${name}`);
      console.error(`        ${err.message}`);
      server.close();
      process.exit(1);
    }
  }

  console.log('\nRunning SMART RTI Functional Test Suite (Slide 9)...\n');

  await test('Health check returns API + LLM status', async () => {
    const r = await fetch(`${base}/health`);
    assert.strictEqual(r.status, 200);
    const data = await r.json();
    assert.strictEqual(data.status, 'ok');
    assert.ok(data.llm.activeProvider);
  });

  await test('TC1: Valid English input -> structured English draft', async () => {
    const r = await fetch(`${base}/ai/generate-draft`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        department: 'Municipal Corporation / Nagar Nigam',
        location: 'Bhopal, MP',
        language: 'en',
        period: 'April 2025 to March 2026',
        description:
          'Please provide information about road repair work in my area, including the work order, contractor, dates and expenditure.',
        applicantName: 'Aarav Verma',
        applicantAddress: '12 Civil Lines, Bhopal',
      }),
    });
    assert.strictEqual(r.status, 200);
    const data = await r.json();
    assert.ok(data.draftText.includes('The Public Information Officer'));
    assert.ok(data.draftText.includes('RTI Act, 2005'));
    assert.ok(data.draftText.includes('work order'));
    assert.ok(data.quality.score >= 80, `Expected quality >= 80, got ${data.quality.score}`);
  });

  await test('TC2: Valid Hindi input -> structured Hindi draft', async () => {
    const r = await fetch(`${base}/ai/generate-draft`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        department: 'Municipal Corporation / Nagar Nigam',
        location: 'भोपाल, मध्य प्रदेश',
        language: 'hi',
        period: 'अप्रैल 2025 से मार्च 2026',
        description: 'कृपया मेरे वार्ड में सड़क मरम्मत कार्य, कार्य आदेश, ठेकेदार और व्यय की जानकारी प्रदान करें।',
        applicantName: 'आरव वर्मा',
        applicantAddress: '12 सिविल लाइन्स, भोपाल',
      }),
    });
    assert.strictEqual(r.status, 200);
    const data = await r.json();
    assert.ok(data.draftText.includes('लोक सूचना अधिकारी'));
    assert.ok(data.draftText.includes('सूचना का अधिकार अधिनियम, 2005'));
    assert.ok(data.draftText.includes('कार्य आदेश'));
  });

  await test('TC3: Missing required fields -> validation guidance', async () => {
    const r = await fetch(`${base}/ai/generate-draft`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ department: '', description: 'hi' }),
    });
    assert.strictEqual(r.status, 400);
    const data = await r.json();
    assert.ok(data.missingFields.includes('department'));
    assert.ok(data.missingFields.includes('description'));
    assert.ok(data.guidance);
  });

  await test('TC4: Vague request -> suggest clarification questions', async () => {
    const r = await fetch(`${base}/ai/improve-query`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ description: 'why road bad', language: 'en' }),
    });
    assert.strictEqual(r.status, 200);
    const data = await r.json();
    assert.strictEqual(data.isVague, true);
    assert.ok(data.clarificationQuestions.length >= 2);
    assert.ok(data.suggestedRecords.length >= 2);
  });

  await test('TC5a: Unsupported file type -> rejected safely (415)', async () => {
    const fd = new FormData();
    fd.append('file', new Blob(['fake exe bytes'], { type: 'application/octet-stream' }), 'malware.exe');
    const r = await fetch(`${base}/replies/analyze`, { method: 'POST', body: fd });
    assert.strictEqual(r.status, 415);
    const data = await r.json();
    assert.strictEqual(data.code, 'UNSUPPORTED_FILE_TYPE');
  });

  await test('TC5b: Oversized file -> rejected safely (413)', async () => {
    const bigBuf = Buffer.alloc(6 * 1024 * 1024, 'A');
    const fd = new FormData();
    fd.append('file', new Blob([bigBuf], { type: 'text/plain' }), 'huge.txt');
    const r = await fetch(`${base}/replies/analyze`, { method: 'POST', body: fd });
    assert.strictEqual(r.status, 413);
    const data = await r.json();
    assert.strictEqual(data.code, 'FILE_TOO_LARGE');
  });

  await test('TC6: LLM unavailable -> retryable error without crashing', async () => {
    const r = await fetch(`${base}/ai/generate-draft`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-simulate-llm-error': 'true',
      },
      body: JSON.stringify({
        department: 'Public Works Department (PWD)',
        description: 'Requesting tender and completion report for bridge repair work.',
      }),
    });
    assert.strictEqual(r.status, 503);
    const data = await r.json();
    assert.strictEqual(data.retryable, true);
    assert.strictEqual(data.code, 'LLM_UNAVAILABLE');
  });

  await test('TC7: Unauthorized access -> blocks private apps & admin routes', async () => {
    const r1 = await fetch(`${base}/applications`);
    assert.strictEqual(r1.status, 401);

    const r2 = await fetch(`${base}/admin/metrics`);
    assert.strictEqual(r2.status, 401);

    // Citizen token must get 403 on admin route
    const loginRes = await fetch(`${base}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'citizen@smartrti.demo', password: 'Citizen@123' }),
    });
    assert.strictEqual(loginRes.status, 200);
    const { token } = await loginRes.json();

    const r3 = await fetch(`${base}/admin/metrics`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.strictEqual(r3.status, 403);
  });

  await test('TC8: Edited draft -> saves and exports latest reviewed PDF & DOCX', async () => {
    const loginRes = await fetch(`${base}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'citizen@smartrti.demo', password: 'Citizen@123' }),
    });
    const { token } = await loginRes.json();

    const createRes = await fetch(`${base}/applications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        title: 'Test Road Repair RTI',
        department: 'Municipal Corporation / Nagar Nigam',
        draftText: 'Initial draft line.',
      }),
    });
    assert.strictEqual(createRes.status, 201);
    const { application } = await createRes.json();

    const editRes = await fetch(`${base}/applications/${application.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        draftText: 'To,\nThe Public Information Officer,\nEDITED UNIQUE MARKER 2026.\nPlease provide work order copies.',
        status: 'Reviewed & Ready',
      }),
    });
    assert.strictEqual(editRes.status, 200);

    const pdfRes = await fetch(`${base}/applications/${application.id}/export?format=pdf`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.strictEqual(pdfRes.status, 200);
    assert.ok(pdfRes.headers.get('content-type').includes('application/pdf'));
    const pdfBuf = Buffer.from(await pdfRes.arrayBuffer());
    assert.strictEqual(pdfBuf.slice(0, 4).toString(), '%PDF');

    const docxRes = await fetch(`${base}/applications/${application.id}/export?format=docx`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.strictEqual(docxRes.status, 200);
    assert.ok(docxRes.headers.get('content-type').includes('wordprocessingml'));
    const docxBuf = Buffer.from(await docxRes.arrayBuffer());
    assert.strictEqual(docxBuf.slice(0, 2).toString(), 'PK'); // ZIP header for DOCX

    // Clean up test draft
    await fetch(`${base}/applications/${application.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
  });

  await test('Reply Analyzer parses text reply and detects legal sections', async () => {
    const r = await fetch(`${base}/replies/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: 'Your RTI application dated 12/02/2026 is denied under Section 8(1)(j) as third-party personal information. You may file an appeal before the First Appellate Authority (FAA) under Section 19(1) within 30 days.',
        language: 'en',
      }),
    });
    assert.strictEqual(r.status, 200);
    const data = await r.json();
    assert.strictEqual(data.summary.recommendAppeal, true);
    assert.ok(data.summary.sectionsDetected.some((s) => s.term.includes('8(1)(j)')));
  });

  await test('Department Recommender & Admin metrics work properly', async () => {
    const recRes = await fetch(`${base}/ai/recommend-department`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: 'pothole road repair contractor', location: 'Bhopal' }),
    });
    assert.strictEqual(recRes.status, 200);
    const recData = await recRes.json();
    assert.ok(recData.recommendations.length >= 1);
    assert.ok(recData.recommendations[0].name.toLowerCase().includes('municipal'));

    const adminLogin = await fetch(`${base}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@smartrti.demo', password: 'Admin@123' }),
    });
    assert.strictEqual(adminLogin.status, 200);
    const { token } = await adminLogin.json();

    const metricsRes = await fetch(`${base}/admin/metrics`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.strictEqual(metricsRes.status, 200);
    const metrics = await metricsRes.json();
    assert.ok(metrics.totals.verifiedDepartments >= 8);
  });

  console.log(`\nAll ${passed} tests passed successfully!\n`);
  server.close();
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
