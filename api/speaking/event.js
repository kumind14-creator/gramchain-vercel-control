const {
  route,
  sendJson,
  sanitizeParticipantCode,
  sanitizeSpeakingStage,
  sanitizeEventType
} = require("../../lib/http");
const { recordEvent } = require("../../lib/research");

module.exports = route("POST", async (req, res, body) => {
  const participantCode = sanitizeParticipantCode(body.participantCode);
  const stage = sanitizeSpeakingStage(body.stage);
  const eventType = sanitizeEventType(body.eventType);

  if (!body.sessionId || !participantCode || !eventType) {
    sendJson(res, 400, { ok: false, message: "Не хватает данных speaking-лога." });
    return;
  }

  await recordEvent({
    type: `speaking_${eventType}`,
    sessionId: String(body.sessionId).slice(0, 64),
    participantCode,
    payload: { stage, ...(body.payload && typeof body.payload === "object" ? body.payload : {}) }
  });

  sendJson(res, 200, { ok: true });
});