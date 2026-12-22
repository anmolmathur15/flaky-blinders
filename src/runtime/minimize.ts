function captureErrorContext<T extends Error>(_: T, __?: unknown): void {
  /* placeholder; avoid global shim complexity */
}

/**
 * Validate the provided order and extract the sanitized target test name.
 * The order must be non-empty and must have the target exactly at the end.
 */
function parseOrder(order: readonly string[]): { target: string; withoutTarget: string[] } {
  if (!Array.isArray(order) || order.length === 0) {
    throw new Error("malformed order: must be a non-empty array");
  }

  const idx = order.lastIndexOf(order[order.length - 1]!);
  // Ensure the last element is the only occurrence of the target; no other trailing length
  if (idx !== order.length - 1) {
    throw new Error("malformed order: target must be at the end and unique");
  }

  const target = order[order.length - 1]!;
  const withoutTarget = order.slice(0, -1);

  if (typeof target !== "string" || target === "") {
    throw new Error("malformed order: target must be a non-empty string");
  }
  for (let i = 0; i < withoutTarget.length; i++) {
    const name = withoutTarget[i]!;
    if (typeof name !== "string") {
      throw new Error("malformed order: every item must be a string");
    }
  }

  return { target, withoutTarget };
}

/**
 * Attempt to prune a single contiguous slice from `arr` bounded by `[left, right)`.
 */
function prune<T>(arr: readonly T[], left: number, right: number): T[] {
  if (left === 0 && right === arr.length) return [];
  return [...arr.slice(0, left), ...arr.slice(right)];
}

/**
 * Heuristic to choose next chunk size when the current size leads to no progress.
 */
function nextChunkSize(size: number, total: number): number {
  // Avoid 0 or negative; if too big, halve until <= half; then use a small stride
  if (size <= 0) return Math.max(1, Math.floor(total / 2));
  if (size <= 3) return size + 1;
  if (size * 2 > total) return Math.floor(total / 2);
  return Math.floor(size * 1.5) + 1;
}

interface Candidate {
  order: string[];
  chunk: [number, number];
  removedCount: number;
}

/**
 * minimizeprefix(order: string[], target: string, trialBudget: number, keepsOutcome: (order: string[], trial: number) => Promise<boolean>): Promise<string[]>
 * Finds the shortest contiguous-prune-preserving order ending with target within trialBudget trials.
 * Always deterministic. Rejects malformed order.
 */
export async function minimizePrefix(
  order: string[],
  target: string,
  trialBudget: number,
  keepsOutcome: (order: string[], trial: number) => Promise<boolean>,
): Promise<string[]> {
  const { target: parsedTarget, withoutTarget } = parseOrder(order);

  // Deterministic early return guard: all preceding tests may be removed if outcome retention holds
  if (withoutTarget.length === 0) {
    // Ensure target remains; nothing to prune
    const eq = await keepsOutcome([parsedTarget], 0);
    return eq ? [parsedTarget] : [...order];
  }

  // Budgeted search state
  const maxTrials = Math.max(0, Math.floor(trialBudget));
  let best: { order: string[]; trial: number; prunedRemoved: number } | null = null;
  let trialsUsed = 0;

  // Try removing all preceding tests first
  let candidateOrder: string[] = [parsedTarget];
  let valid = await keepsOutcome(candidateOrder, trialsUsed++);
  if (valid) {
    best = { order: [...candidateOrder], trial: trialsUsed - 1, prunedRemoved: withoutTarget.length };
  }

  let chunkSize = Math.max(1, Math.floor(withoutTarget.length / 4));

  for (let pass = 0; ; pass++) {
    if (trialsUsed >= maxTrials) break;

    let moved = false;
    // Search current chunk size over the prefix
    for (let offset = 0; offset + chunkSize <= withoutTarget.length; offset++) {
      if (trialsUsed >= maxTrials) break;

      const candidate = prune(withoutTarget, offset, offset + chunkSize);
      const candidateOrder2 = [...candidate, parsedTarget];
      const valid2 = await keepsOutcome(candidateOrder2, trialsUsed++);
      if (valid2) {
        best = { order: candidateOrder2, trial: trialsUsed - 1, prunedRemoved: chunkSize };
        moved = true;
      }
    }

    if (!moved) {
      chunkSize = nextChunkSize(chunkSize, withoutTarget.length);
      if (chunkSize >= withoutTarget.length) break;
      continue; // reattempt with new size
    }
  }

  if (best !== null) {
    return best.order;
  }

  // No prune succeeded; return original order as-is
  return [...order];
}


