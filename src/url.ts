export type QueryValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | Array<string | number | boolean | null | undefined>;

export type QueryParams = Record<string, QueryValue>;

export interface BuildUrlOptions {
  baseOrigin?: string;
  pathSegments?: string[];
  query?: QueryParams;
  hash?: string;
}

function resolveBaseOrigin(baseOrigin?: string): string {
  if (baseOrigin) {
    return baseOrigin;
  }
  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin;
  }
  return "https://localhost";
}

function normalizePathSegment(segment: string): string {
  return encodeURIComponent(segment).replace(/%2F/gi, "");
}

export function joinPathSegments(...segments: string[]): string {
  const cleaned = segments
    .flatMap((segment) => segment.split("/"))
    .map((item) => item.trim())
    .filter(Boolean)
    .map(normalizePathSegment);

  return `/${cleaned.join("/")}`;
}

export function appendQueryParams(url: URL, query: QueryParams = {}): URL {
  for (const [key, rawValue] of Object.entries(query)) {
    if (rawValue === null || rawValue === undefined) {
      continue;
    }

    const values = Array.isArray(rawValue) ? rawValue : [rawValue];
    for (const value of values) {
      if (value === null || value === undefined) {
        continue;
      }
      url.searchParams.append(key, String(value));
    }
  }
  return url;
}

export function buildUrl(base: string | URL, options: BuildUrlOptions = {}): string {
  const baseUrl =
    base instanceof URL
      ? new URL(base.toString())
      : new URL(base, resolveBaseOrigin(options.baseOrigin));

  if (options.pathSegments && options.pathSegments.length > 0) {
    const suffix = joinPathSegments(...options.pathSegments);
    baseUrl.pathname = `${baseUrl.pathname.replace(/\/$/, "")}${suffix}`;
  }

  if (options.query) {
    appendQueryParams(baseUrl, options.query);
  }

  if (options.hash) {
    baseUrl.hash = options.hash.startsWith("#") ? options.hash : `#${options.hash}`;
  }

  return baseUrl.toString();
}

export function isSameOrigin(url: string | URL, baseOrigin?: string): boolean {
  const origin = resolveBaseOrigin(baseOrigin);
  const parsed = url instanceof URL ? new URL(url.toString()) : new URL(url, origin);
  return parsed.origin === origin;
}

export function isAllowedOrigin(
  url: string | URL,
  allowedOrigins: ReadonlySet<string>,
  baseOrigin?: string
): boolean {
  const origin = resolveBaseOrigin(baseOrigin);
  const parsed = url instanceof URL ? new URL(url.toString()) : new URL(url, origin);
  return allowedOrigins.has(parsed.origin);
}
