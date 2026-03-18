import assert from "node:assert/strict";
import test from "node:test";

import { safeAssign, safeJsonParse, safeMerge, stripDangerousKeys } from "../dist/index.js";

test("stripDangerousKeys removes prototype pollution vectors", () => {
  const source = {
    ok: 1,
    __proto__: { polluted: "yes" },
    nested: {
      constructor: { bad: true },
      keep: 2
    }
  };

  const out = stripDangerousKeys(source);
  assert.equal(out.ok, 1);
  assert.equal(out.nested.keep, 2);
  assert.equal(Object.prototype.polluted, undefined);
  assert.equal(Object.hasOwn(out.nested, "constructor"), false);
});

test("safeAssign and safeMerge deep merge plain objects", () => {
  const target = { a: { b: 1 }, x: 1 };
  safeAssign(target, { a: { c: 2 } }, { y: 3 });
  assert.deepEqual(target, { a: { b: 1, c: 2 }, x: 1, y: 3 });

  const merged = safeMerge({ a: 1 }, { b: 2 }, { nested: { k: true } });
  assert.deepEqual(merged, { a: 1, b: 2, nested: { k: true } });
});

test("safeJsonParse returns null on invalid input and strips dangerous keys", () => {
  const bad = safeJsonParse("{bad json");
  assert.equal(bad, null);

  const parsed = safeJsonParse('{"ok":1,"nested":{"__proto__":{"polluted":1}}}');
  assert.deepEqual(parsed, { ok: 1, nested: {} });
  assert.equal(Object.prototype.polluted, undefined);
});
