/**
 * Map with a bounded number of promises in flight.
 *
 * Both the remote card-art hosts and the Neon HTTP driver drop connections when
 * a batch-sized `Promise.all` opens hundreds of sockets at once, so fan-out work
 * has to be capped rather than fired in one go.
 */
export async function mapLimit<T, R>(
  items: T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  if (!Number.isInteger(limit) || limit < 1) {
    throw new RangeError("Concurrency limit must be a positive integer");
  }
  const results: R[] = new Array(items.length);
  let cursor = 0;
  const workers = new Array(Math.min(limit, items.length))
    .fill(0)
    .map(async () => {
      while (cursor < items.length) {
        const index = cursor++;
        results[index] = await fn(items[index], index);
      }
    });
  await Promise.all(workers);
  return results;
}
