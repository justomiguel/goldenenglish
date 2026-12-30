const scaleCache = new Map<string, number>();

function scaleOf(currency: string): number {
  const cached = scaleCache.get(currency);
  if (cached) return cached;
  let digits = 2;
  try {
    digits =
      new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions()
        .maximumFractionDigits ?? 2;
  } catch {
    digits = 2;
  }
  const scale = 10 ** Math.min(digits, 2);
  scaleCache.set(currency, scale);
  return scale;
}

export function bundleMinorUnit(currency: string): number {
  return 1 / scaleOf(currency);
}

export function roundBundleAmount(amount: number, currency: string): number {
  const scale = scaleOf(currency);
  return Math.round(amount * scale) / scale;
}

export function sumBundleAmounts(amounts: number[], currency: string): number {
  const scale = scaleOf(currency);
  return amounts.reduce((sum, a) => sum + Math.round(a * scale), 0) / scale;
}

/** Splits in minor units. The first shares take one remainder unit each. */
export function splitBundleAmount(total: number, weights: number[], currency: string): number[] {
  if (weights.length === 0) return [];
  const scale = scaleOf(currency);
  const minor = Math.round(total * scale);
  const weightSum = weights.reduce((sum, w) => sum + w, 0);
  const effective = weightSum > 0 ? weights : weights.map(() => 1);
  const effectiveSum = weightSum > 0 ? weightSum : weights.length;
  const shares = effective.map((w) => Math.floor((minor * w) / effectiveSum));
  let rest = minor - shares.reduce((sum, s) => sum + s, 0);
  for (let i = 0; rest > 0; i = (i + 1) % shares.length) {
    if (effective[i] > 0) {
      shares[i] += 1;
      rest -= 1;
    }
  }
  return shares.map((s) => s / scale);
}
