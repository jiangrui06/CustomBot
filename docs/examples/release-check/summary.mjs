export function summarize(statuses) {
  if (!Array.isArray(statuses)) {
    throw new TypeError('statuses must be an array');
  }

  const counts = { pass: 0, fail: 0, skip: 0 };
  for (const status of statuses) {
    if (typeof status !== 'string' || !Object.prototype.hasOwnProperty.call(counts, status)) {
      throw new TypeError(`Unknown status: ${String(status)}`);
    }
    counts[status]++;
  }
  return counts;
}
