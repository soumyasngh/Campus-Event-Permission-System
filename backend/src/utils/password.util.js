import bcrypt from 'bcrypt';

const comparePassword = async (plainPassword, passwordHash) => {
  if (typeof plainPassword !== 'string' || typeof passwordHash !== 'string') {
    return false;
  }

  return bcrypt.compare(plainPassword, passwordHash);
};

export default comparePassword;
