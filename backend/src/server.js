import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { connectRedis } from './redisClient.js';
import uploadRoute from './routes/upload.js';
import chatRoute from './routes/chat.js';
import documentsRoute from './routes/documents.js';

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors({ origin: process.env.CORS_ORIGIN || '*' }));
app.use(express.json());

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

app.use('/api/upload', uploadRoute);
app.use('/api/chat', chatRoute);
app.use('/api/documents', documentsRoute);

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

connectRedis()
  .then(() => {
    app.listen(PORT, () => console.log(`RAG backend listening on port ${PORT}`));
  })
  .catch((err) => {
    console.error('Failed to connect to Redis:', err);
    process.exit(1);
  });
