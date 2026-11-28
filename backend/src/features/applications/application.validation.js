import { z } from 'zod';

const studentIdSchema = z.string()
  .regex(/^[a-f\d]{24}$/i, 'Must be a valid Student ID.')
  .transform((id) => id.toLowerCase());
const eventDateSchema = z.union([
  z.iso.date(),
  z.iso.datetime({ offset: true }),
]).transform((date) => new Date(date));

const applicationSubmissionSchema = z.object({
  applicationType: z.enum(['INDIVIDUAL', 'TEAM']),
  participants: z.array(studentIdSchema).default([]),
  eventName: z.string().trim().min(1, 'Event name is required.'),
  eventType: z.string().trim().min(1, 'Event type is required.'),
  organizer: z.string().trim().min(1, 'Organizer is required.'),
  eventLocation: z.string().trim().min(1, 'Event location is required.'),
  startDate: eventDateSchema,
  endDate: eventDateSchema,
  description: z.string().trim().optional(),
  purpose: z.string().trim().min(1, 'Purpose is required.'),
}).strict().superRefine((application, context) => {
  const seenIds = new Set();

  application.participants.forEach((id, index) => {
    if (seenIds.has(id)) {
      context.addIssue({
        code: 'custom',
        path: ['participants', index],
        message: 'Participant IDs must not be duplicated.',
      });
    }
    seenIds.add(id);
  });

  if (application.endDate < application.startDate) {
    context.addIssue({
      code: 'custom',
      path: ['endDate'],
      message: 'End date must not be before start date.',
    });
  }
});

const validateApplicationSubmission = (req, res, next) => {
  const result = applicationSubmissionSchema.safeParse(req.body);

  if (!result.success) {
    const error = new Error('Application details are invalid.');
    error.status = 400;
    error.errors = result.error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    return next(error);
  }

  req.body = result.data;
  return next();
};

export { applicationSubmissionSchema, validateApplicationSubmission };
