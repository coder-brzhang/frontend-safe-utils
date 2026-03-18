import { sanitizeUrl } from "./xss.js";
import { isAllowedOrigin, isSameOrigin } from "./url.js";

export interface SafeWindowOpenOptions {
  allowedOrigins?: ReadonlySet<string>;
  baseOrigin?: string;
  target?: "_blank" | "_self" | "_parent" | "_top";
  noopener?: boolean;
  noreferrer?: boolean;
  features?: string;
  allowedProtocols?: ReadonlySet<string>;
}

const DEFAULT_ALLOWED_PROTOCOLS = new Set(["https:", "http:"]);

function resolveBaseOrigin(baseOrigin?: string): string {
  if (baseOrigin) {
    return baseOrigin;
  }
  if (typeof window !== "undefined") {
    return window.location.origin;
  }
  return "https://localhost";
}

export function isAllowedNavigationTarget(
  candidate: string,
  options: Pick<SafeWindowOpenOptions, "allowedOrigins" | "baseOrigin" | "allowedProtocols"> = {}
): boolean {
  const sanitized = sanitizeUrl(candidate, options.allowedProtocols ?? DEFAULT_ALLOWED_PROTOCOLS);
  if (!sanitized) {
    return false;
  }

  const baseOrigin = resolveBaseOrigin(options.baseOrigin);
  const sameOrigin = isSameOrigin(sanitized, baseOrigin);
  if (sameOrigin) {
    return true;
  }

  if (!options.allowedOrigins || options.allowedOrigins.size === 0) {
    return false;
  }

  return isAllowedOrigin(sanitized, options.allowedOrigins, baseOrigin);
}

export function safeWindowOpen(
  candidate: string,
  options: SafeWindowOpenOptions = {}
): Window | null {
  if (typeof window === "undefined") {
    return null;
  }

  const sanitized = sanitizeUrl(candidate, options.allowedProtocols ?? DEFAULT_ALLOWED_PROTOCOLS);
  if (!sanitized) {
    return null;
  }

  if (!isAllowedNavigationTarget(sanitized, options)) {
    return null;
  }

  const target = options.target ?? "_blank";
  const noopener = options.noopener ?? true;
  const noreferrer = options.noreferrer ?? true;

  const featureSet = new Set(
    (options.features ?? "")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean)
  );

  if (noopener) {
    featureSet.add("noopener");
  }

  if (noreferrer) {
    featureSet.add("noreferrer");
  }

  const finalFeatures = Array.from(featureSet).join(",");
  return window.open(sanitized, target, finalFeatures);
}
