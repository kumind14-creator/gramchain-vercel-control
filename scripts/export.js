// Exports Firestore research data to CSV files (UTF-8 with BOM, opens in Excel),
// plus participants.csv (one row per participant) and gramchain_export.xlsx (all tables as sheets).
//
//   npm run export                       all data
//   npm run export -- --since 2026-11-01 only events logged on/after this date
//   npm run export -- --out my-folder
//   npm run export -- --min-ms 15000     answers faster than this get shortActivity=true (default 10000)
//
// Needs FIREBASE_SERVICE_ACCOUNT in the environment (or in .env).
// Note: summaries (learning_summary, daily_learning_summary, ...) are rebuilt from
// the exported data, so use a full export (no --since) when you need them.

const fs = require("fs");
const path = require("path");
const {
  finalizeSessions,
  buildAnswerRows,
  buildExerciseRows,
  buildLearningSummary,
  buildGrammarExposure,
  buildDailyRows,
  toCsv
} = require("../lib/summaries");
const { buildParticipantRows, writeWorkbook } = require("../lib/workbook");
const { buildUsabilityRows, USABILITY_HEADERS } = require("../lib/usability");

function loadDotEnv() {
  const file = path.join(__dirname, "..", ".env");
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (match && !process.env[match[1]]) process.env[match[1]] = match[2];
  }
}

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--since") args.since = argv[++i];
    else if (argv[i] === "--out") args.out = argv[++i];
    else if (argv[i] === "--min-ms") args.minMs = Number(argv[++i]);
  }
  return args;
}

async function readAll(query) {
  const docs = [];
  let last = null;
  for (;;) {
    let page = query.limit(5000);
    if (last) page = page.startAfter(last);
    const snapshot = await page.get();
    snapshot.forEach((doc) => docs.push(doc.data()));
    if (snapshot.size < 5000) return docs;
    last = snapshot.docs[snapshot.docs.length - 1];
  }
}

const sheets = [];

function write(dir, name, rows, headers) {
  sheets.push({ name, rows, headers });
  const file = path.join(dir, `${name}.csv`);
  fs.writeFileSync(file, `﻿${toCsv(rows, headers, ";")}`, "utf8");
  console.log(`${name}.csv  ${rows.length} rows`);
}

async function main() {
  loadDotEnv();
  const args = parseArgs(process.argv.slice(2));
  const { getDb, EVENTS, SESSIONS } = require("../lib/store");
  const db = getDb();

  let eventsQuery = db.collection(EVENTS).orderBy("loggedAt");
  if (args.since) eventsQuery = eventsQuery.where("loggedAt", ">=", `${args.since}T00:00:00`);
  const events = await readAll(eventsQuery);
  const sessions = finalizeSessions(await readAll(db.collection(SESSIONS).orderBy("startedAt")));

  const stamp = new Date().toISOString().replace(/[:T]/g, "-").slice(0, 16);
  const dir = path.resolve(args.out || path.join(__dirname, "..", "exports", stamp));
  fs.mkdirSync(dir, { recursive: true });

  const exerciseRows = buildExerciseRows(events);
  write(dir, "answer_logs", buildAnswerRows(events, { minMs: args.minMs }));
  write(dir, "client_errors", events.filter((e) => e.type === "client_error" || e.type === "speaking_client_error").map((e) => ({
    loggedAt: e.loggedAt,
    participantCode: e.participantCode,
    sessionId: e.sessionId,
    event: e.type,
    page: e.payload.page || "",
    view: e.payload.view || "",
    kind: e.payload.kind || "",
    path: e.payload.path || "",
    status: e.payload.status ?? "",
    message: e.payload.message || "",
    source: e.payload.source || "",
    line: e.payload.line ?? ""
  })));
  write(dir, "learning_exercises", exerciseRows);
  write(dir, "learning_summary", buildLearningSummary(exerciseRows, sessions));
  write(dir, "grammar_exposure", buildGrammarExposure(exerciseRows));
  write(dir, "daily_learning_summary", buildDailyRows(exerciseRows, sessions));
  write(dir, "session_durations", sessions.map((s) => ({ ...s, dailyActiveMs: JSON.stringify(s.dailyActiveMs || {}) })));
  write(dir, "task_logs", events.filter((e) => e.type.startsWith("task_")).map((e) => ({
    loggedAt: e.loggedAt,
    participantCode: e.participantCode,
    sessionId: e.sessionId,
    event: e.type,
    taskId: e.payload.taskId || "",
    label: e.payload.label || "",
    status: e.payload.status || "",
    startedAt: e.payload.startedAt || "",
    completedAt: e.payload.completedAt || "",
    durationMs: e.payload.durationMs ?? "",
    difficultyRating: e.payload.difficultyRating ?? ""
  })));
  write(dir, "speaking_logs", events.filter((e) => e.type.startsWith("speaking_")).map((e) => ({
    loggedAt: e.loggedAt,
    participantCode: e.participantCode,
    sessionId: e.sessionId,
    event: e.type,
    ...e.payload
  })), ["loggedAt", "participantCode", "sessionId", "event", "stage", "format", "taskId", "taskOrder", "fileName",
    "autoLatencyMs", "autoDurationMs", "autoSpeechDetected", "autoCheck", "autoFormsCorrect", "autoFormsTotal", "autoFormsMissed", "autoTranscript", "autoMeasureNote",
    "storage", "driveFileId", "driveFileUrl", "recordingStartedAt", "recordingStoppedAt", "uploadedAt",
    "bytes", "durationMs", "completedAt", "uploadedFiles", "taskCount", "taskPrompt", "error"]);
  write(dir, "events_all", events.map((e) => ({
    loggedAt: e.loggedAt,
    day: e.day,
    participantCode: e.participantCode,
    sessionId: e.sessionId,
    type: e.type,
    payload: JSON.stringify(e.payload || {})
  })));

  write(dir, "usability_tasks", buildUsabilityRows(events), USABILITY_HEADERS);

  const rowsOf = (name) => sheets.find((s) => s.name === name).rows;
  const participants = buildParticipantRows({
    usabilityRows: rowsOf("usability_tasks"),
    learningSummary: rowsOf("learning_summary"),
    grammarExposure: rowsOf("grammar_exposure"),
    answerRows: rowsOf("answer_logs"),
    taskRows: rowsOf("task_logs"),
    speakingRows: rowsOf("speaking_logs")
  });
  write(dir, "participants", participants);
  await writeWorkbook(path.join(dir, "gramchain_export.xlsx"), [
    // participants first, the raw event dump last
    ...["participants", "usability_tasks", "learning_summary", "daily_learning_summary", "grammar_exposure", "learning_exercises",
      "answer_logs", "session_durations", "task_logs", "speaking_logs", "client_errors", "events_all"]
      .map((name) => sheets.find((s) => s.name === name))
  ]);
  console.log("gramchain_export.xlsx  all tables as sheets");

  console.log(`\nSaved to ${dir}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
