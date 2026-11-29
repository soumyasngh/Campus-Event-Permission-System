const requiredFields = [
  'eventName',
  'eventType',
  'organizer',
  'eventLocation',
  'startDate',
  'endDate',
  'purpose',
];

const isValidIsoDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

export const validateIndividualApplication = (application) => {
  const errors = {};
  for (const field of requiredFields) {
    if (!application[field].trim()) errors[field] = 'This field is required.';
  }

  if (application.startDate && !isValidIsoDate(application.startDate)) {
    errors.startDate = 'Enter a valid start date.';
  }
  if (application.endDate && !isValidIsoDate(application.endDate)) {
    errors.endDate = 'Enter a valid end date.';
  }
  if (isValidIsoDate(application.startDate) && isValidIsoDate(application.endDate)
    && application.endDate < application.startDate) {
    errors.endDate = 'End date cannot be before the start date.';
  }

  return errors;
};

export const validateIndividualDraft = (application) => {
  const errors = {};
  if (application.startDate && !isValidIsoDate(application.startDate)) errors.startDate = 'Enter a valid start date.';
  if (application.endDate && !isValidIsoDate(application.endDate)) errors.endDate = 'Enter a valid end date.';
  if (isValidIsoDate(application.startDate) && isValidIsoDate(application.endDate)
    && application.endDate < application.startDate) {
    errors.endDate = 'End date cannot be before the start date.';
  }
  return errors;
};
