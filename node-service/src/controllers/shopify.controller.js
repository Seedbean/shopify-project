const crypto = require('crypto');
const config = require('../config');
const { saveInstallation } = require('../services/shopifyInstallation.service');
const { shopifyRequest } = require('../services/shopifyApi.service');

function normalizeShop(shop) {
  if (!shop) {
    return null;
  }

  const normalized = String(shop).trim().toLowerCase();
  return /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(normalized) ? normalized : null;
}

function getCallbackUrl() {
  return `${config.shopify.appUrl}/shopify/callback`;
}

function assertShopifyConfig() {
  const missing = [];

  if (!config.shopify.clientId) missing.push('SHOPIFY_CLIENT_ID');
  if (!config.shopify.clientSecret) missing.push('SHOPIFY_CLIENT_SECRET');
  if (!config.shopify.appUrl) missing.push('SHOPIFY_APP_URL');

  if (missing.length > 0) {
    const error = new Error(`Missing Shopify config: ${missing.join(', ')}`);
    error.status = 500;
    throw error;
  }
}

function buildHmacParams(query) {
  return Object.keys(query)
    .filter((key) => key !== 'hmac' && key !== 'signature')
    .sort()
    .map((key) => {
      const value = Array.isArray(query[key]) ? query[key].join(',') : query[key];
      return `${key}=${value}`;
    })
    .join('&');
}

function isValidShopifyHmac(query) {
  if (!query.hmac || !config.shopify.clientSecret) {
    return false;
  }

  const generatedHash = crypto
    .createHmac('sha256', config.shopify.clientSecret)
    .update(buildHmacParams(query))
    .digest('hex');

  if (generatedHash.length !== String(query.hmac).length) {
    return false;
  }

  return crypto.timingSafeEqual(
    Buffer.from(generatedHash, 'utf8'),
    Buffer.from(String(query.hmac), 'utf8')
  );
}

function install(req, res, next) {
  try {
    assertShopifyConfig();

    const shop = normalizeShop(req.query.shop || config.shopify.shop);
    if (!shop) {
      return res.fail('Invalid Shopify shop domain', 400, 400);
    }

    const state = crypto.randomBytes(16).toString('hex');
    const authorizationUrl = new URL(`https://${shop}/admin/oauth/authorize`);

    authorizationUrl.searchParams.set('client_id', config.shopify.clientId);
    authorizationUrl.searchParams.set('scope', config.shopify.scopes);
    authorizationUrl.searchParams.set('redirect_uri', getCallbackUrl());
    authorizationUrl.searchParams.set('state', state);

    return res.redirect(authorizationUrl.toString());
  } catch (err) {
    return next(err);
  }
}

async function callback(req, res, next) {
  try {
    assertShopifyConfig();

    const shop = normalizeShop(req.query.shop);
    const { code, scope } = req.query;

    if (!shop || !code) {
      return res.fail('Missing Shopify callback parameters', 400, 400);
    }

    if (!isValidShopifyHmac(req.query)) {
      return res.fail('Invalid Shopify callback signature', 401, 401);
    }

    const tokenResponse = await fetch(`https://${shop}/admin/oauth/access_token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify({
        client_id: config.shopify.clientId,
        client_secret: config.shopify.clientSecret,
        code
      })
    });

    const tokenPayload = await tokenResponse.json();

    if (!tokenResponse.ok) {
      return res.fail('Failed to exchange Shopify access token', 500, 502, {
        shop,
        error: tokenPayload.error || tokenPayload.errors || tokenPayload
      });
    }

    const installation = await saveInstallation({
      shopDomain: shop,
      accessToken: tokenPayload.access_token,
      scope: tokenPayload.scope || scope
    });

    return res.success({
      shop: installation.shop_domain,
      scope: installation.scope,
      isActive: installation.is_active,
      updatedAt: installation.updated_at
    }, 'Shopify OAuth callback completed');
  } catch (err) {
    return next(err);
  }
}

async function customers(req, res, next) {
  try {
    const data = await shopifyRequest(req.query.shop, '/customers.json');
    return res.success(data, 'Shopify customers fetched');
  } catch (err) {
    return next(err);
  }
}

async function orders(req, res, next) {
  try {
    const data = await shopifyRequest(req.query.shop, '/orders.json');
    return res.success(data, 'Shopify orders fetched');
  } catch (err) {
    return next(err);
  }
}

module.exports = { install, callback, customers, orders };
