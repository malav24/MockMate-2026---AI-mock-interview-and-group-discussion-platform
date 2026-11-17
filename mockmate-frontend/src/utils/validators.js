/**
 * Form validation helpers.
 * Each validator returns an error message string, or an empty string if valid.
 */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const ACCEPTED_RESUME_TYPES = {
  'application/pdf': 'PDF',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'DOCX',
};
export const ACCEPTED_RESUME_EXTENSIONS = ['.pdf', '.docx'];
export const MAX_RESUME_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export function validateEmail(email) {
  if (!email.trim()) return 'Email is required.';
  if (!EMAIL_PATTERN.test(email.trim())) return 'Enter a valid email address.';
  return '';
}

export function validatePassword(password) {
  if (!password) return 'Password is required.';
  if (password.length < 8) return 'Use at least 8 characters.';
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return 'Include at least one letter and one number.';
  }
  return '';
}

export function validateRequired(value, fieldLabel) {
  return String(value ?? '').trim() ? '' : `${fieldLabel} is required.`;
}

export function validateFullName(name) {
  if (!name.trim()) return 'Full name is required.';
  if (name.trim().length < 3) return 'Enter your full name.';
  return '';
}

export function validatePasswordMatch(password, confirmPassword) {
  if (!confirmPassword) return 'Please confirm your password.';
  return password === confirmPassword ? '' : 'Passwords do not match.';
}

export function validatePhone(phone) {
  if (!phone.trim()) return '';
  return /^[+\d\s-]{10,16}$/.test(phone.trim()) ? '' : 'Enter a valid phone number.';
}

/** Checks a selected resume file's type and size. */
export function validateResumeFile(file) {
  if (!file) return 'Please choose a file.';
  const lowerName = file.name.toLowerCase();
  const hasValidExtension = ACCEPTED_RESUME_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  if (!hasValidExtension && !ACCEPTED_RESUME_TYPES[file.type]) {
    return 'Only PDF or DOCX files are supported.';
  }
  if (file.size > MAX_RESUME_SIZE_BYTES) return 'File is larger than 5 MB.';
  if (file.size === 0) return 'This file appears to be empty.';
  return '';
}

/** Returns true when an errors object has no messages. */
export function hasNoErrors(errors) {
  return Object.values(errors).every((message) => !message);
}
