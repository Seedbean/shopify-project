module.exports = {
  SUCCESS: {
    code: 0,
    message: 'success'
  },
  FAIL: {
    code: 1,
    message: 'fail'
  },
  PARAM_ERROR: {
    code: 400,
    message: '参数错误'
  },
  UNAUTHORIZED: {
    code: 401,
    message: '未授权'
  },
  FORBIDDEN: {
    code: 403,
    message: '无权限'
  },
  NOT_FOUND: {
    code: 404,
    message: '资源不存在'
  },
  SERVER_ERROR: {
    code: 500,
    message: '服务器内部错误'
  }
};
