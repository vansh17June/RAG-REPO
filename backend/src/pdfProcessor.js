import fs from 'fs/promises';
import pdfParse from 'pdf-parse/lib/pdf-parse.js';

/**
 * Extracts raw text from a PDF file on disk.
 */
export async function extractTextFromPdf(filePath) {
  const dataBuffer = await fs.readFile(filePath);
  const data = await pdfParse(dataBuffer);
  return data.text;
}

/**
 * Splits text into overlapping word-based chunks so that each chunk
 * carries enough context on its own to be a good retrieval unit.
 */
export function chunkText(text, { chunkSize = 220, overlap = 40 } = {}) {
  const words = text.replace(/\s+/g, ' ').trim().split(' ');
  const chunks = [];

  let start = 0;
  while (start < words.length) {
    const end = Math.min(start + chunkSize, words.length);
    const chunk = words.slice(start, end).join(' ').trim();
    if (chunk.length > 0) chunks.push(chunk);
    if (end === words.length) break;
    start = end - overlap;
  }

  return chunks;
}
