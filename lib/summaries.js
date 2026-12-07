// Pure functions that rebuild the former Google Sheets summaries
// (learning_exercises, learning_summary, grammar_exposure, daily_learning_summary)
// from raw events and practice sessions. No I/O here.

const GRAMMAR_LABELS = {
  past_tense: "-았/었-",
  go_sipda: "-고 싶다",
  neuryeogo_hada: "-(으)려고 하다",
  aseo_eoseo: "-아서/어서",
  jiman: "-지만",
  eul_ttae: "-(으)ㄹ 때",
  ji_anta: "-지 않다",
  geot_gatda_adj: "-(으)ㄴ 것 같다",
  geot_gatda_verb_present: "-는 것 같다",
  ajida_eojida: "-아지다/어지다",
  myeon_eumyeon: "-면/으면"
};

const IDLE_LIMIT_MS = 15 * 60 * 1000;
const DAY_MS = 86400000;
const GOAL_MS = 600000;

function moscowDay(value) {
  if (value === "" || value === null || value === undefined) return "";
  const ms = typeof value === "number" ? value : new Date(value).getTime();
  return Number.isFinite(ms) ? new Date(ms + 3 * 3600000).toISOString().slice(0, 10) : "";
}

function isLearningAnswer(event) {
  const mode = event.payload?.mode;
  return event.type === "answer_submitted" && (mode === "self" || mode === "free");
}

function getExerciseKey(event) {
  const p = event.payload || {};
  return p.exerciseKey || `${p.exerciseIndex || ""}:${p.wordId || ""}`;
}

function sortByLoggedAt(events) {
  return [...events].sort((a, b) => String(a.loggedAt).localeCompare(String(b.loggedAt)));
}

// Sessions the browser could not close are finished the same way the old
// Apps Script timer did it: after the idle deadline the last-seen time is the end.
function finalizeSessions(sessions, now = Date.now()) {
  return sessions.map((session) => {
    if (session.status === "completed") return session;
    const seen = Date.parse(session.lastSeenAt);
    const deadline = session.autoEndAt ? Date.parse(session.autoEndAt) : seen + IDLE_LIMIT_MS;
    if (Number(session.trackingVersion) !== 2 || !Number.isFinite(seen) || !Number.isFinite(deadline) || now < deadline) {
      return session;
    }
    return {
      ...session,
      status: "completed",
      completedAt: new Date(seen).toISOString(),
      completionReason: "timeout"
    };
  });
}

// shortActivity marks answers faster than minMs (default 10 s). Nothing is
// removed: the researcher decides after a pilot whether to filter them.
function buildAnswerRows(events, options = {}) {
  const minMs = Number.isFinite(options.minMs) ? options.minMs : 10000;
  return sortByLoggedAt(events.filter(isLearningAnswer)).map((event) => {
    const p = event.payload || {};
    return {
      loggedAt: event.loggedAt,
      participantCode: event.participantCode,
      sessionId: event.sessionId,
      practiceSetId: p.practiceSetId || "",
      exerciseKey: getExerciseKey(event),
      mode: p.mode || "",
      practiceStage: p.practiceStage ?? 1,
      exerciseIndex: p.exerciseIndex ?? "",
      wordId: p.wordId || "",
      wordLemma: p.wordLemma || "",
      selectedGrammarIds: JSON.stringify(p.selectedGrammarIds || []),
      resolvedOrder: JSON.stringify(p.resolvedOrder || []),
      answer: p.answer ?? "",
      correctAnswer: p.correctAnswer ?? "",
      isCorrect: p.ok === true ? "true" : (p.ok === false ? "false" : ""),
      errorType: p.errorType ?? "",
      attemptNumber: p.attemptNumber ?? "",
      skipped: p.skipped === true ? "true" : "false",
      durationMs: p.durationMs ?? "",
      shortActivity: Number.isFinite(p.durationMs) && p.durationMs < minMs ? "true" : "false",
      exampleBankId: p.exampleBankId ?? "",
      page: p.page ?? "",
      view: p.view ?? ""
    };
  });
}

// One row per exercise: the first submitted answer.
function buildExerciseRows(events) {
  const seen = new Set();
  const rows = [];
  for (const event of sortByLoggedAt(events.filter(isLearningAnswer))) {
    const p = event.payload || {};
    const key = JSON.stringify([event.participantCode, event.sessionId, p.practiceSetId || "", getExerciseKey(event)]);
    if (seen.has(key)) continue;
    seen.add(key);
    const grammarIds = Array.isArray(p.selectedGrammarIds) ? p.selectedGrammarIds : [];
    rows.push({
      participantCode: event.participantCode,
      sessionId: event.sessionId,
      practiceSetId: p.practiceSetId || "",
      exerciseKey: getExerciseKey(event),
      mode: p.mode || "",
      practiceStage: p.practiceStage ?? 1,
      grammarFormCount: grammarIds.length,
      selectedGrammarIdsJson: JSON.stringify(grammarIds),
      firstSubmittedAt: event.loggedAt
    });
  }
  return rows;
}

function buildLearningSummary(exerciseRows, sessions, now = new Date().toISOString()) {
  const codes = new Set([...exerciseRows.map((r) => r.participantCode), ...sessions.map((s) => s.participantCode)]);
  return [...codes].filter(Boolean).sort().map((code) => {
    const exercises = exerciseRows.filter((r) => r.participantCode === code);
    const own = sessions.filter((s) => s.participantCode === code);
    const sessionIds = new Set([...own.map((s) => s.sessionId), ...exercises.map((r) => r.sessionId)].filter(Boolean));
    const activeDays = new Set([
      ...own.map((s) => String(s.startedAt || "").slice(0, 10)),
      ...exercises.map((r) => String(r.firstSubmittedAt || "").slice(0, 10))
    ].filter(Boolean));
    const totalMs = own.reduce((sum, s) => sum + (Number(s.practiceDurationMs) || 0), 0);

    return {
      participantCode: code,
      totalExercises: exercises.length,
      twoFormExercises: exercises.filter((r) => r.grammarFormCount === 2).length,
      threeFormExercises: exercises.filter((r) => r.grammarFormCount === 3).length,
      customPractice: exercises.filter((r) => r.mode === "self").length,
      freePractice: exercises.filter((r) => r.mode === "free").length,
      totalMinutes: Math.round((totalMs / 60000) * 10) / 10,
      sessions: sessionIds.size,
      activeDays: activeDays.size,
      updatedAt: now
    };
  });
}

function buildGrammarExposure(exerciseRows, now = new Date().toISOString()) {
  const counts = new Map();
  for (const row of exerciseRows) {
    let ids = [];
    try { ids = JSON.parse(row.selectedGrammarIdsJson || "[]"); } catch (_) { ids = []; }
    if (!Array.isArray(ids)) continue;
    for (const raw of ids) {
      const id = String(raw || "").trim();
      if (!id) continue;
      const key = JSON.stringify([row.participantCode, GRAMMAR_LABELS[id] || id]);
      counts.set(key, (counts.get(key) || 0) + 1);
    }
  }
  return [...counts.entries()].sort().map(([key, count]) => {
    const [participantCode, grammar] = JSON.parse(key);
    return { participantCode, grammar, exerciseCount: count, updatedAt: now };
  });
}

function buildDailyRows(exerciseRows, sessions, nowMs = Date.now()) {
  const today = moscowDay(nowMs);
  const firstDays = {};
  const stats = {};
  const sessionDays = {};

  function cell(code, day) {
    if (!code || !day || day > today) return null;
    if (!firstDays[code] || day < firstDays[code]) firstDays[code] = day;
    const key = JSON.stringify([code, day]);
    if (!stats[key]) stats[key] = { ms: 0, exercises: 0, sessions: {}, measured: false, unknown: false };
    return stats[key];
  }

  for (const session of sessions) {
    const code = String(session.participantCode || "");
    const start = cell(code, moscowDay(session.startedAt));
    if (!start) continue;
    const days = session.dailyActiveMs && typeof session.dailyActiveMs === "object" ? session.dailyActiveMs : null;
    if (!days) {
      start.unknown = true;
    } else {
      start.measured = true;
      const mapped = Object.values(days).reduce((sum, ms) => sum + Number(ms), 0);
      if (mapped + 1 < (Number(session.practiceDurationMs) || 0)) start.unknown = true;
    }
    for (const day of Object.keys(days || {})) {
      const current = cell(code, day);
      if (!current) continue;
      current.measured = true;
      const key = JSON.stringify([code, String(session.sessionId || ""), day]);
      sessionDays[key] = Math.max(sessionDays[key] || 0, Number(days[day]));
    }
  }

  for (const key of Object.keys(sessionDays)) {
    const [code, sessionId, day] = JSON.parse(key);
    const current = cell(code, day);
    current.ms += sessionDays[key];
    if (sessionDays[key] > 0) current.sessions[sessionId] = true;
  }

  for (const row of exerciseRows) {
    const current = cell(String(row.participantCode || ""), moscowDay(row.firstSubmittedAt));
    if (!current) continue;
    current.exercises += 1;
    current.sessions[String(row.sessionId || "")] = true;
    if (!current.measured) current.unknown = true;
  }

  const rows = [];
  for (const code of Object.keys(firstDays).sort()) {
    let day = firstDays[code];
    // Days without activity stay in the table so gaps are visible.
    for (let guard = 0; day <= today && guard < 10000; guard += 1) {
      const current = stats[JSON.stringify([code, day])]
        || { ms: 0, exercises: 0, sessions: {}, measured: false, unknown: false };
      rows.push({
        participantCode: code,
        dateMoscow: day,
        minutes: Math.floor(current.ms / 60000 * 100) / 100,
        seconds: Math.floor(current.ms / 1000),
        exercisesAnswered: current.exercises,
        sessions: Object.keys(current.sessions).length,
        goalMinutes: 10,
        goalStatus: current.ms >= GOAL_MS ? "Выполнено" : (current.unknown ? "Нет полных данных" : "Не выполнено"),
        dataQuality: current.unknown ? "Неполный учёт времени" : (current.measured ? "Активное время" : "Нет записей")
      });
      day = moscowDay(Date.parse(`${day}T00:00:00+03:00`) + DAY_MS);
    }
  }
  return rows;
}

function toCsv(rows, headers, delimiter = ",") {
  const columns = headers || (rows[0] ? Object.keys(rows[0]) : []);
  const escape = (value) => {
    if (value === null || value === undefined) return "";
    const text = typeof value === "object" ? JSON.stringify(value) : String(value);
    return text.includes(delimiter) || /["\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return [columns.join(delimiter), ...rows.map((row) => columns.map((c) => escape(row[c])).join(delimiter))].join("\r\n");
}

module.exports = {
  GRAMMAR_LABELS,
  moscowDay,
  finalizeSessions,
  buildAnswerRows,
  buildExerciseRows,
  buildLearningSummary,
  buildGrammarExposure,
  buildDailyRows,
  toCsv
};
