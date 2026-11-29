import { z } from 'zod';

const draftDateSchema = z.preprocess(
  (value) => value === '' ? null : value,
  z.union([
    z.iso.date(),
    z.iso.datetime({ offset: true }),
  ]).transform((value) => new Date(value)).nullable().optional(),
);

const applicationDraftSchema = z.object({
  eventName: z.string().trim().optional(),
  eventType: z.string().trim().optional(),
  organizer: z.string().trim().optional(),
  eventLocation: z.string().trim().optional(),
  startDate: draftDateSchema,
  endDate: draftDateSchema,
  purpose: z.string().trim().optional(),
  description: z.string().trim().optional(),
}).strict().superRefine((draft, context) => {
  if (draft.startDate && draft.endDate && draft.endDate < draft.startDate) {
    context.addIssue({
      code: 'custom',
      path: ['endDate'],
      message: 'End date must not be before the start date.',
    });
  }
});

const applicationIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'Must be a valid application ID.');

const sendValidationError = (error, message, issues) => {
  error.status = 400;
  error.message = message;
  error.errors = issues.map((issue) => ({
    field: issue.path.join('.'),
    message: issue.message,
  }));
};

const validateApplicationDraft = (req, res, next) => {
  const result = applicationDraftSchema.safeParse(req.body);
  if (!result.success) {
    const error = new Error();
    sendValidationError(error, 'Draft details are invalid.', result.error.issues);
    return next(error);
  }
  req.body = result.data;
  return next();
};

const validateApplicationDraftId = (req, res, next) => {
  const result = applicationIdSchema.safeParse(req.params.applicationId);
  if (!result.success) {
    const error = new Error();
    sendValidationError(error, 'Application ID is invalid.', [{
      path: ['applicationId'],
      message: result.error.issues[0].message,
    }]);
    return next(error);
  }
  req.params.applicationId = result.data.toLowerCase();
  return next();
};

const validateDraftSubmissionBody = (req, res, next) => {
  const result = z.object({}).strict().safeParse(req.body);
  if (!result.success) {
    const error = new Error();
    sendValidationError(error, 'Draft submission request is invalid.', result.error.issues);
    return next(error);
  }
  req.body = result.data;
  return next();
};

export {
  applicationDraftSchema,
  validateApplicationDraft,
  validateApplicationDraftId,
  validateDraftSubmissionBody,
};
