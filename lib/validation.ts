const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const KENYAN_PHONE_PATTERN = /^(?:\+?254|0)(?:7|1)\d{8}$/;

export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 128;

export type LoginErrors = {
  identifier?: string;
  password?: string;
};

export function isEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim());
}

export function isKenyanPhone(value: string): boolean {
  return KENYAN_PHONE_PATTERN.test(value.replace(/[\s-]/g, ""));
}

export function validateLogin(identifier: string, password: string): LoginErrors {
  const errors: LoginErrors = {};
  const id = identifier.trim();

  if (id === "") {
    errors.identifier = "Enter your email or phone number";
  } else if (!isEmail(id) && !isKenyanPhone(id)) {
    errors.identifier = "Enter a valid email or phone number (e.g. 0712 345 678)";
  }

  if (password === "") {
    errors.password = "Enter your password";
  } else if (password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters`;
  } else if (password.length > MAX_PASSWORD_LENGTH) {
    errors.password = `Password must be at most ${MAX_PASSWORD_LENGTH} characters`;
  }

  return errors;
}

export function displayNameFrom(identifier: string): string {
  const id = identifier.trim();
  if (!isEmail(id)) return "there";
  const local = id.split("@")[0] ?? "";
  const first = local.split(/[._\-+\d]/).find((part) => part.length > 0) ?? "";
  if (first === "") return "there";
  return first.charAt(0).toUpperCase() + first.slice(1).toLowerCase();
}
