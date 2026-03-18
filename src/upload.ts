export interface FileValidationOptions {
  maxFileSizeBytes?: number;
  maxTotalSizeBytes?: number;
  maxFileCount?: number;
  allowedMimeTypes?: ReadonlySet<string>;
  allowedExtensions?: ReadonlySet<string>;
  blockedExtensions?: ReadonlySet<string>;
}

export interface FileValidationError {
  code:
    | "file_count_exceeded"
    | "file_size_exceeded"
    | "total_size_exceeded"
    | "mime_not_allowed"
    | "extension_not_allowed"
    | "extension_blocked";
  message: string;
  fileName?: string;
}

export interface FileValidationResult {
  ok: boolean;
  errors: FileValidationError[];
}

const DEFAULT_BLOCKED_EXTENSIONS = new Set([
  "exe",
  "bat",
  "cmd",
  "sh",
  "js",
  "mjs",
  "cjs",
  "html",
  "htm",
  "svg"
]);

function getFileExtension(fileName: string): string {
  const lastDot = fileName.lastIndexOf(".");
  if (lastDot === -1 || lastDot === fileName.length - 1) {
    return "";
  }
  return fileName.slice(lastDot + 1).toLowerCase();
}

function normalizeMime(mime: string): string {
  return mime.trim().toLowerCase();
}

function isMimeAllowed(fileMime: string, allowedMimeTypes: ReadonlySet<string>): boolean {
  const current = normalizeMime(fileMime);
  if (!current) {
    return false;
  }

  for (const rawAllowed of allowedMimeTypes) {
    const allowed = normalizeMime(rawAllowed);
    if (allowed.endsWith("/*")) {
      const prefix = allowed.slice(0, -1);
      if (current.startsWith(prefix)) {
        return true;
      }
      continue;
    }

    if (current === allowed) {
      return true;
    }
  }

  return false;
}

export function validateFile(file: File, options: FileValidationOptions = {}): FileValidationResult {
  const errors: FileValidationError[] = [];

  if (options.maxFileSizeBytes !== undefined && file.size > options.maxFileSizeBytes) {
    errors.push({
      code: "file_size_exceeded",
      fileName: file.name,
      message: `File size exceeds ${options.maxFileSizeBytes} bytes.`
    });
  }

  const extension = getFileExtension(file.name);
  const blockedExtensions = options.blockedExtensions ?? DEFAULT_BLOCKED_EXTENSIONS;
  if (extension && blockedExtensions.has(extension)) {
    errors.push({
      code: "extension_blocked",
      fileName: file.name,
      message: `File extension .${extension} is blocked.`
    });
  }

  if (options.allowedExtensions && options.allowedExtensions.size > 0) {
    const normalizedAllowed = new Set(
      Array.from(options.allowedExtensions).map((item) => item.toLowerCase().replace(/^\./, ""))
    );

    if (!extension || !normalizedAllowed.has(extension)) {
      errors.push({
        code: "extension_not_allowed",
        fileName: file.name,
        message: `File extension .${extension || "(none)"} is not allowed.`
      });
    }
  }

  if (options.allowedMimeTypes && options.allowedMimeTypes.size > 0) {
    if (!isMimeAllowed(file.type, options.allowedMimeTypes)) {
      errors.push({
        code: "mime_not_allowed",
        fileName: file.name,
        message: `MIME type ${file.type || "(empty)"} is not allowed.`
      });
    }
  }

  return { ok: errors.length === 0, errors };
}

export function validateFiles(
  files: Iterable<File>,
  options: FileValidationOptions = {}
): FileValidationResult {
  const list = Array.from(files);
  const errors: FileValidationError[] = [];

  if (options.maxFileCount !== undefined && list.length > options.maxFileCount) {
    errors.push({
      code: "file_count_exceeded",
      message: `File count exceeds ${options.maxFileCount}.`
    });
  }

  if (options.maxTotalSizeBytes !== undefined) {
    const totalSize = list.reduce((sum, file) => sum + file.size, 0);
    if (totalSize > options.maxTotalSizeBytes) {
      errors.push({
        code: "total_size_exceeded",
        message: `Total upload size exceeds ${options.maxTotalSizeBytes} bytes.`
      });
    }
  }

  for (const file of list) {
    const result = validateFile(file, options);
    errors.push(...result.errors);
  }

  return { ok: errors.length === 0, errors };
}
