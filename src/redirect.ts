import { isSameOrigin } from "./url.js";

export interface RedirectPolicy {
  allowedOrigins?: ReadonlySet<string>;
  allowedHosts?: ReadonlySet<string>;
  allowedHostSuffixes?: ReadonlySet<string>;
  allowSameOrigin?: boolean;
  fallbackPath?: string;
  baseOrigin?: string;
  returnRelativeForSameOrigin?: boolean;
  allowedProtocols?: ReadonlySet<string>;
}

export interface RedirectPolicyInput {
  allowedOrigins?: string[];
  allowedHosts?: string[];
  allowedHostSuffixes?: string[];
  allowSameOrigin?: boolean;
  fallbackPath?: string;
  baseOrigin?: string;
  returnRelativeForSameOrigin?: boolean;
  allowedProtocols?: string[];
}

const DEFAULT_POLICY: Required<
  Pick<
    RedirectPolicy,
    "allowSameOrigin" | "fallbackPath" | "returnRelativeForSameOrigin" | "allowedProtocols"
  >
> = {
  allowSameOrigin: true,
  fallbackPath: "/",
  returnRelativeForSameOrigin: true,
  allowedProtocols: new Set(["http:", "https:"])
};

function normalizeProtocol(protocol: string): string {
  const trimmed = protocol.trim().toLowerCase();
  if (!trimmed) {
    return trimmed;
  }
  return trimmed.endsWith(":") ? trimmed : `${trimmed}:`;
}

function setHasCaseInsensitive(values: ReadonlySet<string> | undefined, target: string): boolean {
  if (!values || values.size === 0) {
    return false;
  }
  const normalizedTarget = target.toLowerCase();
  for (const value of values) {
    if (value.trim().toLowerCase() === normalizedTarget) {
      return true;
    }
  }
  return false;
}

function resolveBaseOrigin(baseOrigin?: string): string {
  if (baseOrigin) {
    return baseOrigin;
  }
  if (typeof window !== "undefined") {
    return window.location.origin;
  }
  return "https://localhost";
}

function buildFallback(policy: RedirectPolicy): string {
  return policy.fallbackPath ?? DEFAULT_POLICY.fallbackPath;
}

function normalizeHostSuffix(suffix: string): string {
  return suffix.replace(/^\./, "").trim().toLowerCase();
}

function isHostAllowed(parsed: URL, policy: RedirectPolicy): boolean {
  const host = parsed.hostname.toLowerCase();

  if (setHasCaseInsensitive(policy.allowedHosts, host)) {
    return true;
  }

  if (!policy.allowedHostSuffixes || policy.allowedHostSuffixes.size === 0) {
    return false;
  }

  for (const rawSuffix of policy.allowedHostSuffixes) {
    const suffix = normalizeHostSuffix(rawSuffix);
    if (!suffix) {
      continue;
    }
    if (host === suffix || host.endsWith(`.${suffix}`)) {
      return true;
    }
  }

  return false;
}

function evaluateRedirectCandidate(
  candidate: string,
  policy: RedirectPolicy
): { allowed: boolean; target: string } {
  const trimmed = candidate.trim();
  if (!trimmed) {
    return { allowed: false, target: buildFallback(policy) };
  }

  if (trimmed.startsWith("//")) {
    return { allowed: false, target: buildFallback(policy) };
  }

  const origin = resolveBaseOrigin(policy.baseOrigin);

  let parsed: URL;
  try {
    parsed = new URL(trimmed, origin);
  } catch {
    return { allowed: false, target: buildFallback(policy) };
  }

  const allowedProtocols = policy.allowedProtocols ?? DEFAULT_POLICY.allowedProtocols;
  if (!setHasCaseInsensitive(allowedProtocols, parsed.protocol)) {
    return { allowed: false, target: buildFallback(policy) };
  }

  const sameOrigin = isSameOrigin(parsed, origin);
  const allowSameOrigin = policy.allowSameOrigin ?? DEFAULT_POLICY.allowSameOrigin;

  if (sameOrigin && allowSameOrigin) {
    if (policy.returnRelativeForSameOrigin ?? DEFAULT_POLICY.returnRelativeForSameOrigin) {
      return { allowed: true, target: `${parsed.pathname}${parsed.search}${parsed.hash}` };
    }
    return { allowed: true, target: parsed.toString() };
  }

  if (setHasCaseInsensitive(policy.allowedOrigins, parsed.origin)) {
    return { allowed: true, target: parsed.toString() };
  }

  if (isHostAllowed(parsed, policy)) {
    return { allowed: true, target: parsed.toString() };
  }

  return { allowed: false, target: buildFallback(policy) };
}

export function createRedirectPolicy(input: RedirectPolicyInput): RedirectPolicy {
  return {
    allowedOrigins: input.allowedOrigins ? new Set(input.allowedOrigins) : undefined,
    allowedHosts: input.allowedHosts
      ? new Set(input.allowedHosts.map((host) => host.trim().toLowerCase()).filter(Boolean))
      : undefined,
    allowedHostSuffixes: input.allowedHostSuffixes
      ? new Set(
          input.allowedHostSuffixes
            .map((suffix) => normalizeHostSuffix(suffix))
            .filter(Boolean)
        )
      : undefined,
    allowSameOrigin: input.allowSameOrigin,
    fallbackPath: input.fallbackPath,
    baseOrigin: input.baseOrigin,
    returnRelativeForSameOrigin: input.returnRelativeForSameOrigin,
    allowedProtocols: input.allowedProtocols
      ? new Set(input.allowedProtocols.map((protocol) => normalizeProtocol(protocol)).filter(Boolean))
      : undefined
  };
}

export function normalizeSafeRedirectTarget(candidate: string, policy: RedirectPolicy = {}): string {
  return evaluateRedirectCandidate(candidate, policy).target;
}

export function isAllowedRedirectTarget(candidate: string, policy: RedirectPolicy = {}): boolean {
  return evaluateRedirectCandidate(candidate, policy).allowed;
}

export function getSafeRedirectFromSearch(
  search: string | URLSearchParams,
  key = "redirect",
  policy: RedirectPolicy = {}
): string {
  const params = typeof search === "string" ? new URLSearchParams(search) : search;
  const value = params.get(key) ?? "";
  return normalizeSafeRedirectTarget(value, policy);
}

export function redirectTo(candidate: string, policy?: RedirectPolicy): void {
  const target = normalizeSafeRedirectTarget(candidate, policy);
  window.location.assign(target);
}

export function replaceWithRedirect(candidate: string, policy?: RedirectPolicy): void {
  const target = normalizeSafeRedirectTarget(candidate, policy);
  window.location.replace(target);
}
