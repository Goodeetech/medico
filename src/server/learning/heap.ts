/** Binary max-heap keyed by a numeric priority. O(log n) push/pop, O(n) heapify. */
export class MaxHeap<T> {
  private readonly items: { value: T; key: number }[];

  constructor(values: Iterable<T> = [], private readonly keyOf: (v: T) => number) {
    this.items = [...values].map((value) => ({ value, key: keyOf(value) }));
    for (let i = (this.items.length >> 1) - 1; i >= 0; i--) this.down(i);
  }

  get size(): number {
    return this.items.length;
  }

  peek(): T | undefined {
    return this.items[0]?.value;
  }

  push(value: T): void {
    this.items.push({ value, key: this.keyOf(value) });
    this.up(this.items.length - 1);
  }

  pop(): T | undefined {
    const top = this.items[0];
    const last = this.items.pop();
    if (this.items.length > 0 && last) {
      this.items[0] = last;
      this.down(0);
    }
    return top?.value;
  }

  private up(i: number): void {
    const a = this.items;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p].key >= a[i].key) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }

  private down(i: number): void {
    const a = this.items;
    for (;;) {
      const l = 2 * i + 1;
      const r = l + 1;
      let m = i;
      if (l < a.length && a[l].key > a[m].key) m = l;
      if (r < a.length && a[r].key > a[m].key) m = r;
      if (m === i) return;
      [a[m], a[i]] = [a[i], a[m]];
      i = m;
    }
  }
}

/**
 * Fill a time budget with the most valuable items: greedy by value per minute via a max-heap
 * (the standard approximation to 0/1 knapsack). Items that don't fit are skipped, not truncated.
 */
export function fillBudget<T>(items: readonly T[], minutes: number, value: (t: T) => number, cost: (t: T) => number): T[] {
  const heap = new MaxHeap(items, (t) => value(t) / Math.max(cost(t), 1e-6));
  const chosen: T[] = [];
  let left = minutes;
  while (heap.size > 0 && left > 0) {
    const next = heap.pop()!;
    const c = cost(next);
    if (c <= left) {
      chosen.push(next);
      left -= c;
    }
  }
  return chosen;
}
