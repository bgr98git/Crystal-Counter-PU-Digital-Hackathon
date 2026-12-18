const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,24}$/;

export function validateLoginForm({ identifier, password }) {
  const errors = {};
  if (!identifier || !identifier.trim()) {
    errors.identifier = 'Please enter your email or username.';
  }
  if (!password) {
    errors.password = 'Please enter your password.';
  } else if (password.length < 6) {
    errors.password = 'Password must be at least 6 characters.';
  }
  return errors;
}

export function validateRegistrationForm({
  fullName,
  username,
  email,
  password,
  confirmPassword,
}) {
  const errors = {};

  if (!fullName || fullName.trim().length < 2) {
    errors.fullName = 'Full name must be at least 2 characters.';
  }

  const cleanUsername = (username || '').trim();
  if (!cleanUsername) {
    errors.username = 'Username is required.';
  } else if (!USERNAME_REGEX.test(cleanUsername)) {
    errors.username = 'Use 3-24 letters, numbers, or underscores only.';
  }

  const cleanEmail = (email || '').trim();
  if (!cleanEmail) {
    errors.email = 'Email address is required.';
  } else if (!EMAIL_REGEX.test(cleanEmail)) {
    errors.email = 'Please enter a valid email address.';
  }

  if (!password) {
    errors.password = 'Password is required.';
  } else if (password.length < 6) {
    errors.password = 'Password must be at least 6 characters.';
  }

  if (!confirmPassword) {
    errors.confirmPassword = 'Please confirm your password.';
  } else if (password !== confirmPassword) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  return errors;
}
