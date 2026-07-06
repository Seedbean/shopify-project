const { SUCCESS, FAIL } = require('../constants/responseCode');

/**
 * 统一响应报文结构：
 * {
 *   code: 0,          // 业务状态码，0 为成功
 *   message: 'success',
 *   data: {},         // 业务数据
 *   timestamp: 169..., // 服务端时间戳
 *   traceId: 'xxx'    // 链路追踪 ID，便于排查问题
 * }
 */
class ApiResponse {
  static success(data = null, message = SUCCESS.message, code = SUCCESS.code) {
    return {
      code,
      message,
      data,
      timestamp: Date.now()
    };
  }

  static fail(message = FAIL.message, code = FAIL.code, data = null) {
    return {
      code,
      message,
      data,
      timestamp: Date.now()
    };
  }
}

module.exports = ApiResponse;
