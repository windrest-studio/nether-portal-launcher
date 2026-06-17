export function distributeMasonry(items, columns, measure) {
  const safeColumns = Math.max(1, Math.floor(columns));
  const buckets = Array.from({ length: safeColumns }, () => []);
  const heights = Array.from({ length: safeColumns }, () => 0);
  for (const item of items) {
    let target = 0;
    for (let index = 1; index < heights.length; index += 1) {
      if (heights[index] < heights[target]) target = index;
    }
    buckets[target].push(item);
    heights[target] += measure(item);
  }
  return buckets;
}

export function columnsForWidth(width) {
  if (width < 640) return 1;
  if (width < 1024) return 2;
  if (width < 1440) return 3;
  return 4;
}
