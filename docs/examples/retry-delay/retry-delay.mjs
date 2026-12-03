/** Return the retry delay in milliseconds for a positive Number integer. */
export function retryDelay(attempt) {
  if (!Number.isInteger(attempt) || attempt <= 0) {
    throw new RangeError('attempt must be a positive Number integer');
  }

  // Cap before exponentiation, including integers beyond the safe range.
  return attempt >= 5 ? 1000 : 100 * 2 ** (attempt - 1);
}
