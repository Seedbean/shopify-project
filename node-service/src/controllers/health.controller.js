const config = require('../config');
const db = require('../db');

/**
 * GET /api/health
 * 健康检查接口，通常用于负载均衡 / K8s 探针 / 监控系统探测服务存活状态
 */
async function healthCheck(req, res) {
  let dbStatus = 'UP';
  try {
    await db.query('SELECT 1');
  } catch (err) {
    dbStatus = 'DOWN';
  }

  const payload = {
    status: dbStatus === 'UP' ? 'UP' : 'DEGRADED',
    appName: config.appName,
    env: config.env,
    uptime: process.uptime(), // 进程运行时长，单位秒
    timestamp: new Date().toISOString(),
    db: dbStatus
  };

  if (dbStatus === 'UP') {
    res.success(payload, 'service is healthy');
  } else {
    res.fail('database unreachable', 500, 503, payload);
  }
}

module.exports = { healthCheck };
