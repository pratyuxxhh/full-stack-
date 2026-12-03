const USERNAME_REGEX = /^[a-zA-Z0-9_.-]{3,30}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

export function normalizeString(value) {
  return typeof value === 'string' ? value.trim() : '';
}

export function isValidCalendarDate(dateStr) {
  const match = DATE_REGEX.exec(dateStr);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

export function validateUsernameFormat(rawUsername) {
  const username = normalizeString(rawUsername);
  if (!username) {
    return { valid: false, value: '', error: 'Username is required.' };
  }
  if (!USERNAME_REGEX.test(username)) {
    return {
      valid: false,
      value: username,
      error:
        'Username must be 3–30 characters and use only letters, numbers, dots, underscores, or hyphens.',
    };
  }
  return { valid: true, value: username, error: null };
}

export function validateRegistrationInput(payload = {}) {
  const fieldErrors = {};
  const usernameCheck = validateUsernameFormat(payload.username);
  if (!usernameCheck.valid) {
    fieldErrors.username = usernameCheck.error;
  }

  const email = normalizeString(payload.email).toLowerCase();
  if (!email) {
    fieldErrors.email = 'Email address is required.';
  } else if (email.length > 254 || !EMAIL_REGEX.test(email)) {
    fieldErrors.email = 'Please enter a valid email address.';
  }

  const password = typeof payload.password === 'string' ? payload.password : '';
  if (!password) {
    fieldErrors.password = 'Password is required.';
  } else if (password.length < 8) {
    fieldErrors.password = 'Password must be at least 8 characters long.';
  } else if (password.length > 128) {
    fieldErrors.password = 'Password must be 128 characters or fewer.';
  }

  const valid = Object.keys(fieldErrors).length === 0;
  return {
    valid,
    fieldErrors,
    message: valid ? null : 'Please fix the highlighted fields and try again.',
    data: {
      username: usernameCheck.value,
      email,
      password,
    },
  };
}

export function validateLoginInput(payload = {}) {
  const fieldErrors = {};
  const username = normalizeString(payload.username);
  const password = typeof payload.password === 'string' ? payload.password : '';

  if (!username) {
    fieldErrors.username = 'Username is required.';
  }
  if (!password) {
    fieldErrors.password = 'Password is required.';
  }

  const valid = Object.keys(fieldErrors).length === 0;
  return {
    valid,
    fieldErrors,
    message: valid ? null : 'Please enter both your username and password.',
    data: { username, password },
  };
}

export function validateDiaryEntryInput(payload = {}) {
  const fieldErrors = {};
  const diaryName = normalizeString(payload.diaryName);
  const datetime = normalizeString(payload.datetime);
  // Preserve exact line breaks and user formatting inside body; only verify non-empty
  const rawBody = typeof payload.body === 'string' ? payload.body : '';

  if (!diaryName) {
    fieldErrors.diaryName = 'Entry title is required.';
  } else if (diaryName.length > 120) {
    fieldErrors.diaryName = 'Entry title must be 120 characters or fewer.';
  }

  if (!datetime) {
    fieldErrors.datetime = 'Entry date is required.';
  } else if (!isValidCalendarDate(datetime)) {
    fieldErrors.datetime = 'Please choose a valid calendar date (YYYY-MM-DD).';
  }

  if (!rawBody.trim()) {
    fieldErrors.body = 'Diary entry body cannot be empty.';
  } else if (rawBody.length > 50000) {
    fieldErrors.body = 'Diary entry body must be 50,000 characters or fewer.';
  }

  const valid = Object.keys(fieldErrors).length === 0;
  return {
    valid,
    fieldErrors,
    message: valid ? null : 'Please fill in all required diary fields.',
    data: {
      diaryName,
      datetime,
      body: rawBody,
    },
  };
}
