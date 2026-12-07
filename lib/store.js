// Research data storage (Firestore).
//
// Collections:
//   events/{autoId}              every research / speaking event, stored whole
//   practice_sessions/{sessionId} one cumulative document per practice session
//
// STORE=memory keeps everything in process memory and is meant for tests only.
// If Firebase credentials are missing in production the calls throw, so the
// failure is visible instead of silently losing data.

const EVENTS = "events";
const SESSIONS = "practice_sessions";

const memory = { events: [], sessions: new Map() };
let firestore = null;

function getDb() {
  if (firestore) {
    return firestore;
  }
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT is not set.");
  }
  const admin = require("firebase-admin");
  if (!admin.apps.length) {
    const text = raw.trim().startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8");
    const account = JSON.parse(text);
    admin.initializeApp({ credential: admin.credential.cert(account) });
  }
  firestore = admin.firestore();
  return firestore;
}

function useMemory() {
  return process.env.STORE === "memory";
}

function moscowDay(isoOrMs) {
  const ms = typeof isoOrMs === "number" ? isoOrMs : Date.parse(isoOrMs);
  return Number.isFinite(ms) ? new Date(ms + 3 * 3600000).toISOString().slice(0, 10) : "";
}

async function addEvent(entry) {
  const loggedAt = entry.loggedAt || new Date().toISOString();
  const doc = {
    type: entry.type,
    sessionId: entry.sessionId || "",
    participantCode: entry.participantCode || "",
    loggedAt,
    day: moscowDay(loggedAt),
    payload: entry.payload || {}
  };

  if (useMemory()) {
    memory.events.push(doc);
    return;
  }
  await getDb().collection(EVENTS).add(doc);
}

function normalizeDailyMs(value) {
  const result = {};
  if (!value || typeof value !== "object" || Array.isArray(value)) return result;
  for (const day of Object.keys(value)) {
    const ms = Number(value[day]);
    if (/^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(ms) && ms >= 0 && ms <= 86400000) {
      result[day] = ms;
    }
  }
  return result;
}

function buildPracticeRecord(body) {
  const payload = body.payload || {};
  const loggedAt = body.loggedAt || new Date().toISOString();
  const isCompleted = body.type === "practice_session_completed";
  const duration = Number(payload.practiceDurationMs);

  return {
    participantCode: body.participantCode || "",
    sessionId: body.sessionId || "",
    status: isCompleted ? "completed" : (["active", "paused"].includes(payload.status) ? payload.status : "started"),
    startedAt: payload.startedAt || loggedAt,
    completedAt: isCompleted ? (payload.completedAt || loggedAt) : "",
    practiceDurationMs: Number.isFinite(duration) && payload.practiceDurationMs !== undefined ? Math.max(0, duration) : null,
    lastSeenAt: payload.lastSeenAt || loggedAt,
    completionReason: payload.completionReason || "",
    trackingVersion: Number(payload.trackingVersion) === 2 ? 2 : null,
    dailyActiveMs: normalizeDailyMs(payload.dailyActiveMs),
    autoEndAt: Number.isFinite(Date.parse(payload.autoEndAt)) ? payload.autoEndAt : ""
  };
}

// Checkpoints are cumulative: retries and out-of-order requests must not
// reduce time, reopen a finished session or replace a newer status.
function mergePracticeRecord(existing, incoming) {
  if (!existing) {
    return incoming;
  }
  const older = Date.parse(incoming.lastSeenAt) < Date.parse(existing.lastSeenAt);
  const merged = { ...existing, ...incoming };

  merged.startedAt = existing.startedAt || incoming.startedAt;
  merged.practiceDurationMs = incoming.practiceDurationMs === null
    ? existing.practiceDurationMs
    : Math.max(Number(existing.practiceDurationMs) || 0, incoming.practiceDurationMs);

  if (existing.status === "completed") {
    merged.status = existing.status;
    merged.completedAt = existing.completedAt;
    merged.completionReason = existing.completionReason;
  } else if (older && incoming.status !== "completed") {
    merged.status = existing.status;
  }
  if (older) {
    merged.lastSeenAt = existing.lastSeenAt;
    merged.autoEndAt = existing.autoEndAt;
  }

  const days = normalizeDailyMs(existing.dailyActiveMs);
  const incomingDays = normalizeDailyMs(incoming.dailyActiveMs);
  for (const day of Object.keys(incomingDays)) {
    days[day] = Math.max(days[day] || 0, incomingDays[day]);
  }
  merged.dailyActiveMs = days;

  for (const key of ["completedAt", "completionReason", "autoEndAt", "trackingVersion"]) {
    if (merged[key] === "" || merged[key] === null) {
      merged[key] = existing[key] ?? merged[key];
    }
  }
  return merged;
}

async function upsertPracticeSession(body) {
  const incoming = buildPracticeRecord(body);
  if (!incoming.sessionId) {
    throw new Error("sessionId is required.");
  }

  if (useMemory()) {
    memory.sessions.set(incoming.sessionId, mergePracticeRecord(memory.sessions.get(incoming.sessionId), incoming));
    return;
  }

  const db = getDb();
  const ref = db.collection(SESSIONS).doc(incoming.sessionId);
  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);
    transaction.set(ref, mergePracticeRecord(snapshot.exists ? snapshot.data() : null, incoming));
  });
}

module.exports = {
  EVENTS,
  SESSIONS,
  addEvent,
  upsertPracticeSession,
  mergePracticeRecord,
  buildPracticeRecord,
  moscowDay,
  getDb,
  memory
};
