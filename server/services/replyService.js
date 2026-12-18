/**
 * Document Text Extraction Service for Reply Analyzer
 * Supports PDF (.pdf) via pdf-parse and plain text (.txt) files.
 */
const pdfParse = require('pdf-parse/lib/pdf-parse.js');

const ALLOWED_EXTENSIONS = ['.pdf', '.txt'];
const ALLOWED_MIMES = ['application/pdf', 'text/plain'];

function getExtension(filename = '') {
  const idx = String(filename).lastIndexOf('.');
  return idx >= 0 ? String(filename).slice(idx).toLowerCase() : '';
}

function isSupportedFile(file) {
  if (!file) return false;
  const ext = getExtension(file.originalname);
  return ALLOWED_EXTENSIONS.includes(ext) && (ALLOWED_MIMES.includes(file.mimetype) || file.mimetype === 'application/octet-stream');
}

async function extractTextFromFile(file) {
  if (!file || !file.buffer) {
    throw new Error('No file data provided.');
  }

  const ext = getExtension(file.originalname);
  if (ext === '.txt' || file.mimetype === 'text/plain') {
    const text = file.buffer.toString('utf8').trim();
    return { text, pages: 1, method: 'utf8-text' };
  }

  if (ext === '.pdf' || file.mimetype === 'application/pdf') {
    const parsed = await pdfParse(file.buffer);
    const text = (parsed.text || '').trim();
    return { text, pages: parsed.numpages || 1, method: 'pdf-parse' };
  }

  throw new Error('Unsupported file format. Please upload a PDF (.pdf) or plain text (.txt) file.');
}

module.exports = {
  ALLOWED_EXTENSIONS,
  ALLOWED_MIMES,
  isSupportedFile,
  extractTextFromFile,
};
