export interface MessageOriginPolicy {
  allowedOrigins?: ReadonlySet<string>;
  allowedHosts?: ReadonlySet<string>;
  allowedHostSuffixes?: ReadonlySet<string>;
  allowSameOrigin?: boolean;
  baseOrigin?: string;
  allowedProtocols?: ReadonlySet<string>;
}

export interface MessageOriginPolicyInput {
  allowedOrigins?: string[];
  allowedHosts?: string[];
  allowedHostSuffixes?: string[];
  allowSameOrigin?: boolean;
  baseOrigin?: string;
  allowedProtocols?: string[];
}

const DEFAULT_ALLOWED_PROTOCOLS = new Set(["https:", "http:"]);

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

function normalizeHostSuffix(suffix: string): string {
  return suffix.trim().replace(/^\./, "").toLowerCase();
}

function isHostMatch(hostname: string, policy: MessageOriginPolicy): boolean {
  const host = hostname.toLowerCase();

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

export function createMessageOriginPolicy(input: MessageOriginPolicyInput): MessageOriginPolicy {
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
    baseOrigin: input.baseOrigin,
    allowedProtocols: input.allowedProtocols
      ? new Set(input.allowedProtocols.map((protocol) => normalizeProtocol(protocol)).filter(Boolean))
      : undefined
  };
}

export function isAllowedMessageOrigin(origin: string, policy: MessageOriginPolicy = {}): boolean {
  if (!origin || origin === "null") {
    return false;
  }

  const baseOrigin = resolveBaseOrigin(policy.baseOrigin);
  const allowSameOrigin = policy.allowSameOrigin ?? true;

  let parsed: URL;
  try {
    parsed = new URL(origin);
  } catch {
    return false;
  }

  const allowedProtocols = policy.allowedProtocols ?? DEFAULT_ALLOWED_PROTOCOLS;
  if (!setHasCaseInsensitive(allowedProtocols, parsed.protocol)) {
    return false;
  }

  if (allowSameOrigin && parsed.origin === baseOrigin) {
    return true;
  }

  if (setHasCaseInsensitive(policy.allowedOrigins, parsed.origin)) {
    return true;
  }

  return isHostMatch(parsed.hostname, policy);
}

export function createSafeMessageListener<T>(
  policy: MessageOriginPolicy,
  onMessage: (data: T, event: MessageEvent<T>) => void,
  validateData?: (data: unknown) => data is T
): (event: MessageEvent<unknown>) => void {
  return (event) => {
    if (!isAllowedMessageOrigin(event.origin, policy)) {
      return;
    }

    if (validateData && !validateData(event.data)) {
      return;
    }

    onMessage(event.data as T, event as MessageEvent<T>);
  };
}

export interface SafePostMessageOptions {
  allowedProtocols?: ReadonlySet<string>;
}

export function safePostMessage(
  targetWindow: Window,
  targetOrigin: string,
  payload: unknown,
  options: SafePostMessageOptions = {}
): void {
  if (targetOrigin === "*") {
    throw new Error("targetOrigin cannot be '*' for safePostMessage.");
  }

  let parsed: URL;
  try {
    parsed = new URL(targetOrigin);
  } catch {
    throw new Error("targetOrigin must be an absolute origin like https://example.com");
  }

  const allowedProtocols = options.allowedProtocols ?? DEFAULT_ALLOWED_PROTOCOLS;
  if (!setHasCaseInsensitive(allowedProtocols, parsed.protocol)) {
    throw new Error("targetOrigin protocol is not allowed.");
  }

  targetWindow.postMessage(payload, parsed.origin);
}
