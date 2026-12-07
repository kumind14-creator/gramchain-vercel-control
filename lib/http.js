// Small helpers shared by every Vercel function in api/.

function sendJson(res, statusCode, payload) {
  res.status(statusCode).setHeader("Content-Type", "application/json; charset=utf-8");
  res.send(JSON.stringify(payload));
}

// Wraps a handler: checks the HTTP method, parses a JSON body that arrived as
// a string (sendBeacon / missing content-type) and turns thrown errors into 500s.
function route(method, handler) {
  return async function (req, res) {
    try {
      if (req.method !== method) {
        sendJson(res, 405, { ok: false, message: "Метод не поддерживается." });
        return;
      }
      let body = req.body;
      if (typeof body === "string") {
        try {
          body = body ? JSON.parse(body) : {};
        } catch (error) {
          sendJson(res, 400, { ok: false, message: "Не удалось прочитать JSON." });
          return;
        }
      }
      await handler(req, res, body && typeof body === "object" ? body : {});
    } catch (error) {
      console.error(error);
      sendJson(res, 500, { ok: false, message: error.message || "Внутренняя ошибка сервера." });
    }
  };
}

function sanitizeParticipantCode(value) {
  return String(value ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[^\w-]/g, "")
    .slice(0, 64);
}

function sanitizeSpeakingStage(value) {
  return value === "post" ? "post" : "pre";
}

// controlled = sentence + Korean words for each part; free = the same sentence without them.
function sanitizeSpeakingFormat(value) {
  return value === "free" ? "free" : "controlled";
}

function sanitizeTaskId(value) {
  return String(value ?? "")
    .trim()
    .replace(/[^\w-]/g, "")
    .slice(0, 64);
}

function sanitizeEventType(value) {
  const type = String(value ?? "").trim();
  return /^[a-z][a-z0-9_]{0,63}$/.test(type) ? type : "";
}

module.exports = {
  sendJson,
  route,
  sanitizeParticipantCode,
  sanitizeSpeakingStage,
  sanitizeSpeakingFormat,
  sanitizeTaskId,
  sanitizeEventType
};
