import { Router } from 'express';
import { loadProfile } from '../services/profile.js';

const router = Router();

router.get('/', (_req, res) => {
  res.json(loadProfile());
});

export default router;
