import { Router } from 'express';
import { redisClient, floatArrayToBuffer, INDEX_NAME } from '../redisClient.js';
import { embedText } from '../embeddings.js';
import { askGroq } from '../llm/groq.js';
import { askGemini } from '../llm/gemini.js';

const router = Router();

// RediSearch TAG fields need special characters (like '-') escaped.
function escapeTag(value) {
  return value.replace(/[-{}()[\]"'*~|&:;,.<>!@#$%^+=/\\ ]/g, '\\$&');
}

router.post('/', async (req, res) => {
  const { question, provider = 'groq', docId, topK = 4, history = [] } = req.body;

  if (!question || !question.trim()) {
    return res.status(400).json({ error: 'Question is required.' });
  }
  if (!['groq', 'gemini'].includes(provider)) {
    return res.status(400).json({ error: 'provider must be "groq" or "gemini".' });
  }

  // Keep only the last 10 turns so the prompt doesn't grow unbounded.
  const recentHistory = Array.isArray(history) ? history.slice(-10) : [];

  try {
    const queryVector = await embedText(question);
    const vecBuffer = floatArrayToBuffer(queryVector);

    const filter = docId ? `@doc_id:{${escapeTag(docId)}}` : '*';
    const query = `(${filter})=>[KNN ${topK} @embedding $vec AS score]`;

    const results = await redisClient.ft.search(INDEX_NAME, query, {
      PARAMS: { vec: vecBuffer },
      RETURN: ['text', 'doc_name', 'score', 'chunk_index'],
      SORTBY: 'score',
      DIALECT: 2,
      LIMIT: { from: 0, size: topK },
    });

    if (!results.documents.length) {
      return res.json({
        answer: "I couldn't find any relevant content. Try uploading a document first.",
        sources: [],
      });
    }

    const sources = results.documents.map((d) => ({
      text: d.value.text,
      docName: d.value.doc_name,
      chunkIndex: d.value.chunk_index,
      score: d.value.score,
    }));

    const context = sources.map((s, i) => `[${i + 1}] ${s.text}`).join('\n\n');

    const answer =
      provider === 'groq'
        ? await askGroq({ question, context, history: recentHistory })
        : await askGemini({ question, context, history: recentHistory });

    res.json({ answer, sources, provider });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

export default router;
