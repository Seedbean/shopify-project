const express = require('express');
const {
  checkin,
  status
} = require('../controllers/points.controller');
const { createUnsafeApiGuard } = require('../middlewares/unsafeApiGuard');

const router = express.Router();
const allowUnsafeStorefrontApi = createUnsafeApiGuard(
  'ALLOW_UNSAFE_STOREFRONT_API',
  'Use the Shopify app proxy endpoint for customer points'
);

router.get('/status', allowUnsafeStorefrontApi, status);
router.post('/checkin', allowUnsafeStorefrontApi, checkin);

module.exports = router;
