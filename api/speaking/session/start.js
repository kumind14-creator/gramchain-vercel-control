const { randomUUID } = require("crypto");
const {
  route,
  sendJson,
  sanitizeParticipantCode,
  sanitizeSpeakingStage,
  sanitizeSpeakingFormat
} = require("../../../lib/http");
const { recordEvent } = require("../../../lib/research");
const { getSpeakingTasks } = require("../../../lib/speakingTasks");

module.exports = route("POST", async (req, res, body) => {
  const participantCode = sanitizeParticipantCode(body.participantCode);
  const stage = sanitizeSpeakingStage(body.stage);
  const format = sanitizeSpeakingFormat(body.format);

  if (!participantCode) {
    sendJson(res, 400, { ok: false, message: "Введите код участника." });
    return;
  }

  // Free format: the same sentences without the Korean words for each part.
  const tasks = getSpeakingTasks(stage).map((task) => (format === "free" ? { ...task, hintKo: "" } : task));
  const session = {
    ok: true,
    sessionId: randomUUID(),
    participantCode,
    stage,
    format,
    startedAt: new Date().toISOString(),
    tasks
  };

  await recordEvent({
    type: "speaking_session_started",
    sessionId: session.sessionId,
    participantCode,
    payload: { stage, format, taskCount: tasks.length, startedAt: session.startedAt }
  });

  sendJson(res, 200, session);
});
