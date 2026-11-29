import { USER_ROLES } from '../../models/user.model.js';

const createAuthorizeMiddleware = (...roles) => {
  const allowedRoles = roles.flat();

  if (allowedRoles.length === 0 || allowedRoles.some((role) => !USER_ROLES.includes(role))) {
    throw new TypeError(`Authorization middleware requires one or more valid roles: ${USER_ROLES.join(', ')}.`);
  }

  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
        errors: [],
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to access this resource.',
        errors: [],
      });
    }

    return next();
  };
};

export default createAuthorizeMiddleware;
