/** Something the reader can put right. The message is safe to show on screen. */
export class InputError extends Error {
  override name = 'InputError';
}

export function check(ok: boolean, message: string): asserts ok {
  if (!ok) throw new InputError(message);
}

/** HH:MM */
export const isTime = (time: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
