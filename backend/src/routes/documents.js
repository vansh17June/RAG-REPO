import { Router } from 'express';
import { redisClient } from '../redisClient.js';

const router = Router();

router.get('/', async (req, res) => {
  try {
    const ids = await redisClient.sMembers('docs:all');
    const docs = await Promise.all(
      ids.map(async (id) => {
        const doc = await redisClient.hGetAll(`doc:${id}`);
        return doc;
      })
    );
    res.json(docs.filter((d) => d.id));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const keys = await redisClient.keys(`chunk:${id}:*`);
    if (keys.length) await redisClient.del(keys);
    await redisClient.del(`doc:${id}`);
    await redisClient.sRem('docs:all', id);
    res.json({ deleted: id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

export default router;
