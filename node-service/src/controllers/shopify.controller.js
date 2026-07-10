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

function parseDisplayName(name) {
  const normalized = String(name || '').trim().replace(/\s+/g, ' ');

  if (!normalized) {
    return { firstName: '', lastName: '' };
  }

  const parts = normalized.split(' ');
  if (parts.length === 1) {
    return { firstName: parts[0], lastName: '' };
  }

  return {
    firstName: parts.slice(0, -1).join(' '),
    lastName: parts[parts.length - 1]
  };
}

function assertCustomerId(customerId) {
  const id = Number(customerId);
  if (!Number.isSafeInteger(id) || id <= 0) {
    const error = new Error('Invalid Shopify customer id');
    error.status = 400;
    throw error;
  }

  return id;
}

function normalizeEmail(email) {
  const normalized = String(email || '').trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized) ? normalized : null;
}

function cleanString(value) {
  const normalized = String(value || '').trim();
  return normalized || null;
}

function buildAddressPayload(address = {}) {
  return {
    first_name: cleanString(address.firstName),
    last_name: cleanString(address.lastName),
    company: cleanString(address.company),
    address1: cleanString(address.address1),
    address2: cleanString(address.address2),
    city: cleanString(address.city),
    province: cleanString(address.province),
    country: cleanString(address.country),
    zip: cleanString(address.zip),
    phone: cleanString(address.phone)
  };
}

function extractShopifyErrors(data) {
  const errors = data && data.errors;

  if (!errors) {
    return null;
  }

  if (typeof errors === 'string') {
    return errors;
  }

  if (Array.isArray(errors)) {
    return errors.join(', ');
  }

  if (typeof errors === 'object') {
    return Object.entries(errors)
      .map(([field, messages]) => `${field}: ${Array.isArray(messages) ? messages.join(', ') : messages}`)
      .join('; ');
  }

  return null;
}

async function updateCustomerProfile(req, res, next) {
  try {
    const proxyContext = req.shopifyAppProxy || null;
    const shop = proxyContext ? proxyContext.shop : req.body.shop;
    const customerId = assertCustomerId(proxyContext ? proxyContext.customerId : req.body.customerId);
    const parsedName = parseDisplayName(req.body.name);
    const firstName = cleanString(req.body.firstName) || parsedName.firstName;
    const lastName = cleanString(req.body.lastName) || parsedName.lastName;
    const email = normalizeEmail(req.body.email);
    const addressPayload = buildAddressPayload(req.body.address);
    const hasAddress = Object.values(addressPayload).some(Boolean);
    const addressId = req.body.addressId ? Number(req.body.addressId) : null;
    const makeDefault = Boolean(req.body.defaultAddress);

    if (!firstName && !lastName && !email && !hasAddress) {
      return res.fail('No profile fields to update', 400, 400);
    }

    let customerData = null;
    let addressData = null;

    if (firstName || lastName || email) {
      const payload = {
        customer: {
          id: customerId,
          ...(firstName ? { first_name: firstName } : {}),
          ...(lastName ? { last_name: lastName } : {}),
          ...(email ? { email } : {})
        }
      };

      customerData = await shopifyRequest(
        shop,
        `/customers/${customerId}.json`,
        {
          method: 'PUT',
          body: payload
        }
      );
    }

    if (hasAddress) {
      if (!addressPayload.address1 || !addressPayload.city || !addressPayload.country || !addressPayload.zip) {
        return res.fail('Address line 1, city, country, and ZIP/postal code are required', 400, 400);
      }

      if (addressId && Number.isSafeInteger(addressId) && addressId > 0) {
        addressData = await shopifyRequest(
          shop,
          `/customers/${customerId}/addresses/${addressId}.json`,
          {
            method: 'PUT',
            body: {
              address: {
                id: addressId,
                ...addressPayload
              }
            }
          }
        );
      } else {
        addressData = await shopifyRequest(
          shop,
          `/customers/${customerId}/addresses.json`,
          {
            method: 'POST',
            body: {
              address: addressPayload
            }
          }
        );
      }

      const savedAddress = addressData ? addressData.customer_address || addressData.address : null;
      if (makeDefault && savedAddress && savedAddress.id) {
        addressData = await shopifyRequest(
          shop,
          `/customers/${customerId}/addresses/${savedAddress.id}/default.json`,
          { method: 'PUT' }
        );
      }
    }

    return res.success({
      customer: customerData ? customerData.customer : null,
      address: addressData ? addressData.customer_address || addressData.address : null
    }, 'Shopify customer profile updated');
  } catch (err) {
    if (err.status === 422 && err.data) {
      return res.fail(extractShopifyErrors(err.data) || 'Shopify profile validation failed', 422, 422, err.data);
    }

    return next(err);
  }
}

module.exports = {
  install,
  callback,
  customers,
  orders,
  updateCustomerProfile
};
