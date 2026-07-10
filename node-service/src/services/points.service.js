const { pool } = require('../db');

const DAILY_CHECKIN_POINTS = 10;

function normalizeShop(shop) {
  return String(shop || '').trim().toLowerCase();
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

async function getOrCreatePointsAccount(client, { shopDomain, customerId, email }) {
  const result = await client.query(
    `
      INSERT INTO customer_points_accounts (
        shop_domain,
        shopify_customer_id,
        email
      )
      VALUES ($1, $2, $3)
      ON CONFLICT (shop_domain, shopify_customer_id)
      DO UPDATE SET
        email = COALESCE(EXCLUDED.email, customer_points_accounts.email)
      RETURNING *
    `,
    [shopDomain, customerId, email || null]
  );

  return result.rows[0];
}

async function getPointsStatus({ shop, customerId, email }) {
  const shopDomain = normalizeShop(shop);
  const normalizedCustomerId = assertCustomerId(customerId);

  const client = await pool.connect();
  try {
    const account = await getOrCreatePointsAccount(client, {
      shopDomain,
      customerId: normalizedCustomerId,
      email
    });

    const today = new Date().toISOString().slice(0, 10);

    return {
      pointsBalance: account.points_balance,
      lifetimePointsEarned: account.lifetime_points_earned,
      lifetimePointsSpent: account.lifetime_points_spent,
      lastCheckinDate: account.last_checkin_date,
      checkedInToday: account.last_checkin_date
        ? account.last_checkin_date.toISOString().slice(0, 10) === today
        : false,
      dailyCheckinPoints: DAILY_CHECKIN_POINTS
    };
  } finally {
    client.release();
  }
}

async function dailyCheckin({ shop, customerId, email }) {
  const shopDomain = normalizeShop(shop);
  const normalizedCustomerId = assertCustomerId(customerId);
  const today = new Date().toISOString().slice(0, 10);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const account = await getOrCreatePointsAccount(client, {
      shopDomain,
      customerId: normalizedCustomerId,
      email
    });

    const checkin = await client.query(
      `
        INSERT INTO customer_daily_checkins (
          shop_domain,
          shopify_customer_id,
          account_id,
          checkin_date,
          points_awarded,
          streak_days
        )
        VALUES ($1, $2, $3, $4, $5, 1)
        ON CONFLICT (shop_domain, shopify_customer_id, checkin_date)
        DO NOTHING
        RETURNING *
      `,
      [shopDomain, normalizedCustomerId, account.id, today, DAILY_CHECKIN_POINTS]
    );

    if (checkin.rowCount === 0) {
      await client.query('ROLLBACK');
      return {
        alreadyCheckedIn: true,
        pointsAwarded: 0,
        pointsBalance: account.points_balance,
        lifetimePointsEarned: account.lifetime_points_earned,
        lifetimePointsSpent: account.lifetime_points_spent,
        lastCheckinDate: account.last_checkin_date,
        checkedInToday: true,
        dailyCheckinPoints: DAILY_CHECKIN_POINTS
      };
    }

    const updatedAccount = await client.query(
      `
        UPDATE customer_points_accounts
        SET
          points_balance = points_balance + $1,
          lifetime_points_earned = lifetime_points_earned + $1,
          last_checkin_date = $2
        WHERE id = $3
        RETURNING *
      `,
      [DAILY_CHECKIN_POINTS, today, account.id]
    );

    await client.query(
      `
        INSERT INTO customer_points_transactions (
          shop_domain,
          shopify_customer_id,
          account_id,
          transaction_type,
          points,
          balance_after,
          source_type,
          source_id,
          description,
          metadata
        )
        VALUES ($1, $2, $3, 'checkin', $4, $5, 'daily_checkin', $6, $7, $8)
      `,
      [
        shopDomain,
        normalizedCustomerId,
        account.id,
        DAILY_CHECKIN_POINTS,
        updatedAccount.rows[0].points_balance,
        today,
        'Daily check-in reward',
        JSON.stringify({ checkinDate: today })
      ]
    );

    await client.query('COMMIT');

    return {
      alreadyCheckedIn: false,
      pointsAwarded: DAILY_CHECKIN_POINTS,
      pointsBalance: updatedAccount.rows[0].points_balance,
      lifetimePointsEarned: updatedAccount.rows[0].lifetime_points_earned,
      lifetimePointsSpent: updatedAccount.rows[0].lifetime_points_spent,
      lastCheckinDate: updatedAccount.rows[0].last_checkin_date,
      checkedInToday: true,
      dailyCheckinPoints: DAILY_CHECKIN_POINTS
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  DAILY_CHECKIN_POINTS,
  dailyCheckin,
  getPointsStatus
};
