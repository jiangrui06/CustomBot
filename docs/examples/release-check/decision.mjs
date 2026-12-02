export function decide(counts) {
  if (counts === null || typeof counts !== 'object' || Array.isArray(counts)) {
    throw new TypeError('counts must be an object with pass, fail, skip');
  }
  for (const key of ['pass', 'fail', 'skip']) {
    const value = counts[key];
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new TypeError(`${key} must be a non-negative integer`);
    }
  }
  if (counts.fail > 0) return 'BLOCK';
  if (counts.pass === 0) return 'HOLD';
  return 'SHIP';
}
