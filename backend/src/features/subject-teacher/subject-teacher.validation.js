const objectIdPattern = /^[a-f\d]{24}$/i;

const validateSubjectTeacherApplicationId = (req, res, next) => {
  if (!objectIdPattern.test(req.params.applicationId ?? '')) {
    const error = new Error('Application ID is invalid.');
    error.status = 400;
    error.errors = [{ field: 'applicationId', message: 'Must be a valid application ID.' }];
    return next(error);
  }
  req.params.applicationId = req.params.applicationId.toLowerCase();
  return next();
};

export { validateSubjectTeacherApplicationId };
