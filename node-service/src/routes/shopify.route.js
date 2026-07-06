const express = require('express');
const {
  install,
  callback,
  customers,
  orders
} = require('../controllers/shopify.controller');

const router = express.Router();

router.get('/install', install);
router.get('/callback', callback);
router.get('/customers', customers);
router.get('/orders', orders);

module.exports = router;
