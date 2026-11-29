import User from '../../models/user.model.js';
import { verifyAuthToken } from '../../utils/token.util.js';

const unauthorized = (res) => res.status(401).json({
  success: false,
  message: 'Authentication required.',
  errors: [],
});

const createAuthenticateMiddleware = ({ userModel = User, verifyToken = verifyAuthToken } = {}) =>
  async (req, res, next) => {
    const authorization = req.get?.('Authorization') ?? req.headers?.authorization;

    if (typeof authorization !== 'string') return unauthorized(res);

    const match = authorization.match(/^Bearer ([^\s]+)$/i);
    if (!match) return unauthorized(res);

    let payload;
    try {
      payload = verifyToken(match[1]);
    } catch (error) {
      if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError' || error.name === 'NotBeforeError') {
        return unauthorized(res);
      }
      return next(error);
    }

    if (!payload || typeof payload.sub !== 'string' || !payload.sub) return unauthorized(res);

    try {
      const user = await userModel.findById(payload.sub).select('name email role status');

      if (!user || user.status !== 'ACTIVE') return unauthorized(res);

      req.user = {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status,
      };

      return next();
    } catch (error) {
      return next(error);
    }
  };

const authenticate = createAuthenticateMiddleware();

export { createAuthenticateMiddleware };
export default authenticate;
