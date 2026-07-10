const express = require('express');
const healthRoute = require('./health.route');
const pointsRoute = require('./points.route');

const router = express.Router();

// 后续新增业务模块路由，在此处 use 即可，例如：
// router.use('/user', userRoute);
router.use('/', healthRoute);
router.use('/points', pointsRoute);

module.exports = router;
