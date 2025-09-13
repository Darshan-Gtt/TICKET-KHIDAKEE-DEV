// Wrapper for async route handlers (to avoid try/catch everywhere)
module.exports = (fn) => (req, res, next) =>
    Promise.resolve(fn(req, res, next)).catch(next);
