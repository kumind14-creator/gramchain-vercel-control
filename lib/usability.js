// Usability table: one row per participant x session x task (task_1..task_5).
// Unlike task_logs, tasks that were started but not finished, or never started, get their own row.

const TASK_IDS = ["task_1", "task_2", "task_3", "task_4", "task_5"];

const HEADERS = [
  "participantCode", "sessionId", "sessionNumber", "taskId", "taskLabel", "status", "orderStarted",
  "startedAt", "completedAt", "durationSec", "difficultyRating", "answerCorrect",
  "hintsOpened", "whyOpened", "wrongAnswers", "skippedExercises", "clientErrors", "languageToggles"
];

function ms(value) {
  const time = Date.parse(value);
  return Number.isFinite(time) ? time : null;
}

function buildUsabilityRows(events) {
  const sessions = new Map();
  for (const event of events) {
    if (!event.participantCode || !event.sessionId) continue;
    const key = `${event.participantCode}|${event.sessionId}`;
    if (!sessions.has(key)) sessions.set(key, { participantCode: event.participantCode, sessionId: event.sessionId, events: [] });
    sessions.get(key).events.push(event);
  }

  // Only sessions of the learning app (they have task events); speaking sessions are skipped.
  const learning = [...sessions.values()]
    .filter((s) => s.events.some((e) => String(e.type).startsWith("task_")))
    .map((s) => ({ ...s, events: s.events.slice().sort((a, b) => String(a.loggedAt).localeCompare(String(b.loggedAt))) }));

  const numbers = new Map();
  for (const session of learning.slice().sort((a, b) => String(a.events[0].loggedAt).localeCompare(String(b.events[0].loggedAt)))) {
    numbers.set(session.sessionId, (numbers.get(session.participantCode) || 0) + 1);
    numbers.set(session.participantCode, numbers.get(session.sessionId));
  }

  const rows = [];
  for (const session of learning) {
    const { events: list } = session;
    const lastMs = ms(list[list.length - 1].loggedAt);
    const find = (type, taskId) => list.find((e) => e.type === type && e.payload?.taskId === taskId);

    const tasks = TASK_IDS.map((taskId) => {
      const started = find("task_started", taskId);
      const completed = find("task_completed", taskId);
      const rated = find("task_difficulty_rated", taskId);
      const startMs = ms(started?.payload?.startedAt) ?? ms(completed?.payload?.startedAt);
      return { taskId, started, completed, rated, startMs };
    });
    const startTimes = tasks.map((t) => t.startMs).filter((v) => v !== null).sort((a, b) => a - b);

    for (const task of tasks) {
      const { taskId, started, completed, rated, startMs } = task;
      const label = (started || completed || rated)?.payload?.label || "";
      const status = completed ? "completed" : (startMs !== null ? "started_not_completed" : "not_started");
      const row = {
        participantCode: session.participantCode,
        sessionId: session.sessionId,
        sessionNumber: numbers.get(session.sessionId),
        taskId,
        taskLabel: label,
        status,
        orderStarted: startMs !== null ? startTimes.indexOf(startMs) + 1 : "",
        startedAt: startMs !== null ? new Date(startMs).toISOString() : "",
        completedAt: completed?.payload?.completedAt || "",
        durationSec: Number.isFinite(completed?.payload?.durationMs) ? Math.round(completed.payload.durationMs / 100) / 10 : "",
        difficultyRating: rated?.payload?.difficultyRating ?? "",
        answerCorrect: typeof completed?.payload?.answerCorrect === "boolean" ? String(completed.payload.answerCorrect) : "",
        hintsOpened: "", whyOpened: "", wrongAnswers: "", skippedExercises: "", clientErrors: "", languageToggles: ""
      };

      if (startMs !== null) {
        // Window of the task: until it was completed; if it never was, until the next task started (or the session ended).
        const endMs = completed
          ? (ms(completed.payload?.completedAt) ?? ms(completed.loggedAt))
          : (startTimes.find((t) => t > startMs) ?? lastMs);
        const inside = list.filter((e) => {
          const t = ms(e.loggedAt);
          return t !== null && t >= startMs && t <= endMs && !String(e.type).startsWith("task_");
        });
        const count = (fn) => inside.filter(fn).length;
        row.hintsOpened = count((e) => e.type === "hint_opened");
        row.whyOpened = count((e) => e.type === "why_opened");
        row.wrongAnswers = count((e) => e.type === "answer_submitted" && e.payload?.ok === false);
        row.skippedExercises = count((e) => e.type === "exercise_skipped");
        row.clientErrors = count((e) => e.type === "client_error");
        row.languageToggles = count((e) => e.type === "language_toggled");
      }
      rows.push(row);
    }
  }

  return rows.sort((a, b) => String(a.participantCode).localeCompare(String(b.participantCode))
    || a.sessionNumber - b.sessionNumber || a.taskId.localeCompare(b.taskId));
}

module.exports = { buildUsabilityRows, USABILITY_HEADERS: HEADERS };
