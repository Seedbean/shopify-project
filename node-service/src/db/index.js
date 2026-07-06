const { Pool } = require('pg');
const config = require('../config');

const pool = new Pool(config.db);

pool.on('error', (err) => {
  // eslint-disable-next-line no-console
  console.error('[pg pool] unexpected error on idle client', err);
});

/**
 * 执行 SQL 查询，自动从连接池获取/归还连接
 * @param {string} text SQL 语句（建议使用 $1, $2 占位符防止注入）
 * @param {Array} params 参数列表
 */
function query(text, params) {
  return pool.query(text, params);
}

module.exports = { pool, query };
