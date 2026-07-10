const express = require('express');
const {
  authenticateShopifyAppProxy,
  requireLoggedInCustomer
} = require('../middlewares/shopifyAppProxyAuth');
const {
  appProxyCheckin,
  appProxyStatus
} = require('../controllers/points.controller');
const {
  updateCustomerProfile
} = require('../controllers/shopify.controller');

const router = express.Router();

router.use(authenticateShopifyAppProxy);

router.get('/api/points/status', requireLoggedInCustomer, appProxyStatus);
router.post('/api/points/checkin', requireLoggedInCustomer, appProxyCheckin);
router.post('/shopify/customer/profile', requireLoggedInCustomer, updateCustomerProfile);

module.exports = router;
