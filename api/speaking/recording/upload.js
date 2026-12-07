const {
  route,
  sendJson,
  sanitizeParticipantCode,
  sanitizeSpeakingStage,
  sanitizeSpeakingFormat,
  sanitizeTaskId
} = require("../../../lib/http");
const { recordEvent } = require("../../../lib/research");
const { uploadSpeakingAudioToGoogleDrive, getAudioExtension } = require("../../../lib/drive");

// Automatic measures computed in the browser (speaking-measures.js). They are approximate
// and stored next to the recording; the audio file stays the source of truth.
function sanitizeMeasures(measures) {
  if (!measures || typeof measures !== "object") return {};
  const ms = (value) => (Number.isFinite(value) && value >= 0 && value < 600000 ? Math.round(value) : null);
  return {
    autoLatencyMs: ms(measures.latencyMs),
    autoDurationMs: ms(measures.durationMs),
    autoSpeechDetected: measures.speechDetected === true,
    autoCheck: ["correct", "review", "incorrect", "unavailable"].includes(measures.check) ? measures.check : "unavailable",
    autoFormsCorrect: Number.isInteger(measures.formsCorrect) && measures.formsCorrect >= 0 ? measures.formsCorrect : null,
    autoFormsTotal: Number.isInteger(measures.formsTotal) && measures.formsTotal > 0 ? measures.formsTotal : null,
    autoFormsMissed: String(measures.formsMissed || "").slice(0, 200),
    autoTranscript: String(measures.transcript || "").slice(0, 500),
    autoMeasureNote: String(measures.note || "").slice(0, 200)
  };
}

module.exports = route("POST", async (req, res, body) => {
  const participantCode = sanitizeParticipantCode(body.participantCode);
  const stage = sanitizeSpeakingStage(body.stage);
  const taskId = sanitizeTaskId(body.taskId);
  const audioBase64 = String(body.audioBase64 || "").trim();
  const mimeType = String(body.mimeType || "audio/webm");

  if (!body.sessionId || !participantCode || !taskId || !audioBase64) {
    sendJson(res, 400, { ok: false, message: "Не хватает данных для сохранения аудио." });
    return;
  }

  const format = sanitizeSpeakingFormat(body.format);
  const fileName = `${participantCode}_${stage}_${format}_${taskId}.${getAudioExtension(mimeType)}`;
  const bytes = Buffer.from(audioBase64, "base64").length;
  const uploadedAt = new Date().toISOString();
  const common = {
    stage,
    format,
    taskId,
    fileName,
    mimeType,
    bytes,
    taskPrompt: String(body.taskPrompt || "").slice(0, 2000),
    recordingStartedAt: body.recordingStartedAt || null,
    recordingStoppedAt: body.recordingStoppedAt || uploadedAt,
    uploadedAt,
    ...sanitizeMeasures(body.measures)
  };

  let drive;
  try {
    drive = await uploadSpeakingAudioToGoogleDrive({
      type: "speaking_recording_uploaded",
      sessionId: body.sessionId,
      participantCode,
      loggedAt: uploadedAt,
      payload: { ...common, audioBase64 }
    });
  } catch (error) {
    console.error("Google Drive upload failed:", error);
    // Record the failure so the researcher can see which recording is missing.
    await recordEvent({
      type: "speaking_recording_upload_failed",
      sessionId: String(body.sessionId).slice(0, 64),
      participantCode,
      payload: { ...common, error: String(error.message || error).slice(0, 500) }
    }).catch(() => {});
    sendJson(res, 502, {
      ok: false,
      message: "Не удалось сохранить запись в Google Drive. Попробуйте ещё раз."
    });
    return;
  }

  await recordEvent({
    type: "speaking_recording_uploaded",
    sessionId: String(body.sessionId).slice(0, 64),
    participantCode,
    payload: {
      ...common,
      storage: "google-drive",
      driveFileId: drive.driveFileId || null,
      driveFileUrl: drive.driveFileUrl || null
    }
  });

  sendJson(res, 200, {
    ok: true,
    fileName,
    storage: "google-drive",
    driveFileId: drive.driveFileId || null,
    driveFileUrl: drive.driveFileUrl || null
  });
});