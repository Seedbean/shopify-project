function createUnsafeApiGuard(envKey, message) {
  return (req, res, next) => {
    if (process.env[envKey] === 'true') {
      return next();
    }

    return res.fail(message, 403, 403);
  };
}

module.exports = {
  createUnsafeApiGuard
};
