const crypto = require('crypto');
const config = require('../config');

function buildSignaturePayload(query) {
  return Object.keys(query)
    .filter((key) => key !== 'signature')
    .sort()
    .map((key) => {
      const value = Array.isArray(query[key]) ? query[key].join(',') : query[key];
      return `${key}=${value == null ? '' : value}`;
    })
    .join('');
}

function safeCompare(left, right) {
  const leftBuffer = Buffer.from(String(left || ''), 'utf8');
  const rightBuffer = Buffer.from(String(right || ''), 'utf8');

  if (leftBuffer.length !== rightBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

function normalizeShop(shop) {
  const normalized = String(shop || '').trim().toLowerCase();
  return /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(normalized) ? normalized : null;
}

function normalizeCustomerId(customerId) {
  const id = Number(customerId);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function authenticateShopifyAppProxy(req, res, next) {
  const signature = req.query.signature;
  const shop = normalizeShop(req.query.shop);

  if (!signature || !shop) {
    return res.fail('Invalid Shopify app proxy request', 401, 401);
  }

  if (!config.shopify.clientSecret) {
    return res.fail('Missing Shopify app secret', 500, 500);
  }

  const calculatedSignature = crypto
    .createHmac('sha256', config.shopify.clientSecret)
    .update(buildSignaturePayload(req.query))
    .digest('hex');

  if (!safeCompare(signature, calculatedSignature)) {
    return res.fail('Invalid Shopify app proxy signature', 401, 401);
  }

  req.shopifyAppProxy = {
    shop,
    customerId: normalizeCustomerId(req.query.logged_in_customer_id),
    pathPrefix: req.query.path_prefix || '',
    timestamp: req.query.timestamp || null
  };

  return next();
}

function requireLoggedInCustomer(req, res, next) {
  if (!req.shopifyAppProxy || !req.shopifyAppProxy.customerId) {
    return res.fail('Please sign in before continuing', 401, 401);
  }

  return next();
}

module.exports = {
  authenticateShopifyAppProxy,
  requireLoggedInCustomer
};
