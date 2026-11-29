import { z } from 'zod';

const applicationIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'Must be a valid application ID.');

const hodDecisionBodySchema = z.union([
  z.object({ decision: z.literal('APPROVE') }).strict(),
  z.object({
    decision: z.literal('REJECT'),
    rejectionReason: z.string().trim().min(1, 'A rejection reason is required.'),
  }).strict(),
]);

const validateHodDecision = (req, res, next) => {
  const idResult = applicationIdSchema.safeParse(req.params.applicationId);
  if (!idResult.success) {
    const error = new Error('Application ID is invalid.');
    error.status = 400;
    error.errors = [{ field: 'applicationId', message: idResult.error.issues[0].message }];
    return next(error);
  }

  const bodyResult = hodDecisionBodySchema.safeParse(req.body);
  if (!bodyResult.success) {
    const error = new Error('Application decision is invalid.');
    error.status = 400;
    error.errors = bodyResult.error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    return next(error);
  }

  req.params.applicationId = idResult.data.toLowerCase();
  req.body = bodyResult.data;
  return next();
};

export { hodDecisionBodySchema, validateHodDecision };
