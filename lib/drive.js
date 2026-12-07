// Speaking audio goes to Google Drive through the Apps Script web app in
// apps-script/drive-audio.gs. Everything else lives in Firestore.

async function uploadSpeakingAudioToGoogleDrive(entry) {
  const url = String(process.env.DRIVE_WEBHOOK_URL || "").trim();
  if (!url) {
    throw new Error("DRIVE_WEBHOOK_URL is not set.");
  }

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ ...entry, secret: process.env.DRIVE_WEBHOOK_SECRET || "" })
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`Google Drive webhook returned ${response.status}${text ? `: ${text.slice(0, 200)}` : ""}`);
  }

  const payload = await response.json().catch(() => ({}));
  if (payload.ok === false) {
    throw new Error(payload.error || "Google Drive webhook failed.");
  }
  if (!payload.driveFileId && !payload.driveFileUrl) {
    throw new Error(
      "Webhook responded but did not confirm Google Drive save. "
      + `Response: ${JSON.stringify(payload).slice(0, 240)}`
    );
  }
  return payload;
}

function getAudioExtension(mimeType) {
  const normalized = String(mimeType || "").toLowerCase();
  if (normalized.includes("webm")) return "webm";
  if (normalized.includes("ogg")) return "ogg";
  if (normalized.includes("mp4") || normalized.includes("mpeg") || normalized.includes("aac")) return "m4a";
  return "webm";
}

module.exports = { uploadSpeakingAudioToGoogleDrive, getAudioExtension };
