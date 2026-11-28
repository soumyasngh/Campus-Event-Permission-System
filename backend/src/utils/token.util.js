import jwt from 'jsonwebtoken';

const DEFAULT_TOKEN_EXPIRATION = '1d';

const generateAuthToken = (user) => {
  const userId = user?._id?.toString?.() ?? user?.id?.toString?.();

  if (!userId || !user.role) {
    throw new Error('A user ID and role are required to generate an auth token.');
  }

  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error('JWT_SECRET is not configured.');
  }

  return jwt.sign(
    { sub: userId, role: user.role },
    secret,
    { expiresIn: process.env.JWT_EXPIRES_IN || DEFAULT_TOKEN_EXPIRATION }
  );
};

const verifyAuthToken = (token) => {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error('JWT_SECRET is not configured.');
  }

  return jwt.verify(token, secret);
};

export { verifyAuthToken };
export default generateAuthToken;
