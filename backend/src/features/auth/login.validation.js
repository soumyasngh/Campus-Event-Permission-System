import { z } from 'zod';

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

const validateLoginRequest = (req, res, next) => {
  const result = loginSchema.safeParse(req.body);

  if (!result.success) {
    const error = new Error('A valid email and password are required.');
    error.status = 400;
    return next(error);
  }

  req.body = result.data;
  return next();
};

export { loginSchema, validateLoginRequest };
