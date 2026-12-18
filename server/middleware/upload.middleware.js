import multer from "multer";
import path from "path";
import { AppError } from "./errorHandler.js";

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

const ALLOWED_EXTENSIONS = new Set([".pdf", ".doc", ".docx"]);
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    if (
      !ALLOWED_MIME_TYPES.has(file.mimetype) ||
      !ALLOWED_EXTENSIONS.has(ext)
    ) {
      return cb(
        new AppError("Only PDF, DOC, and DOCX files are allowed.", 400),
      );
    }
    cb(null, true);
  },
});

export const uploadResumeMiddleware = (req, res, next) => {
  upload.single("resume")(req, res, (err) => {
    if (!err) return next();

    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return next(new AppError("Resume file must be 5 MB or smaller.", 400));
      }
      return next(new AppError(`Upload error: ${err.message}`, 400));
    }
    return next(err);
  });
};
