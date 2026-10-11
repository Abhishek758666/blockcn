import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import path from "node:path";
import express, {
  type ErrorRequestHandler,
  type Express,
  type Request,
  type Response,
} from "express";
import multer from "multer";
import { rateLimit } from "express-rate-limit";

export const UPLOAD_PATH = "/api/upload";
export const UPLOADS_URL_PATH = "/uploads";

export const UPLOADS_ENABLED = process.env.ENABLE_UPLOADS === "true";

const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || "uploads");
const MAX_BYTES = Number(process.env.UPLOAD_MAX_BYTES) || 10 * 1024 * 1024;

/**
 * MIME types accepted by default, mapped to the extension the file is stored
 * with. The stored name never comes from the client, so a file is always
 * served as one of these types. SVG and HTML are left out on purpose: served
 * from this origin they can run script.
 */
const DEFAULT_TYPES: Record<string, string> = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/gif": ".gif",
  "image/webp": ".webp",
  "image/avif": ".avif",
  "video/mp4": ".mp4",
  "video/webm": ".webm",
  "video/quicktime": ".mov",
  "audio/mpeg": ".mp3",
  "audio/wav": ".wav",
  "audio/ogg": ".ogg",
  "audio/mp4": ".m4a",
  "audio/webm": ".weba",
  "application/pdf": ".pdf",
  "text/plain": ".txt",
  "application/zip": ".zip",
};

/** `UPLOAD_ALLOWED_TYPES=image/png,image/jpeg` narrows the default list. */
function allowedTypes(): Record<string, string> {
  const configured = process.env.UPLOAD_ALLOWED_TYPES?.split(",")
    .map((type) => type.trim().toLowerCase())
    .filter(Boolean);
  if (!configured?.length) return DEFAULT_TYPES;
  return Object.fromEntries(
    configured.flatMap((type) => (DEFAULT_TYPES[type] ? [[type, DEFAULT_TYPES[type]]] : [])),
  );
}

const ALLOWED = allowedTypes();

class UploadError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function formatMb(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.ceil(bytes / 1024)} KB`;
  return `${Math.round((bytes / 1024 / 1024) * 10) / 10} MB`;
}

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (_req, file, done) => done(null, `${randomUUID()}${ALLOWED[file.mimetype]}`),
  }),
  limits: { fileSize: MAX_BYTES, files: 1 },
  // Browsers send UTF-8 filenames; multer defaults to latin1.
  defParamCharset: "utf8",
  fileFilter: (_req, file, done) => {
    if (Object.hasOwn(ALLOWED, file.mimetype)) done(null, true);
    else done(new UploadError(415, `File type ${file.mimetype || "unknown"} is not allowed.`));
  },
});

/** Public base URL for stored files; defaults to the host the request came in on. */
function publicBaseUrl(req: Request): string {
  return process.env.UPLOAD_PUBLIC_URL?.replace(/\/$/, "") || `${req.protocol}://${req.get("host")}`;
}

const handleUploadError: ErrorRequestHandler = (error, _req, res, next) => {
  if (error instanceof multer.MulterError) {
    const tooBig = error.code === "LIMIT_FILE_SIZE";
    res
      .status(tooBig ? 413 : 400)
      .json({ error: tooBig ? `File is larger than ${formatMb(MAX_BYTES)}.` : error.message });
    return;
  }
  if (error instanceof UploadError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  next(error);
};

/**
 * Example upload backend for the media blocks: `POST /api/upload` with a
 * multipart `file` field stores it under UPLOAD_DIR and responds with
 * `{ url, name, size, mimeType }`, the shape `uploadFile` resolves with.
 * Off unless ENABLE_UPLOADS=true. There is no authentication; add your own
 * before exposing it.
 */
export function attachUploads(app: Express) {
  if (!UPLOADS_ENABLED) return;
  mkdirSync(UPLOAD_DIR, { recursive: true });

  app.use(
    UPLOADS_URL_PATH,
    express.static(UPLOAD_DIR, {
      index: false,
      dotfiles: "deny",
      setHeaders: (res) => {
        res.setHeader("X-Content-Type-Options", "nosniff");
        // Opened directly, an upload gets no script and no same-origin access.
        res.setHeader("Content-Security-Policy", "default-src 'none'; media-src 'self'; img-src 'self'; sandbox");
        res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
      },
    }),
  );

  app.post(
    UPLOAD_PATH,
    rateLimit({
      windowMs: Number(process.env.UPLOAD_RATE_LIMIT_WINDOW_MS) || 60_000,
      limit: Number(process.env.UPLOAD_RATE_LIMIT) || 30,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      message: { error: "Too many uploads. Try again in a minute." },
    }),
    upload.single("file"),
    (req: Request, res: Response) => {
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: "Send the file in a multipart field named \"file\"." });
        return;
      }
      res.status(201).json({
        url: `${publicBaseUrl(req)}${UPLOADS_URL_PATH}/${file.filename}`,
        name: file.originalname,
        size: file.size,
        mimeType: file.mimetype,
      });
    },
    handleUploadError,
  );
}

export function describeUploads(): string {
  return UPLOADS_ENABLED
    ? `Uploads on POST ${UPLOAD_PATH} (max ${formatMb(MAX_BYTES)}, saved to ${UPLOAD_DIR})`
    : "Uploads off (set ENABLE_UPLOADS=true to enable POST /api/upload)";
}
