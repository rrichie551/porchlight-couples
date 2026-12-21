import { ApiError } from '../../shared/types';

/** Words for the person: our own messages pass through, anything unexpected becomes a plain retry line. */
export function friendly(e: unknown): string {
  if (e instanceof ApiError) return e.message;
  return 'Something went wrong. Please try again.';
}
