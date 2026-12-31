import { InputError } from '@/data/errors';

/** What to tell the reader when saving fails. */
export function explain(error: unknown): string {
  if (error instanceof InputError) return error.message;
  console.error(error);
  return 'That didn’t save. Please try again.';
}
