// Google deprecated text-embedding-004 (returns 404). gemini-embedding-001 is
// the current model — it defaults to 3072 dims, but supports requesting a
// smaller output via outputDimensionality, so we keep 768 to match the
// Redis vector index dimension (see EMBEDDING_DIM in redisClient.js).
const GEMINI_EMBED_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent';
const GEMINI_BATCH_EMBED_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:batchEmbedContents';

// Google allows up to 100 texts per batchEmbedContents call; we stay under
// that with some margin.
const BATCH_SIZE = 50;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Errors worth retrying: 503 (overloaded/unavailable) and 429 (rate limited)
// are transient on Google's side and usually succeed on retry. 4xx errors
// like 400/404/403 are not retried since they won't fix themselves.
const RETRYABLE_STATUS = new Set([429, 503]);

function requireApiKey() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is required to generate embeddings (used for indexing/search).');
  }
  return apiKey;
}

async function fetchWithRetry(url, body, { maxRetries = 4 } = {}) {
  let attempt = 0;
  while (true) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (res.ok) return res.json();

    const errText = await res.text();

    if (RETRYABLE_STATUS.has(res.status) && attempt < maxRetries) {
      attempt += 1;
      // Exponential backoff with jitter: ~1s, 2s, 4s, 8s (+ up to 300ms random)
      const delay = 2 ** (attempt - 1) * 1000 + Math.random() * 300;
      console.warn(
        `Gemini embedding got ${res.status}, retrying in ${Math.round(delay)}ms (attempt ${attempt}/${maxRetries})...`
      );
      await sleep(delay);
      continue;
    }

    throw new Error(`Gemini embedding request failed: ${res.status} ${errText}`);
  }
}

/**
 * Embeds a single piece of text — used for the user's question at query
 * time, where there's only ever one text to embed anyway.
 */
export async function embedText(text) {
  const apiKey = requireApiKey();
  const data = await fetchWithRetry(`${GEMINI_EMBED_URL}?key=${apiKey}`, {
    model: 'models/gemini-embedding-001',
    content: { parts: [{ text }] },
    outputDimensionality: 768,
  });
  return data.embedding.values; // number[] of length 768
}

/**
 * Embeds many chunks using batchEmbedContents — one HTTP request covers up
 * to BATCH_SIZE chunks instead of one request per chunk, which is what was
 * causing so many Gemini API calls (and 503s) on upload.
 */
export async function embedChunks(chunks, onProgress) {
  const apiKey = requireApiKey();
  const vectors = [];

  for (let start = 0; start < chunks.length; start += BATCH_SIZE) {
    const batch = chunks.slice(start, start + BATCH_SIZE);

    const data = await fetchWithRetry(`${GEMINI_BATCH_EMBED_URL}?key=${apiKey}`, {
      requests: batch.map((text) => ({
        model: 'models/gemini-embedding-001',
        content: { parts: [{ text }] },
        outputDimensionality: 768,
      })),
    });

    vectors.push(...data.embeddings.map((e) => e.values));
    if (onProgress) onProgress(Math.min(start + batch.length, chunks.length), chunks.length);
  }

  return vectors;
}
