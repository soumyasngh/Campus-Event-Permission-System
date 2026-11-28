import { Router } from 'express';

const router = Router();

router.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Server is running',
    data: { status: 'ok' },
  });
});

export default router;
