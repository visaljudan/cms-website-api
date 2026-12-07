export const sendError = (res, statusCode, message, error = null, code = null) => {
  const errorResponse = {
    success: false,
    statusCode,
    ...(code ? { code } : {}),
    message,
    error,
  };
  return res.status(statusCode).json(errorResponse);
};

export const sendSuccess = (res, statusCode, message, data = null) => {
  const successResponse = {
    success: true,
    statusCode,
    message,
    data,
  };
  return res.status(statusCode).json(successResponse);
};
