const express = require('express');
const {
  install,
  callback,
  customers,
  orders,
  updateCustomerProfile
} = require('../controllers/shopify.controller');
const { createUnsafeApiGuard } = require('../middlewares/unsafeApiGuard');

const router = express.Router();
const allowUnsafeAdminApi = createUnsafeApiGuard(
  'ALLOW_UNSAFE_SHOPIFY_ADMIN_API',
  'This Shopify Admin API endpoint is disabled'
);
const allowUnsafeStorefrontApi = createUnsafeApiGuard(
  'ALLOW_UNSAFE_STOREFRONT_API',
  'Use the Shopify app proxy endpoint for customer profile updates'
);

router.get('/install', install);
router.get('/callback', callback);
router.get('/customers', allowUnsafeAdminApi, customers);
router.get('/orders', allowUnsafeAdminApi, orders);
router.post('/customer/profile', allowUnsafeStorefrontApi, updateCustomerProfile);

module.exports = router;
