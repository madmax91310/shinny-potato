// Do not freeze or backdate a certificate. Re-run the local dependency graph
// once if its reports were generated on different UTC dates.
export function generateSameDay(run, clock = () => new Date(), warn = console.warn) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const start = clock().toISOString().slice(0,10)
    run()
    if (clock().toISOString().slice(0,10) === start) return
    if (!attempt) warn('UTC day changed during local projections. Regenerating all certificates.')
  }
  throw Error('Unstable UTC date during certificate generation')
}
