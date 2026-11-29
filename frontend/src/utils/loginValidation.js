const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const validateLoginCredentials = (email, password) => {
  const normalizedEmail = email.trim();
  if (!normalizedEmail || !password) return 'Enter your email address and password.';
  if (!EMAIL_PATTERN.test(normalizedEmail)) return 'Enter a valid email address.';
  return null;
};
