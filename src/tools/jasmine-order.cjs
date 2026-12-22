// Jest 26 jasmine2 setup hook: reorder registered siblings without moving tests
// across describe boundaries, preserving Jasmine's before/after hook semantics.
const fs = require('fs')
const { relative, sep } = require('path')
const env = jasmine.getEnv()
const mode = process.env.FB_ORDER || 'original'
const wanted = JSON.parse(process.env.FB_TEST_NAMES || '[]')
let random = Number(process.env.FB_SEED || 1) >>> 0
const next = () => { random = (Math.imul(random, 1664525) + 1013904223) >>> 0; return random / 4294967296 }
const execute = env.execute.bind(env)
env.execute = (...args) => {
  const rank = new Map(wanted.map((name, i) => [name, i]))
  function sort(suite) {
    if (!Array.isArray(suite.children)) return []
    const entries = suite.children.map(child => ({child, ranks: Array.isArray(child.children) ? sort(child) : (rank.has(child.getFullName()) ? [rank.get(child.getFullName())] : [])}))
    if (mode === 'reverse') entries.reverse()
    if (mode === 'seeded') for (let i = entries.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [entries[i], entries[j]] = [entries[j], entries[i]] }
    if (mode === 'custom') entries.sort((a, b) => (Math.min(...a.ranks, Infinity) - Math.min(...b.ranks, Infinity)))
    suite.children = entries.map(x => x.child)
    return entries.flatMap(x => x.ranks)
  }
  const actualRanks = sort(env.topSuite())
  if (mode === 'custom' && (actualRanks.length !== wanted.length || actualRanks.some((x, i) => x !== i))) throw new Error('Custom order is missing, duplicated, or crosses describe boundaries')
  return execute(...args)
}
env.addReporter({
  specStarted(result) {
    const testPath = expect.getState().testPath;
    const suite = relative(process.env.FB_WORKSPACE, testPath).split(sep).join('/');
    fs.appendFileSync(process.env.FB_ORDER_FILE, JSON.stringify(suite + '::' + result.fullName) + '\n');
  }
});
