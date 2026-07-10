const express = require('express');
const cors = require('cors');
const morgan = require('morgan');

const config = require('./config');
const db = require('./db');
const routes = require('./routes');
const appProxyRoute = require('./routes/appProxy.route');
const shopifyRoute = require('./routes/shopify.route');
const responseWrapper = require('./middlewares/responseWrapper');
const { notFoundHandler, errorHandler } = require('./middlewares/errorHandler');

const app = express();

// 基础中间件
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(morgan(config.env === 'production' ? 'combined' : 'dev'));

// 统一响应封装中间件，须在业务路由之前注册
app.use(responseWrapper);

// 业务路由，统一挂载 /api 前缀
app.use('/api', routes);
app.use('/app-proxy', appProxyRoute);
app.use('/shopify', shopifyRoute);

// 404 与全局异常处理，须在所有路由之后注册
app.use(notFoundHandler);
app.use(errorHandler);

app.listen(config.port, () => {
  // eslint-disable-next-line no-console
  console.log(`[${config.appName}] running at http://localhost:${config.port} (${config.env})`);
});

db.query('SELECT 1')
  .then(() => {
    // eslint-disable-next-line no-console
    console.log(`[${config.appName}] database connected: ${config.db.host}:${config.db.port}/${config.db.database}`);
  })
  .catch((err) => {
    // eslint-disable-next-line no-console
    console.error(`[${config.appName}] database connection failed:`, err.message);
  });

module.exports = app;
