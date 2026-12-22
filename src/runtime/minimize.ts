/** Reduce a confirmed order while preserving its outcome in fresh test processes. */
export async function minimizePrefix(
  order: string[],
  target: string,
  trialBudget: number,
  keepsOutcome: (order: string[], trial: number) => Promise<boolean>,
): Promise<string[]> {
  if (!target || order.at(-1) !== target || new Set(order).size !== order.length ||
      !Number.isInteger(trialBudget) || trialBudget < 0) {
    throw new Error('Invalid target order or trial budget');
  }
  let best = [...order];
  let trial = 0;
  let groups = 1;
  while (best.length > 1 && trial < trialBudget) {
    const prefix = best.length - 1;
    const size = Math.ceil(prefix / groups);
    let reduced = false;
    for (let start = 0; start < prefix && trial < trialBudget; start += size) {
      const end = Math.min(start + size, prefix);
      const candidate = [...best.slice(0, start), ...best.slice(end)];
      if (await keepsOutcome(candidate, trial++)) {
        best = candidate;
        groups = Math.max(1, groups - 1);
        reduced = true;
        break;
      }
    }
    if (reduced) continue;
    if (groups >= prefix) break;
    groups = Math.min(prefix, groups * 2);
  }
  return best;
}
