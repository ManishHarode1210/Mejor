/**
 * Provider-Independent LLM Adapter for SMART RTI
 * Supports: Gemini API | OpenAI API | Built-in SMART RTI Bilingual Engine
 * Keeps the application flexible if the LLM vendor changes (Slide 5 architecture).
 */
const config = require('../config/env');
const { RTI_KNOWLEDGE_BASE } = require('../data/seedData');

function resolveProvider() {
  if (config.llmProvider === 'gemini' && config.geminiApiKey) return 'gemini';
  if (config.llmProvider === 'openai' && config.openaiApiKey) return 'openai';
  if (config.llmProvider === 'builtin') return 'builtin';
  // auto
  if (config.geminiApiKey) return 'gemini';
  if (config.openaiApiKey) return 'openai';
  return 'builtin';
}

function getProviderStatus() {
  const active = resolveProvider();
  return {
    configuredMode: config.llmProvider,
    activeProvider: active,
    geminiConfigured: Boolean(config.geminiApiKey),
    openaiConfigured: Boolean(config.openaiApiKey),
    model:
      active === 'gemini'
        ? config.geminiModel
        : active === 'openai'
        ? config.openaiModel
        : 'smart-rti-builtin-v1',
  };
}

async function callExternalLLM({ systemPrompt, userPrompt, simulateError = false }) {
  if (simulateError) {
    const err = new Error('AI service is temporarily unavailable. Your input is preserved — please retry.');
    err.code = 'LLM_UNAVAILABLE';
    err.status = 503;
    throw err;
  }

  const provider = resolveProvider();
  if (provider === 'builtin') {
    return { text: null, provider: 'builtin' };
  }

  try {
    if (provider === 'gemini') {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        config.geminiModel
      )}:generateContent?key=${encodeURIComponent(config.geminiApiKey)}`;
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: { temperature: 0.3, maxOutputTokens: 1600 },
        }),
      });
      if (!resp.ok) {
        const msg = await resp.text();
        throw new Error(`Gemini API ${resp.status}: ${msg.slice(0, 200)}`);
      }
      const data = await resp.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (!text) throw new Error('Empty response from Gemini API.');
      return { text, provider: 'gemini' };
    }

    if (provider === 'openai') {
      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.openaiApiKey}`,
        },
        body: JSON.stringify({
          model: config.openaiModel,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          temperature: 0.3,
          max_tokens: 1600,
        }),
      });
      if (!resp.ok) {
        const msg = await resp.text();
        throw new Error(`OpenAI API ${resp.status}: ${msg.slice(0, 200)}`);
      }
      const data = await resp.json();
      const text = data?.choices?.[0]?.message?.content?.trim();
      if (!text) throw new Error('Empty response from OpenAI API.');
      return { text, provider: 'openai' };
    }
  } catch (err) {
    const wrapped = new Error(`External LLM (${provider}) failed: ${err.message}`);
    wrapped.code = 'LLM_UNAVAILABLE';
    wrapped.status = 503;
    throw wrapped;
  }

  return { text: null, provider: 'builtin' };
}

function buildRecordPoints(description = '', department = '', language = 'en') {
  const lower = `${description} ${department}`.toLowerCase();

  if (/(road|pothole|repair|street|bridge|drain|pwd|municipal|contractor|सड़क|मरम्मत|नाली|पुल)/.test(lower)) {
    return language === 'hi'
      ? [
          'स्वीकृत कार्य आदेश (Work Order) एवं प्रशासनिक स्वीकृति की प्रमाणित प्रति।',
          'कार्य करने वाले ठेकेदार / निष्पादन एजेंसी का नाम एवं विवरण।',
          'कार्य प्रारंभ करने की दर्ज तिथि एवं वर्तमान पूर्णता स्थिति।',
          'उक्त कार्य हेतु स्वीकृत एवं भुगतान किए गए बिलों तथा व्यय अभिलेखों की प्रतियां।',
          'निरीक्षण अथवा कार्य पूर्णता रिपोर्ट (Inspection / Completion Report) की प्रति, यदि उपलब्ध हो।',
        ]
      : [
          'Copy of the approved work order and administrative sanction.',
          'Name of the contractor / executing agency.',
          'Recorded start date and completion status.',
          'Copies of bills and expenditure records.',
          'Copy of the inspection or completion report, if available.',
        ];
  }

  if (/(scholarship|school|college|exam|marks|answer|university|education|छात्रवृत्ति|स्कूल|कॉलेज|परीक्षा|अंक)/.test(lower)) {
    return language === 'hi'
      ? [
          'मेरे आवेदन / प्रकरण की तिथि-वार कार्यवाही स्थिति (Action Taken Status)।',
          'संबंधित आदेश पत्रों, फाइल नोटिंग एवं अनुमोदन अभिलेखों की प्रमाणित प्रतियां।',
          'लागू नियमों / परिपत्र (Circular) की प्रति, जिसके आधार पर निर्णय लिया गया।',
          'यदि कोई राशि अथवा छात्रवृत्ति लंबित है, तो उसकी दर्ज कारण एवं भुगतान स्थिति।',
        ]
      : [
          'Date-wise processing status and action-taken record for the stated application/matter.',
          'Certified copies of relevant file notings, approval sheets, and official communications.',
          'Copy of the applicable circular, rule, or eligibility guideline on record.',
          'Recorded payment/disbursement status and any noted deficiency, if applicable.',
        ];
  }

  if (/(police|fir|complaint|investigation|पुलिस|शिकायत|एफआईआर|जांच)/.test(lower)) {
    return language === 'hi'
      ? [
          'लिखित शिकायत / आवेदन पर की गई कार्यवाही की रिपोर्ट (Action Taken Report)।',
          'शिकायत की डायरी / प्राप्ति संख्या और संबंधित जांच अधिकारी को प्रेषण की तिथि।',
          'वर्तमान स्थिति (क्या जांच लंबित है या निस्तारित) से संबंधित अभिलेख की प्रति।',
          'संबंधित पत्राचार अथवा आदेश की प्रमाणित प्रति (धारा 8 के प्रावधानों के अधीन)।',
        ]
      : [
          'Copy of the Action Taken Report (ATR) recorded on the written complaint/application.',
          'Diary/acknowledgement number and date on which the matter was assigned to the concerned officer.',
          'Recorded current status (pending/disposed) along with the date of latest action.',
          'Certified copies of official correspondence/orders issued on the complaint (subject to Section 8, RTI Act).',
        ];
  }

  if (/(electricity|power|bill|meter|transformer|outage|बिजली|बिल|मीटर|ट्रांसफार्मर)/.test(lower)) {
    return language === 'hi'
      ? [
          'उक्त अवधि के दौरान बिजली कटौती / फीडर ट्रिपिंग की लॉगबुक प्रविष्टियों की प्रति।',
          'मीटर जांच रिपोर्ट एवं बिल गणना शीट की प्रमाणित प्रति।',
          'ट्रांसफार्मर / लाइन मरम्मत कार्य आदेश एवं व्यय का विवरण।',
          'दर्ज शिकायत पर की गई कार्यवाही की तिथि-वार रिपोर्ट।',
        ]
      : [
          'Copies of logbook entries showing recorded power outages/feeder interruptions for the specified period.',
          'Copy of the meter testing report and billing calculation sheet on record.',
          'Details of repair/replacement work order and expenditure, if applicable.',
          'Date-wise action-taken report on the complaint registered for the matter.',
        ];
  }

  if (/(hospital|doctor|medicine|health|अस्पताल|दवा|डॉक्टर|स्वास्थ्य)/.test(lower)) {
    return language === 'hi'
      ? [
          'संबंधित अवधि में स्वीकृत बनाम उपलब्ध डॉक्टरों / कर्मचारियों की संख्या।',
          'आवश्यक दवाओं के स्टॉक एवं खरीद अभिलेखों का सार।',
          'उक्त शिकायत या प्रकरण पर की गई कार्यवाही की रिपोर्ट।',
        ]
      : [
          'Sanctioned strength versus available staff/doctors during the specified period.',
          'Recorded stock status and procurement summary of essential medicines/equipment.',
          'Copy of the action-taken report recorded on the stated grievance or incident.',
        ];
  }

  if (/(land|mutation|ration|certificate|tehsil|collector|ज़मीन|राशन|तहसील|प्रमाण पत्र)/.test(lower)) {
    return language === 'hi'
      ? [
          'उक्त आवेदन / नामांतरण प्रकरण की तिथि-वार फाइल मूवमेंट एवं वर्तमान स्थिति।',
          'संबंधित पटवारी / निरीक्षक की फील्ड जांच रिपोर्ट एवं आदेश पत्र की प्रमाणित प्रति।',
          'नागरिक चार्टर समय-सीमा के बाद लंबित होने के दर्ज कारणों (फाइल नोटिंग) की प्रति।',
        ]
      : [
          'Date-wise file movement history and recorded current status of the stated application.',
          'Certified copy of the field inquiry/verification report and order sheet on record.',
          'Copies of file notings showing recorded reasons for any pendency beyond the citizen charter timeline.',
        ];
  }

  // Generic crisp records template tailored around the user's description
  return language === 'hi'
    ? [
        'उक्त विषय से संबंधित आवेदन / प्रकरण पर की गई कार्यवाही की रिपोर्ट (Action Taken Report)।',
        'संबंधित आदेश पत्रों, परिपत्रों, अनुमोदन एवं फाइल नोटिंग की प्रमाणित प्रतियां।',
        'उक्त कार्य/मामले से संबंधित स्वीकृत बजट, बिल अथवा व्यय अभिलेख (यदि लागू हो)।',
        'संबंधित कार्यालय द्वारा दर्ज वर्तमान स्थिति एवं निस्तारण की संभावित समय-सीमा का अभिलेख।',
      ]
    : [
        'Copy of the Action Taken Report (ATR) and current recorded status relating to the stated matter.',
        'Certified copies of relevant official orders, sanctions, memos, and file notings on record.',
        'Copies of approved budget, bills, or expenditure records, wherever applicable.',
        'Copy of the applicable rules, guidelines, or citizen charter timeline governing this matter.',
      ];
}

function buildStructuredDraftFallback({
  department,
  location,
  language,
  description,
  period,
  applicantName,
  applicantAddress,
  applicantEmail,
  applicantPhone,
  isBpl,
}) {
  const today = new Date().toISOString().slice(0, 10);
  const deptLine = department || (language === 'hi' ? '[संबंधित सार्वजनिक प्राधिकरण / विभाग]' : '[Concerned Public Authority / Department]');
  const locLine = location || (language === 'hi' ? '[शहर / ज़िला / राज्य]' : '[City / District / State]');
  const periodText = period || (language === 'hi' ? '[समयावधि दर्ज करें]' : '[period]');
  const nameText = applicantName || (language === 'hi' ? '[आवेदक का नाम]' : '[Applicant Name]');
  const addrText = applicantAddress || (language === 'hi' ? '[पता]' : '[Address]');
  const points = buildRecordPoints(description, department, language);
  const numberedPoints = points.map((p, idx) => `${idx + 1}. ${p}`).join('\n');

  const contactBits = [applicantEmail, applicantPhone].filter(Boolean).join(' | ');

  if (language === 'hi') {
    const feeLine = isBpl
      ? 'मैं गरीबी रेखा से नीचे (BPL) श्रेणी से संबंधित हूं और शुल्क छूट हेतु वैध प्रमाण पत्र संलग्न कर रहा/रही हूं।'
      : 'मैं निर्धारित आवेदन शुल्क ₹10/- आधिकारिक भुगतान माध्यम से संलग्न कर रहा/रही हूं।';

    return `सेवा में,
लोक सूचना अधिकारी (PIO),
${deptLine},
${locLine}

विषय: सूचना का अधिकार अधिनियम, 2005 की धारा 6(1) के अंतर्गत सूचना हेतु आवेदन।

महोदय/महोदया,

मैं भारत का/की नागरिक हूं और सूचना का अधिकार अधिनियम, 2005 के अंतर्गत "${description.trim()}" के संबंध में समयावधि ${periodText} के निम्नलिखित अभिलेखों की प्रमाणित प्रतियां प्राप्त करने का अनुरोध करता/करती हूं:

${numberedPoints}

${feeLine}

कृपया सूचना का अधिकार अधिनियम, 2005 की धारा 7(1) के अनुसार 30 दिनों के भीतर मांगी गई सूचना उपलब्ध कराई जाए। यदि इस आवेदन का कोई भाग किसी अन्य सार्वजनिक प्राधिकरण से संबंधित है, तो कृपया उसे धारा 6(3) के अंतर्गत 5 दिनों के भीतर संबंधित लोक सूचना अधिकारी को स्थानांतरित कर मुझे सूचित करें।

भवदीय,

${nameText}
${addrText}${contactBits ? `\n${contactBits}` : ''}
दिनांक: ${today}`;
  }

  const feeLine = isBpl
    ? 'I belong to the Below Poverty Line (BPL) category and enclose a copy of valid BPL proof for fee exemption under Section 7(5) of the RTI Act, 2005.'
    : 'I enclose the prescribed application fee of Rs. 10/- through the official payment mode.';

  return `To,
The Public Information Officer,
${deptLine},
${locLine}

Subject: Request for information under the RTI Act, 2005

Sir/Madam,

I am a citizen of India and request the following existing records under Section 6(1) of the Right to Information Act, 2005 relating to: "${description.trim()}" during ${periodText}:

${numberedPoints}

${feeLine}

Please provide the requested information within 30 days as mandated under Section 7(1) of the RTI Act, 2005. If any part of this request pertains to another public authority, kindly transfer it under Section 6(3) within 5 days and intimate me in writing.

Yours faithfully,

${nameText} • ${addrText} • ${today}${contactBits ? `\nContact: ${contactBits}` : ''}`;
}

function checkDraftQuality({
  draftText = '',
  description = '',
  department = '',
  location = '',
  period = '',
  applicantName = '',
  applicantAddress = '',
  language = 'en',
}) {
  const combined = `${description} ${draftText}`.toLowerCase();
  const isHi = language === 'hi';

  const hasAddressee =
    /public information officer|pio|cpio|लोक सूचना अधिकारी|first appellate authority|प्रथम अपीलीय अधिकारी/.test(
      draftText.toLowerCase()
    );
  const hasActRef = /rti act|right to information|सूचना का अधिकार/.test(draftText.toLowerCase());
  const hasDepartment = Boolean(department && department.trim().length > 2) && !/\[.*department.*\]/i.test(draftText);
  const hasSpecificPoints = (draftText.match(/^\s*\d+\./gm) || []).length >= 2;
  const hasPeriod =
    Boolean(period && period.trim().length > 2) ||
    /(20\d{2}|january|february|march|april|may|june|july|august|september|october|november|december|last \d+|पिछले|माह|वर्ष)/i.test(
      combined
    );
  const hasApplicant =
    Boolean(applicantName && applicantName.trim().length >= 2) &&
    Boolean(applicantAddress && applicantAddress.trim().length >= 4);
  const hasFeeOrTransfer = /fee|rs\.?\s*10|bpl|6\(3\)|शुल्क|बीपीएल|स्थानांतरित/.test(draftText.toLowerCase());
  const avoidsOpinionWhy = !/^\s*(why |क्यों |please explain why)/i.test(description.trim()) &&
    !/\b(why did|why was|why is|why not|क्यों नहीं|क्यों किया)\b/i.test(description.trim());
  const hasSufficientDetail = description.trim().length >= 25 || draftText.trim().length >= 250;

  const checks = [
    {
      id: 'addressee',
      label: isHi ? 'लोक सूचना अधिकारी (PIO) को औपचारिक संबोधन' : 'Formal addressee (PIO / CPIO / FAA)',
      passed: hasAddressee,
      tip: isHi ? 'शीर्ष पर संबंधित लोक सूचना अधिकारी का पदनाम शामिल करें।' : 'Address the application clearly to the Public Information Officer (PIO).',
    },
    {
      id: 'act',
      label: isHi ? 'आरटीआई अधिनियम, 2005 का स्पष्ट उल्लेख' : 'References RTI Act, 2005',
      passed: hasActRef,
      tip: isHi ? 'विषय में सूचना का अधिकार अधिनियम, 2005 का उल्लेख करें।' : 'Mention "RTI Act, 2005" in the subject line.',
    },
    {
      id: 'department',
      label: isHi ? 'विभाग / सार्वजनिक प्राधिकरण का नाम' : 'Specific department / public authority specified',
      passed: hasDepartment,
      tip: isHi ? 'संबंधित विभाग चुनें या दर्ज करें।' : 'Select or specify the exact public authority holding the record.',
    },
    {
      id: 'points',
      label: isHi ? 'स्पष्ट क्रमांकित अभिलेख बिंदु (≥2)' : 'Structured numbered record requests (≥2 points)',
      passed: hasSpecificPoints,
      tip: isHi ? 'मांगी गई जानकारी को क्रमांकित बिंदुओं में लिखें।' : 'Break your request into numbered items asking for specific records.',
    },
    {
      id: 'period',
      label: isHi ? 'समयावधि / वर्ष का उल्लेख' : 'Time period / date range stated',
      passed: hasPeriod,
      tip: isHi ? 'कृपया वर्ष या समयावधि (जैसे अप्रैल 2025 – मार्च 2026) जोड़ें।' : 'Add a specific date range or financial year to avoid broad/vague rejection.',
    },
    {
      id: 'non_opinion',
      label: isHi ? '"क्यों" या राय के बजाय मौजूदा अभिलेख मांगे गए हैं' : 'Requests existing records (avoids "why" / opinions)',
      passed: avoidsOpinionWhy,
      tip: isHi
        ? 'आरटीआई में "क्यों" पूछने के बजाय आदेश पत्र या फाइल नोटिंग की प्रति मांगें।'
        : 'Avoid asking "why" or for opinions. Rephrase as requests for file notings, orders, or reports.',
    },
    {
      id: 'detail',
      label: isHi ? 'पर्याप्त संदर्भ और विवरण' : 'Sufficient context & clarity',
      passed: hasSufficientDetail,
      tip: isHi ? 'सड़क/वार्ड/आवेदन संख्या या स्थान जोड़ें।' : 'Include street/ward, file/application number, or location for faster retrieval.',
    },
    {
      id: 'applicant',
      label: isHi ? 'आवेदक का नाम और पता दर्ज है' : 'Applicant name & address included',
      passed: hasApplicant,
      tip: isHi ? 'सबमिट करने से पहले [आवेदक का नाम] और [पता] भरें।' : 'Fill in your name and postal address so the PIO can send the reply.',
    },
    {
      id: 'fee_transfer',
      label: isHi ? 'शुल्क एवं धारा 6(3) स्थानांतरण पंक्ति' : 'Fee & Section 6(3) transfer clause',
      passed: hasFeeOrTransfer,
      tip: isHi ? '₹10 शुल्क (या BPL छूट) और धारा 6(3) का उल्लेख जोड़ें।' : 'Include the Rs. 10 fee / BPL exemption note and Section 6(3) transfer clause.',
    },
  ];

  const passedCount = checks.filter((c) => c.passed).length;
  const score = Math.round((passedCount / checks.length) * 100);
  const grade = score >= 85 ? 'Excellent' : score >= 65 ? 'Good' : score >= 45 ? 'Needs Refinement' : 'Incomplete';

  return {
    score,
    grade,
    passedCount,
    totalChecks: checks.length,
    checks,
    missingLocation: !location || !location.trim(),
  };
}

function improveQuery({ description = '', department = '', language = 'en' }) {
  const trimmed = description.trim();
  const isHi = language === 'hi';
  const words = trimmed.split(/\s+/).filter(Boolean);
  const lower = trimmed.toLowerCase();

  const isVague =
    words.length < 7 ||
    /^(info|information|details|help|tell me|road|water|police|school|corruption|problem|issue|जानकारी|मदद|सड़क|समस्या)\b/i.test(
      trimmed
    );

  const asksWhy = /\b(why|reason|who is responsible|opinion|explain|क्यों|जिम्मेदार)\b/i.test(lower);
  const hasDate = /(20\d{2}|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|month|year|पिछले|वर्ष|महीने|से)/i.test(lower);
  const hasLocation = /(ward|street|area|road|colony|city|district|village|block|tehsil|sector|वार्ड|इलाके|सड़क|शहर|गांव|ज़िला)/i.test(lower);

  const clarificationQuestions = [];
  if (!hasLocation) {
    clarificationQuestions.push(
      isHi
        ? 'यह मामला किस सटीक स्थान (वार्ड, गली/सड़क, गांव, ज़िला या संस्था) से संबंधित है?'
        : 'Which exact location (street/ward, village, office, or institution) does this request concern?'
    );
  }
  if (!hasDate) {
    clarificationQuestions.push(
      isHi
        ? 'आप किस समयावधि (जैसे पिछले 1 वर्ष या अप्रैल 2025 से मार्च 2026) के अभिलेख चाहते हैं?'
        : 'What specific time period or financial year should the records cover (e.g., April 2025 to March 2026)?'
    );
  }
  if (isVague) {
    clarificationQuestions.push(
      isHi
        ? 'आपको किन विशिष्ट दस्तावेज़ों की प्रति चाहिए (जैसे कार्य आदेश, बिल, निरीक्षण रिपोर्ट, शिकायत की स्थिति)?'
        : 'Which specific existing records do you need copies of (e.g., work order, bills, inspection report, action-taken status)?'
    );
  }
  if (asksWhy) {
    clarificationQuestions.push(
      isHi
        ? 'आरटीआई अधिनियम "क्यों" या राय के बजाय मौजूदा अभिलेखों की जानकारी देता है — क्या आप कारणों के लिए संबंधित फाइल नोटिंग या आदेश पत्र मांगना चाहेंगे?'
        : 'RTI seeks existing records rather than "why" or opinions — would you like to ask for the recorded file notings and orders instead?'
    );
  }

  const suggestedRecords = buildRecordPoints(trimmed, department, language);

  let improvedText = trimmed;
  if (isHi) {
    if (isVague || asksWhy || !hasDate) {
      improvedText = `${trimmed.replace(/क्यों\s*/g, '')} — कृपया संबंधित अवधि [प्रारंभ तिथि से अंतिम तिथि] के लिए स्वीकृत आदेश, कार्यवाही रिपोर्ट (ATR), व्यय/बिल अभिलेख एवं फाइल नोटिंग की प्रमाणित प्रतियां प्रदान करें।`;
    }
  } else if (isVague || asksWhy || !hasDate) {
    const cleaned = trimmed
      .replace(/^why\s+(was|is|did|are)\s+/i, 'Please provide copies of records and file notings regarding ')
      .replace(/\?+$/, '');
    improvedText = `${cleaned}${!hasLocation ? ' in [Area/Ward/Office]' : ''}${
      !hasDate ? ' during [Start Date to End Date]' : ''
    }, including the approved order, responsible agency/officer record, current status, and expenditure/action-taken documents.`;
  }

  return {
    isVague: isVague || asksWhy || !hasDate,
    asksWhy,
    clarificationQuestions,
    suggestedRecords,
    improvedDescription: improvedText,
    note: isHi
      ? 'ये सुझाव स्पष्टता बढ़ाने के लिए एआई द्वारा सुझाए गए हैं; कृपया सबमिट करने से पहले अपने विवरण की पुष्टि करें।'
      : 'AI-suggested framing tips to make your request specific under Section 2(f) of the RTI Act, 2005. Please review before using.',
  };
}

function recommendDepartments({ query = '', location = '', departments = [] }) {
  const tokens = `${query} ${location}`
    .toLowerCase()
    .split(/[^a-z0-9\u0900-\u097F]+/)
    .filter((t) => t.length >= 2);

  if (!tokens.length) {
    return departments.slice(0, 3).map((d) => ({ ...d, matchScore: 0, matchedKeywords: [] }));
  }

  const scored = departments
    .map((dept) => {
      const hay = `${dept.name} ${dept.category} ${dept.jurisdiction} ${(dept.topics || []).join(' ')}`.toLowerCase();
      const matchedKeywords = [];
      let score = 0;
      for (const topic of dept.topics || []) {
        const tl = topic.toLowerCase();
        if (`${query} ${location}`.toLowerCase().includes(tl)) {
          score += 3;
          matchedKeywords.push(topic);
        }
      }
      for (const token of tokens) {
        if (hay.includes(token) && !matchedKeywords.includes(token)) {
          score += 1;
          matchedKeywords.push(token);
        }
      }
      return {
        ...dept,
        matchScore: score,
        matchedKeywords: matchedKeywords.slice(0, 6),
      };
    })
    .filter((d) => d.matchScore > 0)
    .sort((a, b) => b.matchScore - a.matchScore);

  return scored.slice(0, 4);
}

async function generateRtiDraft(payload, options = {}) {
  const provider = resolveProvider();
  if (options.simulateError) {
    const err = new Error('AI draft service is temporarily unavailable. Your input is preserved — please retry.');
    err.code = 'LLM_UNAVAILABLE';
    err.status = 503;
    throw err;
  }

  let draftText = null;
  let providerUsed = 'builtin';

  if (provider !== 'builtin') {
    const systemPrompt =
      payload.language === 'hi'
        ? 'आप एक सटीक भारतीय आरटीआई (RTI Act, 2005) ड्राफ्टिंग सहायक हैं। केवल मौजूदा अभिलेखों की मांग करने वाला औपचारिक हिंदी आरटीआई आवेदन तैयार करें। काल्पनिक तथ्य या कानूनी सलाह न जोड़ें।'
        : 'You are a precise Indian RTI Act, 2005 drafting assistant. Generate a formal, structured RTI application draft requesting specific existing records under Section 6(1). Do not fabricate facts or claim to provide official legal advice.';
    const userPrompt = `Language: ${payload.language === 'hi' ? 'Hindi (Devanagari)' : 'English'}
Department: ${payload.department}
Location: ${payload.location || '[City/State]'}
Period: ${payload.period || '[Period]'}
Applicant Name: ${payload.applicantName || '[Applicant Name]'}
Applicant Address: ${payload.applicantAddress || '[Address]'}
Email/Phone: ${[payload.applicantEmail, payload.applicantPhone].filter(Boolean).join(', ') || 'Not provided'}
BPL Exemption: ${payload.isBpl ? 'Yes' : 'No'}
Citizen Description: ${payload.description}

Return only the clean, editable RTI application letter with numbered record points, Rs. 10 fee note (or BPL exemption), 30-day Section 7(1) timeline, and Section 6(3) transfer line.`;

    const res = await callExternalLLM({ systemPrompt, userPrompt, simulateError: options.simulateError });
    if (res.text) {
      draftText = res.text;
      providerUsed = res.provider;
    }
  }

  if (!draftText) {
    draftText = buildStructuredDraftFallback(payload);
    providerUsed = 'builtin';
  }

  const quality = checkDraftQuality({ ...payload, draftText });
  const suggestions = improveQuery(payload);

  return {
    draftText,
    providerUsed,
    quality,
    suggestions,
    disclaimer:
      payload.language === 'hi'
        ? 'एआई-जनित ड्राफ्ट केवल मार्गदर्शन के लिए है। कृपया सबमिट करने से पहले सभी विवरणों की समीक्षा और संपादन करें।'
        : 'AI-assisted draft for guidance and drafting only. Review and edit carefully before submitting through the official channel.',
  };
}

async function generateFirstAppealDraft(payload, options = {}) {
  if (options.simulateError) {
    const err = new Error('AI service is temporarily unavailable. Your input is preserved — please retry.');
    err.code = 'LLM_UNAVAILABLE';
    err.status = 503;
    throw err;
  }

  const today = new Date().toISOString().slice(0, 10);
  const {
    department = '[Concerned Public Authority]',
    location = '[City / State]',
    language = 'en',
    originalRtiDate = '[Original RTI Filing Date]',
    acknowledgementNo = '[Acknowledgement / Postal Receipt No.]',
    pioResponseDate = '',
    appealReason = 'No response received within the statutory period of 30 days (Deemed Refusal under Section 7(2)).',
    originalRequestSummary = '[Summary of information originally sought]',
    applicantName = '[Applicant Name]',
    applicantAddress = '[Address]',
    applicantEmail = '',
    applicantPhone = '',
  } = payload;

  const provider = resolveProvider();
  let draftText = null;
  let providerUsed = 'builtin';

  if (provider !== 'builtin') {
    const systemPrompt =
      'You are an Indian RTI Act, 2005 First Appeal drafting assistant under Section 19(1). Produce a concise, respectful, editable First Appeal draft. No legal advice claims or fabricated facts.';
    const userPrompt = `Language: ${language === 'hi' ? 'Hindi (Devanagari)' : 'English'}
Department: ${department}
Location: ${location}
Original RTI Date: ${originalRtiDate}
Acknowledgement No: ${acknowledgementNo}
PIO Response Date: ${pioResponseDate || 'No response received'}
Ground/Reason for Appeal: ${appealReason}
Original Information Sought: ${originalRequestSummary}
Appellant Name: ${applicantName}
Appellant Address: ${applicantAddress}
Contact: ${[applicantEmail, applicantPhone].filter(Boolean).join(', ') || 'Not provided'}
Today: ${today}`;
    const res = await callExternalLLM({ systemPrompt, userPrompt });
    if (res.text) {
      draftText = res.text;
      providerUsed = res.provider;
    }
  }

  if (!draftText) {
    const contact = [applicantEmail, applicantPhone].filter(Boolean).join(' | ');
    if (language === 'hi') {
      draftText = `सेवा में,
प्रथम अपीलीय अधिकारी (First Appellate Authority),
${department},
${location}

विषय: सूचना का अधिकार अधिनियम, 2005 की धारा 19(1) के अंतर्गत प्रथम अपील।

महोदय/महोदया,

मैं नीचे दिए गए विवरण के अनुसार धारा 19(1) के अंतर्गत यह प्रथम अपील प्रस्तुत कर रहा/रही हूं:

1. मूल आरटीआई आवेदन की तिथि: ${originalRtiDate}
2. आवेदन / रसीद संख्या: ${acknowledgementNo}
3. लोक सूचना अधिकारी (PIO) के उत्तर की तिथि: ${pioResponseDate || '30 दिनों की अवधि में कोई उत्तर प्राप्त नहीं हुआ'}
4. मूल रूप से मांगी गई सूचना का सार: ${originalRequestSummary}
5. अपील का आधार / कारण: ${appealReason}

प्रार्थना (Relief Sought):
अतः आपसे विनम्र निवेदन है कि लोक सूचना अधिकारी को निर्देशित किया जाए कि वे मूल आरटीआई आवेदन में मांगी गई संपूर्ण एवं प्रमाणित सूचना निःशुल्क (यदि धारा 7(6) लागू हो) शीघ्र उपलब्ध कराएं और इस अपील के निस्तारण का लिखित आदेश प्रदान करें।

संलग्नक:
1. मूल आरटीआई आवेदन एवं शुल्क रसीद की प्रति।
2. लोक सूचना अधिकारी का उत्तर (यदि प्राप्त हुआ हो)।

भवदीय,

${applicantName}
${applicantAddress}${contact ? `\n${contact}` : ''}
दिनांक: ${today}`;
    } else {
      draftText = `To,
The First Appellate Authority (FAA),
${department},
${location}

Subject: First Appeal under Section 19(1) of the Right to Information Act, 2005

Sir/Madam,

I respectfully submit this First Appeal under Section 19(1) of the RTI Act, 2005 with the following particulars:

1. Name & Address of the Appellant: ${applicantName}, ${applicantAddress}
2. Concerned Public Authority / PIO: ${department}, ${location}
3. Date of Original RTI Application: ${originalRtiDate}
4. Acknowledgement / Postal Receipt No.: ${acknowledgementNo}
5. Date of PIO Response (if any): ${pioResponseDate || 'No response received within 30 days'}
6. Brief Summary of Information Sought: ${originalRequestSummary}
7. Ground / Reason for First Appeal: ${appealReason}

Relief Sought:
I kindly request the First Appellate Authority to direct the concerned Public Information Officer to furnish the complete, point-wise certified information as sought in the original RTI application (free of charge under Section 7(6), where the 30-day deadline has elapsed) and pass a speaking order on this appeal.

Enclosures:
1. Copy of the original RTI application and fee receipt / acknowledgement.
2. Copy of the PIO response received, if any.

Yours faithfully,

${applicantName}
${applicantAddress}${contact ? `\nContact: ${contact}` : ''}
Date: ${today}`;
    }
  }

  return {
    draftText,
    providerUsed,
    disclaimer:
      language === 'hi'
        ? 'प्रथम अपील ड्राफ्ट केवल मार्गदर्शन के लिए है। कृपया संलग्नक जांचकर आधिकारिक माध्यम से भेजें।'
        : 'Draft only — verify dates, acknowledgement numbers, and enclosures before filing with the First Appellate Authority.',
  };
}

async function answerRtiQuestion({ question = '', language = 'en' }, options = {}) {
  if (options.simulateError) {
    const err = new Error('AI chatbot is temporarily unavailable. Please retry.');
    err.code = 'LLM_UNAVAILABLE';
    err.status = 503;
    throw err;
  }

  const lower = question.toLowerCase();
  const matched = RTI_KNOWLEDGE_BASE.map((item) => {
    const score = item.keywords.reduce((acc, kw) => (lower.includes(kw.toLowerCase()) ? acc + 1 : acc), 0);
    return { item, score };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2);

  const references = matched.map((m) => m.item.reference);
  const provider = resolveProvider();

  if (provider !== 'builtin') {
    const contextText = matched.map((m) => `${m.item.title} (${m.item.reference}): ${m.item.answer}`).join('\n\n');
    const systemPrompt =
      'You are the SMART RTI Chatbot. Answer RTI Act, 2005 process questions concisely using the verified reference material provided. Clearly note that this is general guidance, not formal legal advice. Respond in the requested language.';
    const userPrompt = `Language: ${language === 'hi' ? 'Hindi' : 'English'}\nVerified Reference:\n${
      contextText || 'General RTI Act, 2005 framework.'
    }\n\nCitizen Question: ${question}`;
    const res = await callExternalLLM({ systemPrompt, userPrompt });
    if (res.text) {
      return {
        answer: res.text,
        references: references.length ? references : ['RTI Act, 2005 (General Process Guidance)'],
        providerUsed: res.provider,
      };
    }
  }

  if (matched.length > 0) {
    const combinedAnswer = matched
      .map((m) => `**${m.item.title}**\n${m.item.answer}`)
      .join('\n\n');
    const suffix =
      language === 'hi'
        ? '\n\n*(नोट: यह सत्यापित आरटीआई अधिनियम, 2005 संदर्भ सामग्री पर आधारित मार्गदर्शन है, औपचारिक कानूनी सलाह नहीं।)*'
        : '\n\n*(Note: Based on verified RTI Act, 2005 reference material. General guidance only, not formal legal advice.)*';
    return {
      answer: `${combinedAnswer}${suffix}`,
      references,
      providerUsed: 'builtin',
    };
  }

  return {
    answer:
      language === 'hi'
        ? 'मैं आरटीआई अधिनियम, 2005 की प्रक्रिया से जुड़े प्रश्नों में आपकी सहायता कर सकता हूं — जैसे आवेदन शुल्क (₹10 व BPL छूट), 30 दिन की समय-सीमा, 48 घंटे जीवन/स्वतंत्रता नियम, धारा 8 की छूट, धारा 6(3) स्थानांतरण, या प्रथम/द्वितीय अपील। कृपया अपना प्रश्न थोड़ा स्पष्ट करें या ड्राफ्ट तैयार करने के लिए "Create RTI" खोलें।'
        : 'I can help with RTI Act, 2005 process questions using verified reference material — try asking about **application fees & BPL exemption**, **30-day / 48-hour timelines**, **what records you can ask for (Section 2(f))**, **exemptions (Section 8)**, **transfer to another authority (Section 6(3))**, **how to file online/offline**, or **First & Second Appeals (Section 19)**.',
    references: ['RTI Act, 2005 (Verified Reference Guide)'],
    providerUsed: 'builtin',
  };
}

function detectLegalSections(text = '') {
  const glossary = [
    {
      regex: /8\s*\(\s*1\s*\)\s*\(\s*j\s*\)/i,
      term: 'Section 8(1)(j)',
      explanation: 'Personal information exemption: applies only if info has no relation to public activity/interest or causes unwarranted invasion of privacy.',
      category: 'exemption',
    },
    {
      regex: /8\s*\(\s*1\s*\)\s*\(\s*h\s*\)/i,
      term: 'Section 8(1)(h)',
      explanation: 'Ongoing investigation exemption: PIO must show how disclosure would impede investigation/prosecution.',
      category: 'exemption',
    },
    {
      regex: /8\s*\(\s*1\s*\)\s*\(\s*d\s*\)/i,
      term: 'Section 8(1)(d)',
      explanation: 'Commercial confidence / trade secret exemption unless larger public interest warrants disclosure.',
      category: 'exemption',
    },
    {
      regex: /8\s*\(\s*1\s*\)\s*\(\s*g\s*\)/i,
      term: 'Section 8(1)(g)',
      explanation: 'Safety exemption: information that would endanger life or physical safety of any person.',
      category: 'exemption',
    },
    {
      regex: /2\s*\(\s*f\s*\)/i,
      term: 'Section 2(f)',
      explanation: 'Defines "information" as existing material in any form (records, memos, orders, logbooks, electronic data).',
      category: 'definition',
    },
    {
      regex: /6\s*\(\s*3\s*\)/i,
      term: 'Section 6(3)',
      explanation: 'Transfer clause: PIO transferred your RTI to another public authority that holds the records (must happen within 5 days).',
      category: 'transfer',
    },
    {
      regex: /7\s*\(\s*3\s*\)/i,
      term: 'Section 7(3)',
      explanation: 'Additional copying fee notice: PIO asks for extra document copying charges (typically ₹2/page) before supplying records.',
      category: 'fee',
    },
    {
      regex: /section\s*11|third[\s-]party/i,
      term: 'Section 11 (Third-Party)',
      explanation: 'Notice sent to a third party before releasing information related to them; extends timeline up to 40 days.',
      category: 'third_party',
    },
    {
      regex: /19\s*\(\s*1\s*\)|first appellate authority|faa/i,
      term: 'Section 19(1) (FAA)',
      explanation: 'Details of the First Appellate Authority where you can appeal within 30 days if dissatisfied with this reply.',
      category: 'appeal',
    },
  ];

  return glossary.filter((g) => g.regex.test(text)).map(({ term, explanation, category }) => ({
    term,
    explanation,
    category,
  }));
}

async function summarizeGovernmentReply({ text = '', language = 'en' }, options = {}) {
  if (options.simulateError) {
    const err = new Error('AI analyzer is temporarily unavailable. Your text is preserved — please retry.');
    err.code = 'LLM_UNAVAILABLE';
    err.status = 503;
    throw err;
  }

  const lower = text.toLowerCase();
  const sectionsDetected = detectLegalSections(text);
  const datesFound = text.match(/\b\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}\b|\b\d{4}-\d{2}-\d{2}\b/g) || [];
  const amountsFound = text.match(/(?:rs\.?|inr|₹)\s*[\d,]+(?:\.\d{1,2})?/gi) || [];

  let outcomeType = 'Informational / Reply Received';
  let recommendAppeal = false;

  if (/transferred|section 6\(3\)|6\(3\)/i.test(lower)) {
    outcomeType = 'Transferred (Section 6(3))';
  } else if (/denied|rejected|exempt|refused|cannot be provided|not permissible|8\(1\)/i.test(lower)) {
    outcomeType = 'Denied / Exemption Cited';
    recommendAppeal = true;
  } else if (/further fee|additional fee|deposit rs|section 7\(3\)|copying fee/i.test(lower)) {
    outcomeType = 'Additional Fee Requested (Section 7(3))';
  } else if (/partial|enclosed|not available|not held|no such record/i.test(lower)) {
    outcomeType = 'Partial / Records Not Held';
    recommendAppeal = /not available|incomplete|missing/i.test(lower);
  } else if (/enclosed|attached|information is as under|hereby provided/i.test(lower)) {
    outcomeType = 'Information Provided';
  }

  const sentences = text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.?!।])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 20);
  const keyHighlights = sentences.slice(0, 4);

  const recommendedActions = [];
  if (outcomeType === 'Transferred (Section 6(3))') {
    recommendedActions.push('Note the new department name and start tracking a fresh 30-day reply window from transfer receipt.');
    recommendedActions.push('Keep a copy of the transfer memo as proof.');
  } else if (outcomeType === 'Additional Fee Requested (Section 7(3))') {
    recommendedActions.push('Verify the page count calculation (standard Central rate is ₹2 per A4/A3 page).');
    recommendedActions.push('Pay through the prescribed mode (online/IPO/DD) to receive the documents promptly.');
  } else if (recommendAppeal) {
    recommendedActions.push('Review the cited exemption — under Section 8, the PIO must justify how the exemption applies.');
    recommendedActions.push('Consider filing a First Appeal under Section 19(1) within 30 days using SMART RTI’s First Appeal Helper.');
  } else {
    recommendedActions.push('Check whether every numbered point from your original RTI application has been answered.');
    recommendedActions.push('If any point is incomplete or vague, prepare a First Appeal within 30 days of receiving the reply.');
  }

  let plainSummary =
    keyHighlights.length > 0
      ? keyHighlights.slice(0, 2).join(' ')
      : `The uploaded reply appears to fall under "${outcomeType}". Please review the full extracted text below carefully.`;
  let providerUsed = 'builtin';

  const provider = resolveProvider();
  if (provider !== 'builtin') {
    const res = await callExternalLLM({
      systemPrompt:
        'You summarize Indian government RTI replies in plain, neutral citizen-friendly language (2–4 sentences). Highlight outcome, any cited exemptions/fees/transfers, and whether records were provided. No legal advice claims.',
      userPrompt: `Language: ${language === 'hi' ? 'Hindi' : 'English'}\nRTI Reply Text:\n${text.slice(0, 6000)}`,
    });
    if (res.text) {
      plainSummary = res.text;
      providerUsed = res.provider;
    }
  }

  return {
    outcomeType,
    plainSummary,
    keyHighlights,
    sectionsDetected,
    datesFound: [...new Set(datesFound)].slice(0, 6),
    amountsFound: [...new Set(amountsFound)].slice(0, 6),
    recommendAppeal,
    recommendedActions,
    providerUsed,
    disclaimer:
      'AI-assisted summary for easier reading only. Always verify details directly against the original official document.',
  };
}

module.exports = {
  resolveProvider,
  getProviderStatus,
  generateRtiDraft,
  generateFirstAppealDraft,
  checkDraftQuality,
  improveQuery,
  recommendDepartments,
  answerRtiQuestion,
  summarizeGovernmentReply,
};
