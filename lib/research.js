const { addEvent, upsertPracticeSession } = require("./store");

const MAX_PAYLOAD_CHARS = 50000;
const PRACTICE_TYPES = new Set([
  "practice_session_started",
  "practice_session_progress",
  "practice_session_completed"
]);

// Practice-time checkpoints update one cumulative document per session instead
// of creating a new event every 30 seconds. Everything else is stored as an event.
async function recordEvent(entry) {
  if (JSON.stringify(entry.payload || {}).length > MAX_PAYLOAD_CHARS) {
    throw new Error("Слишком большой запрос.");
  }
  const normalized = { ...entry, loggedAt: entry.loggedAt || new Date().toISOString() };

  if (PRACTICE_TYPES.has(normalized.type)) {
    await upsertPracticeSession(normalized);
    return;
  }
  await addEvent(normalized);
}

module.exports = { recordEvent };
