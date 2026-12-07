const { randomUUID } = require("crypto");
const { route, sendJson, sanitizeParticipantCode } = require("../../../lib/http");
const { recordEvent } = require("../../../lib/research");

module.exports = route("POST", async (req, res, body) => {
  const participantCode = sanitizeParticipantCode(body.participantCode);

  if (!participantCode) {
    sendJson(res, 400, { ok: false, message: "Введите код участника." });
    return;
  }

  const session = {
    ok: true,
    sessionId: randomUUID(),
    participantCode,
    startedAt: new Date().toISOString()
  };

  await recordEvent({
    type: "session_started",
    sessionId: session.sessionId,
    participantCode,
    payload: { startedAt: session.startedAt }
  });

  sendJson(res, 200, session);
});