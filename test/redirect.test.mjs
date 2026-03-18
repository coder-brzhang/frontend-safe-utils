import assert from "node:assert/strict";
import test from "node:test";

import {
  createRedirectPolicy,
  getSafeRedirectFromSearch,
  isAllowedRedirectTarget,
  normalizeSafeRedirectTarget
} from "../dist/index.js";

test("redirect policy allows same-origin relative target", () => {
  const policy = createRedirectPolicy({
    baseOrigin: "https://app.example.com",
    fallbackPath: "/home",
    allowSameOrigin: true
  });

  const result = normalizeSafeRedirectTarget("https://app.example.com/account?a=1#x", policy);
  assert.equal(result, "/account?a=1#x");
});

test("redirect policy supports white-list by origin/host/suffix", () => {
  const policy = createRedirectPolicy({
    baseOrigin: "https://app.example.com",
    fallbackPath: "/home",
    allowSameOrigin: false,
    allowedOrigins: ["https://PARTNER.example.com"],
    allowedHosts: ["id.trusted.example.com"],
    allowedHostSuffixes: ["trusted.example.com"],
    allowedProtocols: ["https"]
  });

  assert.equal(normalizeSafeRedirectTarget("https://partner.example.com/welcome", policy), "https://partner.example.com/welcome");
  assert.equal(normalizeSafeRedirectTarget("https://id.trusted.example.com/login", policy), "https://id.trusted.example.com/login");
  assert.equal(normalizeSafeRedirectTarget("https://sub.trusted.example.com/x", policy), "https://sub.trusted.example.com/x");
  assert.equal(normalizeSafeRedirectTarget("http://sub.trusted.example.com/x", policy), "/home");
});

test("redirect blocks unsafe inputs and reports allowed flag", () => {
  const policy = createRedirectPolicy({
    baseOrigin: "https://app.example.com",
    fallbackPath: "/home",
    allowSameOrigin: false,
    allowedOrigins: ["https://safe.example.com"]
  });

  assert.equal(isAllowedRedirectTarget("javascript:alert(1)", policy), false);
  assert.equal(isAllowedRedirectTarget("https://safe.example.com/ok", policy), true);
  assert.equal(normalizeSafeRedirectTarget("//evil.example.com", policy), "/home");
});

test("getSafeRedirectFromSearch reads and sanitizes redirect param", () => {
  const policy = createRedirectPolicy({
    baseOrigin: "https://app.example.com",
    fallbackPath: "/fallback",
    allowedOrigins: ["https://safe.example.com"]
  });

  const ok = getSafeRedirectFromSearch("?next=https://safe.example.com/path", "next", policy);
  const bad = getSafeRedirectFromSearch("?next=https://evil.example.com/path", "next", policy);

  assert.equal(ok, "https://safe.example.com/path");
  assert.equal(bad, "/fallback");
});
