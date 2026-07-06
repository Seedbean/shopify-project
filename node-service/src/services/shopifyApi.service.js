const config = require('../config');
const { getActiveInstallation } = require('./shopifyInstallation.service');

function normalizeShop(shop) {
  if (!shop) {
    return null;
  }

  const normalized = String(shop).trim().toLowerCase();
  return /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(normalized) ? normalized : null;
}

function getShopifyApiVersion() {
  return config.shopify.apiVersion || '2025-10';
}

async function shopifyRequest(shop, path, options = {}) {
  const shopDomain = normalizeShop(shop || config.shopify.shop);
  if (!shopDomain) {
    const error = new Error('Invalid Shopify shop domain');
    error.status = 400;
    throw error;
  }

  const installation = await getActiveInstallation(shopDomain);
  if (!installation) {
    const error = new Error(`Shopify shop is not installed: ${shopDomain}`);
    error.status = 401;
    throw error;
  }

  const apiPath = path.startsWith('/') ? path : `/${path}`;
  const url = `https://${shopDomain}/admin/api/${getShopifyApiVersion()}${apiPath}`;
  const headers = {
    Accept: 'application/json',
    'X-Shopify-Access-Token': installation.access_token,
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers || {})
  };

  const response = await fetch(url, {
    ...options,
    headers,
    body: options.body && typeof options.body !== 'string'
      ? JSON.stringify(options.body)
      : options.body
  });

  const text = await response.text();
  const data = text ? JSON.parse(text) : null;

  if (!response.ok) {
    const error = new Error('Shopify API request failed');
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

module.exports = {
  shopifyRequest
};
