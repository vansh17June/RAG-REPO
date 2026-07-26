import { createClient } from 'redis';

const EMBEDDING_DIM = 768; // gemini-embedding-001, requested at 768 dims via outputDimensionality
export const INDEX_NAME = 'idx:chunks';
export const KEY_PREFIX = 'chunk:';

export const redisClient = createClient({
  url: process.env.REDIS_URL || 'redis://localhost:6379',
});

redisClient.on('error', (err) => console.error('Redis Client Error', err));

export async function connectRedis() {
  if (!redisClient.isOpen) {
    await redisClient.connect();
  }
  await ensureIndex();
  return redisClient;
}

/**
 * Creates a RediSearch index over the HASH chunks we store, with a
 * FLOAT32 vector field (HNSW, cosine similarity) for semantic search.
 */
async function ensureIndex() {
  try {
    await redisClient.ft.info(INDEX_NAME);
    console.log(`Redis index "${INDEX_NAME}" already exists.`);
  } catch (err) {
    console.log(`Creating Redis index "${INDEX_NAME}"...`);
    await redisClient.ft.create(
      INDEX_NAME,
      {
        doc_id: { type: 'TAG' },
        doc_name: { type: 'TEXT' },
        text: { type: 'TEXT' },
        chunk_index: { type: 'NUMERIC' },
        embedding: {
          type: 'VECTOR',
          ALGORITHM: 'HNSW',
          TYPE: 'FLOAT32',
          DIM: EMBEDDING_DIM,
          DISTANCE_METRIC: 'COSINE',
        },
      },
      {
        ON: 'HASH',
        PREFIX: KEY_PREFIX,
      }
    );
  }
}

export function floatArrayToBuffer(arr) {
  const buf = Buffer.alloc(arr.length * 4);
  for (let i = 0; i < arr.length; i++) {
    buf.writeFloatLE(arr[i], i * 4);
  }
  return buf;
}
