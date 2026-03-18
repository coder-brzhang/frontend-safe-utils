export interface SanitizerOptions {
  allowedTags?: ReadonlySet<string>;
  allowedAttrs?: ReadonlySet<string>;
  perTagAllowedAttrs?: Readonly<Record<string, ReadonlySet<string>>>;
  allowedUrlProtocols?: ReadonlySet<string>;
}

const DEFAULT_ALLOWED_TAGS = new Set([
  "a",
  "b",
  "blockquote",
  "br",
  "code",
  "em",
  "i",
  "li",
  "ol",
  "p",
  "pre",
  "span",
  "strong",
  "u",
  "ul"
]);

const DEFAULT_ALLOWED_ATTRS = new Set([
  "class",
  "title",
  "aria-label",
  "aria-hidden",
  "role"
]);

const DEFAULT_PER_TAG_ALLOWED_ATTRS: Record<string, ReadonlySet<string>> = {
  a: new Set(["href", "target", "rel"])
};

const URL_ATTRS = new Set(["href", "src", "action", "formaction"]);

const DEFAULT_ALLOWED_URL_PROTOCOLS = new Set(["http:", "https:", "mailto:", "tel:"]);

const HTML_ESCAPE_MAP: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
};

export function escapeHtml(input: string): string {
  return input.replace(/[&<>"']/g, (char) => HTML_ESCAPE_MAP[char]);
}

export function sanitizeUrl(
  candidate: string,
  allowedProtocols: ReadonlySet<string> = DEFAULT_ALLOWED_URL_PROTOCOLS
): string | null {
  const trimmed = candidate.trim();
  if (!trimmed) {
    return null;
  }

  if (/[\u0000-\u001F\u007F]/.test(trimmed)) {
    return null;
  }

  if (trimmed.startsWith("//")) {
    return null;
  }

  if (/^\/(?!\/)/.test(trimmed) || trimmed.startsWith("#") || trimmed.startsWith("?")) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed, "https://safe.local");
    if (parsed.origin === "https://safe.local" && !trimmed.includes(":")) {
      return trimmed;
    }
    if (!allowedProtocols.has(parsed.protocol)) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function sanitizeHtml(input: string, options: SanitizerOptions = {}): string {
  if (typeof DOMParser === "undefined") {
    return escapeHtml(input);
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(input, "text/html");

  const allowedTags = options.allowedTags ?? DEFAULT_ALLOWED_TAGS;
  const allowedAttrs = options.allowedAttrs ?? DEFAULT_ALLOWED_ATTRS;
  const perTagAllowedAttrs = options.perTagAllowedAttrs ?? DEFAULT_PER_TAG_ALLOWED_ATTRS;
  const allowedUrlProtocols = options.allowedUrlProtocols ?? DEFAULT_ALLOWED_URL_PROTOCOLS;

  const elements = Array.from(doc.body.querySelectorAll("*"));

  for (const element of elements) {
    const tag = element.tagName.toLowerCase();

    if (!allowedTags.has(tag)) {
      const textNode = doc.createTextNode(element.textContent ?? "");
      element.replaceWith(textNode);
      continue;
    }

    const tagAllowedAttrs = perTagAllowedAttrs[tag] ?? new Set<string>();
    const attrs = Array.from(element.attributes);

    for (const attr of attrs) {
      const name = attr.name.toLowerCase();
      const value = attr.value;
      const isEventHandler = name.startsWith("on");
      const isStyle = name === "style";
      const allowedByGlobal = allowedAttrs.has(name);
      const allowedByTag = tagAllowedAttrs.has(name);

      if (isEventHandler || isStyle || (!allowedByGlobal && !allowedByTag)) {
        element.removeAttribute(attr.name);
        continue;
      }

      if (URL_ATTRS.has(name)) {
        const safeUrl = sanitizeUrl(value, allowedUrlProtocols);
        if (!safeUrl) {
          element.removeAttribute(attr.name);
          continue;
        }
        element.setAttribute(attr.name, safeUrl);
      }
    }

    if (tag === "a" && element.getAttribute("target") === "_blank") {
      const rel = element.getAttribute("rel") ?? "";
      const tokens = new Set(rel.split(/\s+/).filter(Boolean));
      tokens.add("noopener");
      tokens.add("noreferrer");
      element.setAttribute("rel", Array.from(tokens).join(" "));
    }
  }

  return doc.body.innerHTML;
}

export function safeSetHTML(
  element: Element,
  untrustedHtml: string,
  options?: SanitizerOptions
): void {
  element.innerHTML = sanitizeHtml(untrustedHtml, options);
}

export function safeSetText(element: Node, text: string): void {
  element.textContent = text;
}
