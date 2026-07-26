import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs/promises';
import { v4 as uuidv4 } from 'uuid';
import { extractTextFromPdf, chunkText } from '../pdfProcessor.js';
import { embedChunks } from '../embeddings.js';
import { redisClient, floatArrayToBuffer, KEY_PREFIX } from '../redisClient.js';

const router = Router();

const upload = multer({
  dest: 'uploads/',
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype !== 'application/pdf') {
      return cb(new Error('Only PDF files are allowed.'));
    }
    cb(null, true);
  },
});

router.post('/', upload.single('file'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded.' });
  }

  const docId = uuidv4();
  const docName = req.file.originalname;

  try {
    const text = await extractTextFromPdf(req.file.path);
    if (!text || text.trim().length === 0) {
      return res.status(422).json({ error: 'Could not extract any text from this PDF (it may be scanned/image-only).' });
    }

    const chunks = chunkText(text);
    const vectors = await embedChunks(chunks);

    const pipeline = redisClient.multi();
    chunks.forEach((chunk, i) => {
      const key = `${KEY_PREFIX}${docId}:${i}`;
      pipeline.hSet(key, {
        doc_id: docId,
        doc_name: docName,
        chunk_index: i,
        text: chunk,
        embedding: floatArrayToBuffer(vectors[i]),
      });
    });
    await pipeline.exec();

    await redisClient.hSet(`doc:${docId}`, {
      id: docId,
      name: docName,
      chunk_count: chunks.length,
      uploaded_at: new Date().toISOString(),
    });
    await redisClient.sAdd('docs:all', docId);

    res.json({ docId, docName, chunks: chunks.length });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  } finally {
    // Clean up the temp upload file
    fs.unlink(req.file.path).catch(() => {});
  }
});

export default router;
