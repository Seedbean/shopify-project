const { SERVER_ERROR, NOT_FOUND } = require('../constants/responseCode');

/**
 * 404 处理：未匹配到任何路由
 */
function notFoundHandler(req, res) {
  res.fail(NOT_FOUND.message, NOT_FOUND.code, 404);
}

/**
 * 全局异常兜底处理
 * 放在所有路由之后注册，捕获同步/异步（结合 express-async-errors 或统一 try/catch）抛出的异常
 */
function errorHandler(err, req, res, next) {
  // eslint-disable-next-line no-console
  console.error(`[traceId:${req.traceId}]`, err);

  const message = process.env.NODE_ENV === 'production'
    ? SERVER_ERROR.message
    : err.message || SERVER_ERROR.message;

  res.fail(message, err.code || SERVER_ERROR.code, err.status || 500, err.data || null);
}

module.exports = { notFoundHandler, errorHandler };
