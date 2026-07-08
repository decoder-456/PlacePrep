/**
 * Global error handler middleware.
 * Must be registered LAST in Express app.
 */

class AppError extends Error {
  constructor(message, statusCode, errors = []) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
    this.errors = errors;
    Error.captureStackTrace(this, this.constructor);
  }
}

const handleMongooseValidationError = (err) => {
  const errors = Object.values(err.errors).map((el) => ({
    field: el.path,
    message: el.message,
  }));
  return new AppError('Validation failed', 422, errors);
};

const handleMongoDuplicateKeyError = (err) => {
  const field = Object.keys(err.keyValue)[0];
  return new AppError(
    `${field.charAt(0).toUpperCase() + field.slice(1)} already exists`,
    409
  );
};

const handleJWTError = () =>
  new AppError('Invalid token. Please log in again.', 401);

const handleJWTExpiredError = () =>
  new AppError('Your token has expired. Please log in again.', 401);

const handleCastError = (err) =>
  new AppError(`Invalid ${err.path}: ${err.value}`, 400);

// Development error — send full stack trace
const sendErrorDev = (err, res) => {
  res.status(err.statusCode || 500).json({
    success: false,
    message: err.message,
    errors: err.errors || [],
    stack: err.stack,
    error: err,
  });
};

// Production error — send clean response
const sendErrorProd = (err, res) => {
  if (err.isOperational) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      errors: err.errors || [],
    });
  }
  // Unknown / programming error — don't leak details
  console.error('UNEXPECTED ERROR:', err);
  return res.status(500).json({
    success: false,
    message: 'Something went wrong. Please try again later.',
  });
};

const errorHandler = (err, req, res, next) => {
  let error = { ...err, message: err.message, stack: err.stack };
  if (err.statusCode) error.statusCode = err.statusCode;
  if (err.isOperational !== undefined) error.isOperational = err.isOperational;

  // Mongoose errors
  if (err.name === 'ValidationError') error = handleMongooseValidationError(err);
  if (err.code === 11000) error = handleMongoDuplicateKeyError(err);
  if (err.name === 'CastError') error = handleCastError(err);

  // JWT errors
  if (err.name === 'JsonWebTokenError') error = handleJWTError();
  if (err.name === 'TokenExpiredError') error = handleJWTExpiredError();

  // Multer errors
  if (err.code === 'LIMIT_FILE_SIZE') {
    error = new AppError('File too large. Maximum size is 5MB.', 413);
  }
  if (err.code === 'LIMIT_UNEXPECTED_FILE') {
    error = new AppError('Unexpected file field.', 400);
  }
  if (err.code === 'LIMIT_FILE_COUNT') {
    error = new AppError('Please upload only one resume file.', 400);
  }

  if (process.env.NODE_ENV === 'development') {
    sendErrorDev(error, res);
  } else {
    sendErrorProd(error, res);
  }
};

export { AppError, errorHandler };
export default errorHandler;
