const { route, sendJson, sanitizeParticipantCode, sanitizeEventType } = require("../../lib/http");
const { recordEvent } = require("../../lib/research");

module.exports = route("POST", async (req, res, body) => {
  const participantCode = sanitizeParticipantCode(body.participantCode);
  const eventType = sanitizeEventType(body.eventType);

  if (!body.sessionId || !participantCode || !eventType) {
    sendJson(res, 400, { ok: false, message: "Не хватает данных для логирования." });
    return;
  }

  await recordEvent({
    type: eventType,
    sessionId: String(body.sessionId).slice(0, 64),
    participantCode,
    payload: body.payload && typeof body.payload === "object" ? body.payload : {}
  });

  sendJson(res, 200, { ok: true });
});