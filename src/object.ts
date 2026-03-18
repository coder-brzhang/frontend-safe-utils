const DANGEROUS_KEYS = new Set(["__proto__", "prototype", "constructor"]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Object.prototype.toString.call(value) === "[object Object]";
}

function deepSanitizeValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => deepSanitizeValue(item));
  }

  if (!isPlainObject(value)) {
    return value;
  }

  const result: Record<string, unknown> = {};
  for (const [key, nested] of Object.entries(value)) {
    if (DANGEROUS_KEYS.has(key)) {
      continue;
    }
    result[key] = deepSanitizeValue(nested);
  }
  return result;
}

function mergeInto(target: Record<string, unknown>, source: Record<string, unknown>): void {
  for (const [key, value] of Object.entries(source)) {
    if (DANGEROUS_KEYS.has(key)) {
      continue;
    }

    const safeValue = deepSanitizeValue(value);
    const existingValue = target[key];

    if (isPlainObject(existingValue) && isPlainObject(safeValue)) {
      mergeInto(existingValue, safeValue);
      continue;
    }

    target[key] = safeValue;
  }
}

export function stripDangerousKeys<T>(value: T): T {
  return deepSanitizeValue(value) as T;
}

export function safeAssign<T extends Record<string, unknown>>(
  target: T,
  ...sources: ReadonlyArray<unknown>
): T {
  for (const source of sources) {
    if (!isPlainObject(source)) {
      continue;
    }
    mergeInto(target, source);
  }
  return target;
}

export function safeMerge(...sources: ReadonlyArray<unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  safeAssign(result, ...sources);
  return result;
}

export function safeJsonParse<T = unknown>(input: string): T | null {
  try {
    const parsed = JSON.parse(input) as T;
    return stripDangerousKeys(parsed);
  } catch {
    return null;
  }
}
