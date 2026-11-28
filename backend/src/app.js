import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import authRoutes from './features/auth/auth.routes.js';
import healthRoutes from './routes/health.routes.js';

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json());

app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);

app.use((req, res, next) => {
  const error = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  error.status = 404;
  next(error);
});

app.use((error, req, res, next) => {
  const status = error.status || 500;

  res.status(status).json({
    success: false,
    message: status === 500 ? 'Internal server error' : error.message,
  });
});

export default app;
