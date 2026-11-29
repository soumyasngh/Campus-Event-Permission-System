import { z } from 'zod';

const studentSearchQuerySchema = z.object({
  q: z.string({ error: 'Search query is required.' })
    .trim()
    .min(2, 'Search query must contain at least 2 characters.')
    .max(100, 'Search query must not exceed 100 characters.'),
}).strict();

const validateStudentSearchQuery = (req, res, next) => {
  const result = studentSearchQuerySchema.safeParse(req.query);
  if (!result.success) {
    const error = new Error('Search query is invalid.');
    error.status = 400;
    error.errors = result.error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    return next(error);
  }

  req.studentSearchQuery = result.data.q;
  return next();
};

export { studentSearchQuerySchema, validateStudentSearchQuery };
