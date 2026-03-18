import assert from "node:assert/strict";
import test from "node:test";

import { appendQueryParams, buildUrl, isAllowedOrigin, isSameOrigin, joinPathSegments } from "../dist/index.js";

test("joinPathSegments normalizes slashes and encodes segments", () => {
  const result = joinPathSegments("/api/", "users", "a b", "//x");
  assert.equal(result, "/api/users/a%20b/x");
});

test("appendQueryParams appends arrays and skips nullish", () => {
  const url = new URL("https://example.com/a");
  appendQueryParams(url, { q: "k", page: 1, tags: ["a", "b", null], empty: null });
  assert.equal(url.toString(), "https://example.com/a?q=k&page=1&tags=a&tags=b");
});

test("buildUrl builds path/query/hash safely", () => {
  const url = buildUrl("/api", {
    baseOrigin: "https://app.example.com",
    pathSegments: ["v1", "users", "u/1"],
    query: { q: "x", ok: true },
    hash: "section"
  });

  assert.equal(url, "https://app.example.com/api/v1/users/u/1?q=x&ok=true#section");
});

test("origin checks work for same-origin and allow-list", () => {
  assert.equal(isSameOrigin("/x", "https://app.example.com"), true);
  assert.equal(isSameOrigin("https://evil.example.com", "https://app.example.com"), false);

  const allowed = new Set(["https://a.example.com"]);
  assert.equal(isAllowedOrigin("https://a.example.com/p", allowed, "https://app.example.com"), true);
  assert.equal(isAllowedOrigin("https://b.example.com/p", allowed, "https://app.example.com"), false);
});
