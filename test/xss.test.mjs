import assert from "node:assert/strict";
import test from "node:test";

import { escapeHtml, safeSetHTML, safeSetText, sanitizeHtml, sanitizeUrl } from "../dist/index.js";

test("escapeHtml escapes dangerous characters", () => {
  assert.equal(escapeHtml(`<script>alert('x') & \"y\"</script>`), "&lt;script&gt;alert(&#39;x&#39;) &amp; &quot;y&quot;&lt;/script&gt;");
});

test("sanitizeUrl allows safe targets and blocks dangerous ones", () => {
  assert.equal(sanitizeUrl("/profile"), "/profile");
  assert.equal(sanitizeUrl("https://example.com/x"), "https://example.com/x");
  assert.equal(sanitizeUrl("javascript:alert(1)"), null);
  assert.equal(sanitizeUrl("//evil.example.com"), null);
});

test("sanitizeHtml falls back to escaping when DOMParser is unavailable", () => {
  const oldDomParser = globalThis.DOMParser;
  try {
    // Force non-browser fallback branch.
    globalThis.DOMParser = undefined;
    const output = sanitizeHtml('<img src=x onerror=alert(1)>');
    assert.equal(output, "&lt;img src=x onerror=alert(1)&gt;");
  } finally {
    globalThis.DOMParser = oldDomParser;
  }
});

test("safeSetText and safeSetHTML write sanitized values", () => {
  const element = { innerHTML: "", textContent: "" };

  safeSetText(element, "plain-text");
  assert.equal(element.textContent, "plain-text");

  const oldDomParser = globalThis.DOMParser;
  try {
    globalThis.DOMParser = undefined;
    safeSetHTML(element, '<svg onload=alert(1)>');
    assert.equal(element.innerHTML, "&lt;svg onload=alert(1)&gt;");
  } finally {
    globalThis.DOMParser = oldDomParser;
  }
});
