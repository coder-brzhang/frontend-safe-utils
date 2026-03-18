export interface CsrfTokenOptions {
  explicitToken?: string;
  metaNames?: string[];
  cookieNames?: string[];
}

export interface CsrfFetchOptions extends CsrfTokenOptions {
  headerName?: string;
  safeMethods?: ReadonlySet<string>;
  sameOriginOnly?: boolean;
  baseOrigin?: string;
  credentials?: RequestCredentials;
  onMissingToken?: "throw" | "omit";
}

const DEFAULT_META_NAMES = ["csrf-token", "xsrf-token", "_csrf"];
const DEFAULT_COOKIE_NAMES = ["csrf-token", "XSRF-TOKEN", "_csrf"];
const DEFAULT_SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS", "TRACE"]);

function resolveBaseOrigin(baseOrigin?: string): string {
  if (baseOrigin) {
    return baseOrigin;
  }
  if (typeof window !== "undefined") {
    return window.location.origin;
  }
  return "https://localhost";
}

export function getCookie(name: string): string | undefined {
  if (typeof document === "undefined") {
    return undefined;
  }

  const pairs = document.cookie.split(";");
  for (const pair of pairs) {
    const [rawKey, ...rest] = pair.trim().split("=");
    if (rawKey === name) {
      return decodeURIComponent(rest.join("="));
    }
  }
  return undefined;
}

export function getMetaContent(name: string): string | undefined {
  if (typeof document === "undefined") {
    return undefined;
  }
  const escaped = name.replace(/"/g, "\\\"");
  const element = document.querySelector(`meta[name="${escaped}"]`);
  const content = element?.getAttribute("content")?.trim();
  return content || undefined;
}

export function getCsrfToken(options: CsrfTokenOptions = {}): string | undefined {
  if (options.explicitToken && options.explicitToken.trim()) {
    return options.explicitToken.trim();
  }

  const metaNames = options.metaNames ?? DEFAULT_META_NAMES;
  for (const name of metaNames) {
    const token = getMetaContent(name);
    if (token) {
      return token;
    }
  }

  const cookieNames = options.cookieNames ?? DEFAULT_COOKIE_NAMES;
  for (const name of cookieNames) {
    const token = getCookie(name);
    if (token) {
      return token;
    }
  }

  return undefined;
}

function isSafeMethod(method: string, safeMethods: ReadonlySet<string>): boolean {
  return safeMethods.has(method.toUpperCase());
}

function shouldAttachCsrfHeader(
  request: Request,
  options: {
    sameOriginOnly: boolean;
    safeMethods: ReadonlySet<string>;
    baseOrigin?: string;
  }
): boolean {
  if (isSafeMethod(request.method, options.safeMethods)) {
    return false;
  }

  if (!options.sameOriginOnly) {
    return true;
  }

  const base = resolveBaseOrigin(options.baseOrigin);
  const url = new URL(request.url, base);
  return url.origin === base;
}

export function createCsrfFetch(options: CsrfFetchOptions = {}) {
  const headerName = options.headerName ?? "X-CSRF-Token";
  const safeMethods = options.safeMethods ?? DEFAULT_SAFE_METHODS;
  const sameOriginOnly = options.sameOriginOnly ?? true;
  const onMissingToken = options.onMissingToken ?? "throw";

  return async function csrfFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
    const request = new Request(input, init);

    if (!shouldAttachCsrfHeader(request, { safeMethods, sameOriginOnly, baseOrigin: options.baseOrigin })) {
      return fetch(request);
    }

    const token = getCsrfToken(options);
    if (!token) {
      if (onMissingToken === "throw") {
        throw new Error("CSRF token is missing for unsafe request.");
      }
      return fetch(request);
    }

    const headers = new Headers(request.headers);
    headers.set(headerName, token);

    const patchedRequest = new Request(request, {
      headers,
      credentials: options.credentials ?? request.credentials
    });

    return fetch(patchedRequest);
  };
}
