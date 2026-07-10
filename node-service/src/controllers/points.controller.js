const {
  dailyCheckin,
  getPointsStatus
} = require('../services/points.service');

async function status(req, res, next) {
  try {
    const data = await getPointsStatus({
      shop: req.query.shop,
      customerId: req.query.customerId,
      email: req.query.email
    });

    return res.success(data, 'Customer points status fetched');
  } catch (err) {
    return next(err);
  }
}

async function appProxyStatus(req, res, next) {
  try {
    const data = await getPointsStatus({
      shop: req.shopifyAppProxy.shop,
      customerId: req.shopifyAppProxy.customerId,
      email: req.query.email
    });

    return res.success(data, 'Customer points status fetched');
  } catch (err) {
    return next(err);
  }
}

async function checkin(req, res, next) {
  try {
    const data = await dailyCheckin({
      shop: req.body.shop,
      customerId: req.body.customerId,
      email: req.body.email
    });

    return res.success(data, data.alreadyCheckedIn ? 'Already checked in today' : 'Daily check-in completed');
  } catch (err) {
    return next(err);
  }
}

async function appProxyCheckin(req, res, next) {
  try {
    const data = await dailyCheckin({
      shop: req.shopifyAppProxy.shop,
      customerId: req.shopifyAppProxy.customerId,
      email: req.body.email
    });

    return res.success(data, data.alreadyCheckedIn ? 'Already checked in today' : 'Daily check-in completed');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  appProxyCheckin,
  appProxyStatus,
  checkin,
  status
};
