// Paste this whole file into Code.gs of a NEW Apps Script project
// (script.google.com -> New project). It only saves speaking audio to
// Google Drive: /GramChain_speaking/pre|post/<participant code>/. All other logs live in Firestore.
//
// Setup:
// 1. Project Settings -> Script properties -> add DRIVE_WEBHOOK_SECRET
//    (the same value as DRIVE_WEBHOOK_SECRET in Vercel).
// 2. Deploy -> New deployment -> Web app. Execute as: Me. Who has access: Anyone.
// 3. Copy the /exec URL into DRIVE_WEBHOOK_URL in Vercel.

function doGet() {
  return jsonOut_({ ok: true, handler: "drive-audio", version: "2026-10-31-participant-folders" });
}

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    const secret = PropertiesService.getScriptProperties().getProperty("DRIVE_WEBHOOK_SECRET");
    if (!secret || body.secret !== secret) {
      return jsonOut_({ ok: false, error: "Unauthorized." });
    }
    if (body.type !== "speaking_recording_uploaded") {
      return jsonOut_({ ok: true, ignored: true });
    }
    return jsonOut_(Object.assign({ ok: true }, saveSpeakingAudioToDrive_(body)));
  } catch (error) {
    return jsonOut_({ ok: false, error: error.message });
  }
}

function jsonOut_(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}

function getOrCreateFolder_(parent, name) {
  const iterator = parent.getFoldersByName(name);
  return iterator.hasNext() ? iterator.next() : parent.createFolder(name);
}

// Folder layout: GramChain_speaking / pre|post / <participant code> / <files>
function saveSpeakingAudioToDrive_(body) {
  const payload = body.payload || {};
  const stage = payload.stage === "post" ? "post" : "pre";
  const code = String(body.participantCode || "").replace(/[^\w-]/g, "").slice(0, 64) || "unknown";
  // The lock keeps two simultaneous uploads from creating duplicate folders.
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  let folder;
  try {
    const root = DriveApp.getFoldersByName("GramChain_speaking");
    const speakingFolder = root.hasNext() ? root.next() : DriveApp.createFolder("GramChain_speaking");
    folder = getOrCreateFolder_(getOrCreateFolder_(speakingFolder, stage), code);
  } finally {
    lock.releaseLock();
  }
  const blob = Utilities.newBlob(
    Utilities.base64Decode(payload.audioBase64 || ""),
    payload.mimeType || "audio/webm",
    payload.fileName || "speaking_recording.webm"
  );
  const file = folder.createFile(blob);
  return {
    storage: "google-drive",
    driveFileId: file.getId(),
    driveFileUrl: file.getUrl(),
    driveFolderUrl: folder.getUrl()
  };
}