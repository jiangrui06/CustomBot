export function report(tag, counts, decision) {
  return [
    `## ${tag}`,
    `decision: ${decision}`,
    `pass: ${counts.pass}`,
    `fail: ${counts.fail}`,
    `skip: ${counts.skip}`,
  ].join('\n');
}
