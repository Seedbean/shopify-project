const db = require('../db');

async function saveInstallation({ shopDomain, accessToken, scope }) {
  const updated = await db.query(
    `
      UPDATE shopify_app_installations
      SET
        access_token = $2,
        scope = $3,
        is_active = TRUE,
        updated_at = NOW(),
        uninstalled_at = NULL
      WHERE shop_domain = $1
      RETURNING id, shop_domain, scope, token_type, is_active, installed_at, updated_at
    `,
    [shopDomain, accessToken, scope]
  );

  if (updated.rows[0]) {
    return updated.rows[0];
  }

  const inserted = await db.query(
    `
      INSERT INTO shopify_app_installations (
        shop_domain,
        access_token,
        scope,
        is_active,
        installed_at,
        updated_at,
        uninstalled_at
      )
      VALUES ($1, $2, $3, TRUE, NOW(), NOW(), NULL)
      RETURNING id, shop_domain, scope, token_type, is_active, installed_at, updated_at
    `,
    [shopDomain, accessToken, scope]
  );

  return inserted.rows[0];
}

async function getActiveInstallation(shopDomain) {
  const result = await db.query(
    `
      SELECT id, shop_domain, access_token, scope, token_type, is_active
      FROM shopify_app_installations
      WHERE shop_domain = $1
        AND is_active = TRUE
      LIMIT 1
    `,
    [shopDomain]
  );

  return result.rows[0] || null;
}

module.exports = {
  saveInstallation,
  getActiveInstallation
};
