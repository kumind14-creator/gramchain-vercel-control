const { route, sendJson } = require("../lib/http");
const { buildCompatibilityMap } = require("../lib/compatibility");

module.exports = route("GET", async (req, res) => {
  res.setHeader("Cache-Control", "public, max-age=300");
  sendJson(res, 200, { ok: true, ...buildCompatibilityMap() });
});
