const { getDefaultConfig } = require("expo/metro-config");
const mangadexProxy = require("./tools/mangadex-proxy.cjs");

const config = getDefaultConfig(__dirname);
const enhance = config.server.enhanceMiddleware;
config.server.enhanceMiddleware = (middleware, server) => {
  const next = enhance ? enhance(middleware, server) : middleware;
  return (req, res, done) => (mangadexProxy(req, res) ? undefined : next(req, res, done));
};
module.exports = config;
