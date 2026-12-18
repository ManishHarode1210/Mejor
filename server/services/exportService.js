/**
 * PDF & DOCX Export Service
 * Exports the user's latest reviewed/edited RTI or First Appeal draft.
 * Automatically detects Devanagari font (e.g. Nirmala UI on Windows or HINDI_FONT_PATH)
 * so Hindi drafts render cleanly in PDF exports.
 */
const fs = require('fs');
const PDFDocument = require('pdfkit');
const { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType } = require('docx');
const config = require('../config/env');

function findDevanagariFont() {
  const candidates = [
    config.hindiFontPath,
    'C:\\Windows\\Fonts\\NIRMALA.TTF',
    'C:\\Windows\\Fonts\\mangal.ttf',
    '/usr/share/fonts/truetype/noto/NotoSansDevanagari-Regular.ttf',
    '/usr/share/fonts/opentype/noto/NotoSansDevanagari-Regular.otf',
  ].filter(Boolean);

  for (const p of candidates) {
    if (fs.existsSync(p)) {
      return p;
    }
  }
  return null;
}

function containsDevanagari(text = '') {
  return /[\u0900-\u097F]/.test(text);
}

function sanitizeFilename(name = 'smart-rti-draft') {
  return (
    String(name)
      .replace(/[^\w\s-]/g, '')
      .trim()
      .replace(/\s+/g, '_')
      .slice(0, 60) || 'smart-rti-draft'
  );
}

function generatePdfBuffer({ title, draftText, type = 'rti', language = 'en' }) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: 'A4',
        margins: { top: 60, bottom: 60, left: 60, right: 60 },
        info: {
          Title: title || 'RTI Application Draft',
          Author: 'SMART RTI Assistant',
          Subject: 'Right to Information Act, 2005 Draft',
        },
      });

      const chunks = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const useHindiFont = language === 'hi' || containsDevanagari(draftText) || containsDevanagari(title);
      const hindiFontPath = useHindiFont ? findDevanagariFont() : null;

      if (hindiFontPath) {
        doc.registerFont('Devanagari', hindiFontPath);
        doc.font('Devanagari');
      } else {
        doc.font('Helvetica');
      }

      // Subtle formal heading band
      doc
        .fontSize(10)
        .fillColor('#1d4ed8')
        .text(
          type === 'first_appeal'
            ? 'FIRST APPEAL DRAFT — SECTION 19(1), RTI ACT, 2005'
            : 'RTI APPLICATION DRAFT — SECTION 6(1), RTI ACT, 2005',
          { align: 'center' }
        );
      doc.moveDown(0.5);
      doc
        .moveTo(60, doc.y)
        .lineTo(535, doc.y)
        .strokeColor('#cbd5e1')
        .lineWidth(1)
        .stroke();
      doc.moveDown(1.2);

      // Main edited draft body
      doc.fillColor('#0f172a').fontSize(11.5);
      const lines = String(draftText || '').split(/\r?\n/);
      for (const line of lines) {
        if (!line.trim()) {
          doc.moveDown(0.55);
        } else {
          doc.text(line, {
            lineGap: 3,
            align: 'left',
          });
        }
      }

      // Subtle footer disclaimer
      doc.moveDown(2);
      doc
        .moveTo(60, doc.y)
        .lineTo(535, doc.y)
        .strokeColor('#e2e8f0')
        .lineWidth(0.5)
        .stroke();
      doc.moveDown(0.5);
      doc.font(hindiFontPath ? 'Devanagari' : 'Helvetica');
      doc
        .fontSize(8.5)
        .fillColor('#64748b')
        .text(
          'Draft prepared with SMART RTI (Drafting & guidance only). Please verify all details, attach the prescribed fee/proof where applicable, and submit through the appropriate official channel.',
          { align: 'center' }
        );

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

async function generateDocxBuffer({ title, draftText, type = 'rti' }) {
  const headingText =
    type === 'first_appeal'
      ? 'FIRST APPEAL DRAFT — SECTION 19(1), RTI ACT, 2005'
      : 'RTI APPLICATION DRAFT — SECTION 6(1), RTI ACT, 2005';

  const lines = String(draftText || '').split(/\r?\n/);

  const children = [
    new Paragraph({
      text: headingText,
      heading: HeadingLevel.HEADING_3,
      alignment: AlignmentType.CENTER,
      spacing: { after: 240 },
    }),
  ];

  for (const line of lines) {
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: line,
            size: 22, // 11pt
            font: 'Calibri',
          }),
        ],
        spacing: { after: line.trim() ? 100 : 140 },
      })
    );
  }

  children.push(
    new Paragraph({
      children: [
        new TextRun({
          text: 'Note: Draft prepared with SMART RTI (drafting & guidance only). Review carefully before submitting via the official channel.',
          italics: true,
          size: 17,
          color: '64748B',
        }),
      ],
      alignment: AlignmentType.CENTER,
      spacing: { before: 360 },
    })
  );

  const doc = new Document({
    title: title || 'RTI Application Draft',
    creator: 'SMART RTI Assistant',
    sections: [
      {
        properties: {},
        children,
      },
    ],
  });

  return Packer.toBuffer(doc);
}

module.exports = {
  generatePdfBuffer,
  generateDocxBuffer,
  sanitizeFilename,
};
