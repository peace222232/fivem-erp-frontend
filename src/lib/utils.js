import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export const apiError = (err, fallback = 'Something went wrong') => {
  if (err?.response?.data?.message) return err.response.data.message;
  // No response at all: the API is down or unreachable.
  if (err && !err.response && (err.code === 'ERR_NETWORK' || err.message === 'Network Error')) {
    return 'Cannot reach the server. Check that the API is running and try again.';
  }
  return err?.message || fallback;
};

/** "Rahul Verma" → "RV" (for avatar circles). */
export const initialsOf = (name) =>
  (name || '?')
    .trim()
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
