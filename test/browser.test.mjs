import assert from "node:assert/strict";
import test from "node:test";

import { isAllowedNavigationTarget, safeWindowOpen } from "../dist/index.js";

function withWindow(mockWindow, fn) {
  const oldWindow = globalThis.window;
  try {
    globalThis.window = mockWindow;
    return fn();
  } finally {
    globalThis.window = oldWindow;
  }
}

test("isAllowedNavigationTarget allows same-origin and configured origin", () => {
  assert.equal(
    isAllowedNavigationTarget("/docs", { baseOrigin: "https://app.example.com" }),
    true
  );

  assert.equal(
    isAllowedNavigationTarget("https://docs.example.com", {
      baseOrigin: "https://app.example.com",
      allowedOrigins: new Set(["https://docs.example.com"])
    }),
    true
  );

  assert.equal(
    isAllowedNavigationTarget("javascript:alert(1)", { baseOrigin: "https://app.example.com" }),
    false
  );
});

test("safeWindowOpen calls window.open with noopener/noreferrer", () => {
  const calls = [];

  const opened = withWindow(
    {
      location: { origin: "https://app.example.com" },
      open(url, target, features) {
        calls.push({ url, target, features });
        return { closed: false };
      }
    },
    () =>
      safeWindowOpen("https://docs.example.com/path", {
        allowedOrigins: new Set(["https://docs.example.com"]),
        target: "_blank",
        features: "popup=yes"
      })
  );

  assert.deepEqual(opened, { closed: false });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://docs.example.com/path");
  assert.equal(calls[0].target, "_blank");
  assert.match(calls[0].features, /noopener/);
  assert.match(calls[0].features, /noreferrer/);
  assert.match(calls[0].features, /popup=yes/);
});

test("safeWindowOpen returns null for disallowed target", () => {
  const result = withWindow(
    {
      location: { origin: "https://app.example.com" },
      open() {
        throw new Error("should not be called");
      }
    },
    () =>
      safeWindowOpen("https://evil.example.com", {
        allowedOrigins: new Set(["https://docs.example.com"])
      })
  );

  assert.equal(result, null);
});
