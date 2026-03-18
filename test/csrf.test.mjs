import assert from "node:assert/strict";
import test from "node:test";

import { createCsrfFetch, getCookie, getCsrfToken, getMetaContent } from "../dist/index.js";

function withDocument(mockDocument, fn) {
  const oldDocument = globalThis.document;
  try {
    globalThis.document = mockDocument;
    return fn();
  } finally {
    globalThis.document = oldDocument;
  }
}

async function withFetch(mockFetch, fn) {
  const oldFetch = globalThis.fetch;
  try {
    globalThis.fetch = mockFetch;
    return await fn();
  } finally {
    globalThis.fetch = oldFetch;
  }
}

test("cookie/meta/token utilities resolve token in expected order", () => {
  withDocument(
    {
      cookie: "a=1; csrf-token=cookie-token",
      querySelector(selector) {
        if (selector === 'meta[name="csrf-token"]') {
          return {
            getAttribute(name) {
              return name === "content" ? "meta-token" : null;
            }
          };
        }
        return null;
      }
    },
    () => {
      assert.equal(getCookie("csrf-token"), "cookie-token");
      assert.equal(getMetaContent("csrf-token"), "meta-token");
      assert.equal(getCsrfToken(), "meta-token");
      assert.equal(getCsrfToken({ explicitToken: "explicit-token" }), "explicit-token");
    }
  );
});

test("createCsrfFetch attaches CSRF header for unsafe same-origin requests", async () => {
  const calls = [];
  const csrfFetch = createCsrfFetch({
    explicitToken: "token-123",
    baseOrigin: "https://app.example.com"
  });

  await withFetch(async (request) => {
    calls.push(request);
    return new Response("ok", { status: 200 });
  }, () => csrfFetch("https://app.example.com/api/profile", { method: "POST" }));

  assert.equal(calls.length, 1);
  assert.equal(calls[0].headers.get("X-CSRF-Token"), "token-123");
});

test("createCsrfFetch skips header for safe methods or cross-origin", async () => {
  const calls = [];
  const csrfFetch = createCsrfFetch({
    explicitToken: "token-123",
    baseOrigin: "https://app.example.com"
  });

  await withFetch(async (request) => {
    calls.push(request);
    return new Response("ok", { status: 200 });
  }, async () => {
    await csrfFetch("https://app.example.com/api/profile", { method: "GET" });
    await csrfFetch("https://other.example.com/api/profile", { method: "POST" });
  });

  assert.equal(calls.length, 2);
  assert.equal(calls[0].headers.get("X-CSRF-Token"), null);
  assert.equal(calls[1].headers.get("X-CSRF-Token"), null);
});

test("createCsrfFetch throws when token is missing and onMissingToken=throw", async () => {
  const csrfFetch = createCsrfFetch({
    baseOrigin: "https://app.example.com",
    onMissingToken: "throw"
  });

  await assert.rejects(
    () => csrfFetch("https://app.example.com/api/profile", { method: "POST" }),
    /CSRF token is missing/
  );
});
