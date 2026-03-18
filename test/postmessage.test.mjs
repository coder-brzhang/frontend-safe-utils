import assert from "node:assert/strict";
import test from "node:test";

import {
  createMessageOriginPolicy,
  createSafeMessageListener,
  isAllowedMessageOrigin,
  safePostMessage
} from "../dist/index.js";

test("message origin policy validates same-origin and white-list", () => {
  const policy = createMessageOriginPolicy({
    baseOrigin: "https://app.example.com",
    allowSameOrigin: true,
    allowedOrigins: ["https://widget.example.com"],
    allowedHostSuffixes: ["trusted.example.com"],
    allowedProtocols: ["https"]
  });

  assert.equal(isAllowedMessageOrigin("https://app.example.com", policy), true);
  assert.equal(isAllowedMessageOrigin("https://widget.example.com", policy), true);
  assert.equal(isAllowedMessageOrigin("https://x.trusted.example.com", policy), true);
  assert.equal(isAllowedMessageOrigin("http://x.trusted.example.com", policy), false);
  assert.equal(isAllowedMessageOrigin("null", policy), false);
});

test("safe listener only forwards trusted and valid messages", () => {
  const policy = createMessageOriginPolicy({
    baseOrigin: "https://app.example.com",
    allowSameOrigin: false,
    allowedOrigins: ["https://widget.example.com"]
  });

  const received = [];
  const listener = createSafeMessageListener(
    policy,
    (data) => received.push(data.type),
    (data) => !!data && typeof data === "object" && "type" in data
  );

  listener({ origin: "https://evil.example.com", data: { type: "x" } });
  listener({ origin: "https://widget.example.com", data: "bad-shape" });
  listener({ origin: "https://widget.example.com", data: { type: "ok" } });

  assert.deepEqual(received, ["ok"]);
});

test("safePostMessage enforces explicit target origin", () => {
  const calls = [];
  const targetWindow = {
    postMessage(payload, origin) {
      calls.push({ payload, origin });
    }
  };

  safePostMessage(targetWindow, "https://widget.example.com/path", { ok: true });
  assert.deepEqual(calls, [{ payload: { ok: true }, origin: "https://widget.example.com" }]);

  assert.throws(() => safePostMessage(targetWindow, "*", { ok: true }), /cannot be '\*'/);
  assert.throws(() => safePostMessage(targetWindow, "javascript:alert(1)", { ok: true }), /not allowed/);
});
