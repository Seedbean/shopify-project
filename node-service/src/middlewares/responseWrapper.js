const crypto = require('crypto');
const ApiResponse = require('../utils/ApiResponse');

/**
 * 响应封装中间件
 * 1. 为每个请求生成 traceId，便于全链路追踪与日志排查
 * 2. 在 res 上挂载 success / fail 快捷方法，业务层无需重复拼装报文结构
 */
function responseWrapper(req, res, next) {
  const traceId = req.headers['x-trace-id'] || crypto.randomUUID();
  req.traceId = traceId;
  res.setHeader('x-trace-id', traceId);

  res.success = (data, message, code) => {
    const body = ApiResponse.success(data, message, code);
    body.traceId = traceId;
    return res.status(200).json(body);
  };

  res.fail = (message, code, httpStatus = 200, data = null) => {
    const body = ApiResponse.fail(message, code, data);
    body.traceId = traceId;
    return res.status(httpStatus).json(body);
  };

  next();
}

module.exports = responseWrapper;
