import assert from "node:assert/strict";
import test from "node:test";

import { validateFile, validateFiles } from "../dist/index.js";

test("validateFile accepts allowed image file", () => {
  const file = new File(["abc"], "avatar.png", { type: "image/png" });
  const result = validateFile(file, {
    maxFileSizeBytes: 1024,
    allowedMimeTypes: new Set(["image/*"]),
    allowedExtensions: new Set(["png", "jpg"])
  });

  assert.equal(result.ok, true);
  assert.equal(result.errors.length, 0);
});

test("validateFile blocks dangerous extension and wrong mime", () => {
  const file = new File(["console.log(1)"], "payload.js", { type: "application/javascript" });
  const result = validateFile(file, {
    allowedMimeTypes: new Set(["image/*"])
  });

  const codes = result.errors.map((e) => e.code);
  assert.equal(result.ok, false);
  assert.match(codes.join(","), /extension_blocked/);
  assert.match(codes.join(","), /mime_not_allowed/);
});

test("validateFiles enforces file count and total size", () => {
  const f1 = new File(["12345"], "a.txt", { type: "text/plain" });
  const f2 = new File(["67890"], "b.txt", { type: "text/plain" });
  const f3 = new File(["extra"], "c.txt", { type: "text/plain" });

  const result = validateFiles([f1, f2, f3], {
    maxFileCount: 2,
    maxTotalSizeBytes: 8
  });

  const codes = result.errors.map((e) => e.code);
  assert.equal(result.ok, false);
  assert.match(codes.join(","), /file_count_exceeded/);
  assert.match(codes.join(","), /total_size_exceeded/);
});
