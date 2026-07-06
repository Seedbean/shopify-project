require('dotenv').config();

module.exports = {
  port: process.env.PORT || 3000,
  env: process.env.NODE_ENV || 'development',
  appName: 'node-express-service',
  shopify: {
    clientId: process.env.SHOPIFY_CLIENT_ID,
    clientSecret: process.env.SHOPIFY_CLIENT_SECRET,
    scopes: process.env.SHOPIFY_SCOPES || 'read_customers,write_customers,read_orders,write_orders',
    apiVersion: process.env.SHOPIFY_API_VERSION || '2025-10',
    appUrl: process.env.SHOPIFY_APP_URL,
    shop: process.env.SHOPIFY_SHOP
  },
  db: {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT) || 5432,
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    max: Number(process.env.DB_POOL_MAX) || 10
  }
};
