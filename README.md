# frontend-safe-utils

一个面向前端的 TypeScript 安全工具集，覆盖常见风险场景：

- XSS（HTML 注入、危险协议 URL、`innerHTML` 误用）
- CSRF（状态变更请求缺少 token）
- URL 拼接（手拼 path/query 引发编码和跳转问题）
- Open Redirect（`next`/`redirect` 参数被利用）
- `postMessage`（未校验 `origin`）
- `window.open`（反向 tabnabbing）
- 原型污染（合并不可信 JSON）
- 文件上传前置校验（类型/扩展名/大小）

## 质量保证（测试驱动）

- 测试策略：核心安全能力全部由自动化测试覆盖（允许/拒绝/边界场景）
- 质量门禁：`npm test` 必须通过（会先 `build`，再执行 Node 原生测试）
- 当前基线：`28/28` 用例通过（`100%` 通过率）

```bash
npm test
```

## 安装

```bash
npm i frontend-safe-utils
```

## 快速示例

### 1) XSS 防护

```ts
import { safeSetHTML, safeSetText, sanitizeUrl } from "frontend-safe-utils";

safeSetText(document.querySelector("#name")!, userInputName);
safeSetHTML(document.querySelector("#content")!, userInputHtml);

const safeHref = sanitizeUrl(userInputHref);
if (safeHref) link.href = safeHref;
```

### 2) URL 安全拼接

```ts
import { buildUrl } from "frontend-safe-utils";

const apiUrl = buildUrl("/api", {
  pathSegments: ["v1", "users", userId],
  query: { q: keyword, page: 1, tags: ["a", "b"] }
});
```

### 3) Redirect 白名单（支持）

```ts
import { createRedirectPolicy, getSafeRedirectFromSearch, redirectTo } from "frontend-safe-utils";

const redirectPolicy = createRedirectPolicy({
  fallbackPath: "/dashboard",
  allowSameOrigin: true,
  allowedOrigins: ["https://partner.example.com"],
  allowedHostSuffixes: ["trusted.example.com"],
  allowedProtocols: ["https:"]
});

const target = getSafeRedirectFromSearch(window.location.search, "next", redirectPolicy);
redirectTo(target, redirectPolicy);
```

### 4) CSRF 防护

```ts
import { createCsrfFetch } from "frontend-safe-utils";

const csrfFetch = createCsrfFetch({
  headerName: "X-CSRF-Token",
  sameOriginOnly: true,
  onMissingToken: "throw"
});

await csrfFetch("/api/profile", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ nickname: "alice" })
});
```

### 5) postMessage 源校验

```ts
import { createSafeMessageListener } from "frontend-safe-utils";

const onMessage = createSafeMessageListener(
  {
    allowedOrigins: new Set(["https://widget.example.com"]),
    allowSameOrigin: true
  },
  (data) => {
    console.log("trusted message", data);
  },
  (data): data is { type: string } => !!data && typeof data === "object" && "type" in data
);

window.addEventListener("message", onMessage);
```

### 6) window.open 安全打开

```ts
import { safeWindowOpen } from "frontend-safe-utils";

safeWindowOpen("https://docs.example.com", {
  allowedOrigins: new Set(["https://docs.example.com"]),
  target: "_blank"
});
```

### 7) 防原型污染合并

```ts
import { safeMerge, safeJsonParse } from "frontend-safe-utils";

const payload = safeJsonParse<Record<string, unknown>>(rawJson) ?? {};
const finalConfig = safeMerge(defaultConfig, payload);
```

### 8) 上传文件校验

```ts
import { validateFiles } from "frontend-safe-utils";

const result = validateFiles(fileInput.files ?? [], {
  maxFileCount: 5,
  maxFileSizeBytes: 2 * 1024 * 1024,
  maxTotalSizeBytes: 8 * 1024 * 1024,
  allowedMimeTypes: new Set(["image/*"]),
  allowedExtensions: new Set(["png", "jpg", "jpeg", "webp"])
});

if (!result.ok) {
  console.error(result.errors);
}
```

## API

- `escapeHtml` `sanitizeUrl` `sanitizeHtml` `safeSetHTML` `safeSetText`
- `joinPathSegments` `appendQueryParams` `buildUrl` `isSameOrigin` `isAllowedOrigin`
- `createRedirectPolicy` `normalizeSafeRedirectTarget` `isAllowedRedirectTarget` `getSafeRedirectFromSearch` `redirectTo` `replaceWithRedirect`
- `getCookie` `getMetaContent` `getCsrfToken` `createCsrfFetch`
- `createMessageOriginPolicy` `isAllowedMessageOrigin` `createSafeMessageListener` `safePostMessage`
- `isAllowedNavigationTarget` `safeWindowOpen`
- `stripDangerousKeys` `safeAssign` `safeMerge` `safeJsonParse`
- `validateFile` `validateFiles`

## 本地开发

```bash
npm install
npm run check
npm run build
npm test
```
