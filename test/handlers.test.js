process.env.STORE = "memory";
process.env.DRIVE_WEBHOOK_URL = "https://drive.example/exec";
process.env.DRIVE_WEBHOOK_SECRET = "s3cret";

const assert = require("assert");
const path = require("path");
const { memory } = require("../lib/store");
const summaries = require("../lib/summaries");

function load(rel) {
  return require(path.join(__dirname, "..", "api", rel));
}

async function call(handler, method, body) {
  const res = {
    statusCode: 200,
    headers: {},
    status(code) { this.statusCode = code; return this; },
    setHeader(name, value) { this.headers[name] = value; return this; },
    send(text) { this.text = text; return this; }
  };
  await handler({ method, body }, res);
  return { status: res.statusCode, json: JSON.parse(res.text) };
}

const tests = [];
const test = (name, fn) => tests.push([name, fn]);

test("options", async () => {
  const r = await call(load("options.js"), "GET");
  assert.equal(r.status, 200);
  assert.ok(r.json.options.selfPractice.grammars.length > 5);
  assert.equal((await call(load("options.js"), "POST")).status, 405);
});

test("self exercise -> context -> check use the example bank", async () => {
  // Control group: one grammar, 5 words.
  const self = await call(load("exercise/self.js"), "POST", { grammarIds: ["go_sipda"] });
  assert.equal(self.status, 200);
  assert.equal(self.json.ok, true);
  assert.equal(self.json.exercises.length, 5);
  assert.ok(self.json.exercises.every((exercise) => exercise.resolvedOrder.join() === "go_sipda"));

  const exercise = self.json.exercises[0];
  const ctx = await call(load("exercise/context.js"), "POST", { exercise });
  assert.ok(ctx.json.example?.sentence, "context returns a bank example");
  assert.ok(ctx.json.example.bankId);

  const check = await call(load("check.js"), "POST", { exercise, answer: exercise.correctAnswer });
  assert.equal(check.json.checkResult.ok, true);
  assert.equal(check.json.example.sentence, ctx.json.example.sentence, "same variant in context and check");

  const wrong = await call(load("check.js"), "POST", { exercise, answer: "틀렸어요" });
  assert.equal(wrong.json.checkResult.ok, false);

  assert.equal((await call(load("exercise/self.js"), "POST", { grammarIds: ["go_sipda", "past_tense"] })).status, 400);
  assert.equal((await call(load("exercise/self.js"), "POST", { grammarIds: [] })).status, 400);
});

test("free exercise", async () => {
  const r = await call(load("exercise/free.js"), "POST", { difficulty: "hard" });
  assert.equal(r.json.ok, true);
  // Control group: one grammar picked by the app, 5 words.
  assert.equal(r.json.exercises.length, 5);
  assert.equal(new Set(r.json.exercises.map((exercise) => exercise.resolvedOrder.join())).size, 1);
  assert.ok(r.json.exercises.every((exercise) => exercise.resolvedOrder.length === 1));
});

test("control: every single-grammar exercise has a bank sentence without other grammars", async () => {
  const { grammarList, wordList, generateExercise } = require("../lib/grammarEngine");
  const { getBestExampleResponse } = require("../lib/exercises");
  let served = 0;
  for (const grammar of grammarList) {
    for (const word of wordList) {
      const exercise = generateExercise([grammar.id], word.id);
      if (!exercise.ok) continue;
      const example = getBestExampleResponse(exercise);
      assert.ok(example?.sentence?.includes(exercise.correctAnswer), `${word.id}|${grammar.id} has a sentence`);
      assert.ok(example.meaningRu.includes(example.targetRu), `${word.id}|${grammar.id} target in translation`);
      served += 1;
    }
  }
  assert.equal(served, 422);
});

test("every grammar can be chosen alone and is served from the bank", async () => {
  const opts = (await call(load("options.js"), "GET")).json;
  assert.equal(opts.constraints.minGrammarSelection, 1);
  assert.equal(opts.constraints.maxGrammarSelection, 1);
  for (const grammarId of opts.options.selfPractice.grammars.map((g) => g.id)) {
    const r = await call(load("exercise/self.js"), "POST", { grammarIds: [grammarId] });
    assert.equal(r.json.ok, true, grammarId);
    assert.equal(r.json.exercises.length, 5, grammarId);
    for (const exercise of r.json.exercises) {
      const ctx = await call(load("exercise/context.js"), "POST", { exercise });
      assert.ok(ctx.json.example, `no bank example for ${exercise.word.id} ${exercise.resolvedOrder}`);
    }
  }
});

test("compatibility map: practicable sets and reasons", async () => {
  const r = await call(load("compatibility.js"), "GET");
  const sets = r.json.sets;
  assert.equal(sets["go_sipda+past_tense"].status, "ok");
  assert.equal(sets["aseo_eoseo+past_tense"].status, "grammar");
  assert.ok(sets["aseo_eoseo+past_tense"].messageRu.includes("-아서/어서"));
  // Control group: custom practice takes one grammar, so the map is not used by the selection screen;
  // it is still built (free practice picks chains internally).
  for (const value of Object.values(sets)) {
    if (value.status !== "ok") assert.ok(value.messageRu && value.messageEn);
  }
});

test("review set: one exercise per chain, another word when possible", async () => {
  const r = await call(load("exercise/review.js"), "POST", {
    chains: [{ grammarIds: ["go_sipda", "past_tense"], avoidWordIds: ["gada"] }, { grammarIds: ["ji_anta", "jiman"], avoidWordIds: [] }]
  });
  assert.equal(r.json.ok, true);
  assert.equal(r.json.mode, "review");
  assert.equal(r.json.exercises.length, 2);
  assert.notEqual(r.json.exercises[0].word.id, "gada");
  assert.equal((await call(load("exercise/review.js"), "POST", { chains: [] })).status, 400);
});

test("research session + events are stored whole", async () => {
  const start = await call(load("research/session/start.js"), "POST", { participantCode: " P 001!! " });
  assert.equal(start.json.participantCode, "P001");
  assert.equal((await call(load("research/session/start.js"), "POST", { participantCode: "" })).status, 400);

  const event = await call(load("research/event.js"), "POST", {
    sessionId: start.json.sessionId, participantCode: "P001", eventType: "hint_opened", payload: { wordId: "gada" }
  });
  assert.equal(event.status, 200);
  const stored = memory.events.find((e) => e.type === "hint_opened");
  assert.equal(stored.payload.wordId, "gada");
  assert.match(stored.day, /^\d{4}-\d{2}-\d{2}$/);

  const bad = await call(load("research/event.js"), "POST", {
    sessionId: "x", participantCode: "P001", eventType: "Bad Type!", payload: {}
  });
  assert.equal(bad.status, 400);

  // sendBeacon may deliver the body as a string
  const beacon = await call(load("research/event.js"), "POST", JSON.stringify({
    sessionId: "x", participantCode: "P001", eventType: "why_opened", payload: {}
  }));
  assert.equal(beacon.status, 200);
});

test("practice checkpoints are cumulative and never go backwards", async () => {
  const send = (type, payload) => call(load("research/event.js"), "POST", {
    sessionId: "S1", participantCode: "P002", eventType: type, payload
  });
  const base = { startedAt: "2026-10-30T10:00:00.000Z", trackingVersion: 2, autoEndAt: "2026-10-30T10:15:00.000Z" };

  await send("practice_session_started", { ...base, practiceDurationMs: 0, lastSeenAt: "2026-10-30T10:00:00.000Z", status: "active", dailyActiveMs: {} });
  await send("practice_session_progress", { ...base, practiceDurationMs: 60000, lastSeenAt: "2026-10-30T10:01:00.000Z", status: "active", dailyActiveMs: { "2026-10-30": 60000 } });
  // late, older checkpoint must not reduce anything
  await send("practice_session_progress", { ...base, practiceDurationMs: 30000, lastSeenAt: "2026-10-30T10:00:30.000Z", status: "paused", dailyActiveMs: { "2026-10-30": 30000 } });
  let s = memory.sessions.get("S1");
  assert.equal(s.practiceDurationMs, 60000);
  assert.equal(s.dailyActiveMs["2026-10-30"], 60000);
  assert.equal(s.status, "active");

  await send("practice_session_completed", { ...base, practiceDurationMs: 90000, lastSeenAt: "2026-10-30T10:01:30.000Z", completedAt: "2026-10-30T10:01:30.000Z", completionReason: "manual", status: "completed", dailyActiveMs: { "2026-10-30": 90000 } });
  // a stale "progress" after completion must not reopen it
  await send("practice_session_progress", { ...base, practiceDurationMs: 95000, lastSeenAt: "2026-10-30T10:02:00.000Z", status: "active", dailyActiveMs: { "2026-10-30": 95000 } });
  s = memory.sessions.get("S1");
  assert.equal(s.status, "completed");
  assert.equal(s.completionReason, "manual");
  assert.equal(s.practiceDurationMs, 95000);
  assert.equal(memory.events.filter((e) => e.type.startsWith("practice_session")).length, 0, "checkpoints are not events");
});

test("speaking flow and Drive upload", async () => {
  const cfg = await call(load("speaking/config.js"), "GET");
  assert.equal(cfg.json.stages.pre.length, 10);
  const start = await call(load("speaking/session/start.js"), "POST", { participantCode: "P003", stage: "post" });
  assert.equal(start.json.tasks.length, 10);

  const ev = await call(load("speaking/event.js"), "POST", {
    sessionId: start.json.sessionId, participantCode: "P003", stage: "post", eventType: "practice_task_completed", payload: { durationMs: 4200 }
  });
  assert.equal(ev.status, 200);
  assert.equal(memory.events.find((e) => e.type === "speaking_practice_task_completed").payload.durationMs, 4200);

  let sent;
  global.fetch = async (url, options) => {
    sent = JSON.parse(options.body);
    return { ok: true, json: async () => ({ ok: true, driveFileId: "F1", driveFileUrl: "https://drive/F1" }) };
  };
  const up = await call(load("speaking/recording/upload.js"), "POST", {
    sessionId: start.json.sessionId, participantCode: "P003", stage: "post", taskId: "task01",
    mimeType: "audio/webm;codecs=opus", audioBase64: Buffer.from("audio").toString("base64"),
    measures: { speechDetected: true, latencyMs: 1234.4, durationMs: 2500, check: "incorrect", transcript: "비싸 것 같아서",
      formsCorrect: 1, formsTotal: 2, formsMissed: "-(으)ㄴ 것 같다" }
  });
  assert.equal(up.json.fileName, "P003_post_controlled_task01.webm");
  assert.equal(up.json.driveFileId, "F1");
  assert.equal(sent.secret, "s3cret");
  assert.ok(sent.payload.audioBase64, "audio is sent to Drive...");
  const logged = memory.events.find((e) => e.type === "speaking_recording_uploaded");
  assert.ok(!("audioBase64" in logged.payload), "...but never stored in Firestore");
  assert.equal(logged.payload.driveFileId, "F1");
  assert.equal(logged.payload.autoLatencyMs, 1234);
  assert.equal(logged.payload.autoCheck, "incorrect");
  assert.equal(logged.payload.autoFormsCorrect, 1);
  assert.equal(logged.payload.autoFormsTotal, 2);
  assert.equal(logged.payload.autoFormsMissed, "-(으)ㄴ 것 같다");
  assert.equal(logged.payload.format, "controlled");

  const free = await call(load("speaking/session/start.js"), "POST", { participantCode: "P003", stage: "pre", format: "free" });
  assert.equal(free.json.format, "free");
  assert.ok(free.json.tasks.every((task) => !task.hintKo), "free format has no Korean prompts");
  assert.ok(free.json.tasks.every((task) => task.forms.length === task.formCount), "every task lists the forms of its chain");

  global.fetch = async () => ({ ok: false, status: 500, text: async () => "boom" });
  const failed = await call(load("speaking/recording/upload.js"), "POST", {
    sessionId: start.json.sessionId, participantCode: "P003", stage: "post", taskId: "task02",
    audioBase64: Buffer.from("audio").toString("base64")
  });
  assert.equal(failed.status, 502);
  assert.ok(memory.events.find((e) => e.type === "speaking_recording_upload_failed"));
});

test("summaries: daily goal, dedupe and timeout", async () => {
  const answer = (code, sessionId, key, at, extra = {}) => ({
    type: "answer_submitted", participantCode: code, sessionId, loggedAt: at,
    payload: { mode: "self", practiceSetId: "set1", exerciseKey: key, selectedGrammarIds: ["go_sipda", "past_tense"], ok: true, ...extra }
  });
  const events = [
    answer("A", "s1", "k1", "2026-10-30T07:00:00.000Z"),
    answer("A", "s1", "k1", "2026-10-30T07:01:00.000Z", { ok: false, attemptNumber: 2 }),
    answer("A", "s1", "k2", "2026-10-30T07:02:00.000Z", { mode: "free" })
  ];
  const exercises = summaries.buildExerciseRows(events);
  assert.equal(exercises.length, 2, "retries do not create new exercises");
  assert.equal(summaries.buildAnswerRows(events).length, 3);

  const sessions = summaries.finalizeSessions([
    { participantCode: "A", sessionId: "s1", status: "active", trackingVersion: 2, startedAt: "2026-10-30T07:00:00.000Z",
      lastSeenAt: "2026-10-30T07:10:00.000Z", autoEndAt: "2026-10-30T07:25:00.000Z", practiceDurationMs: 600000,
      dailyActiveMs: { "2026-10-30": 600000 } }
  ], Date.parse("2026-10-30T09:00:00.000Z"));
  assert.equal(sessions[0].status, "completed");
  assert.equal(sessions[0].completionReason, "timeout");

  const daily = summaries.buildDailyRows(exercises, sessions, Date.parse("2026-10-31T09:00:00.000Z"));
  assert.equal(daily.length, 2, "gap/next day is listed");
  assert.equal(daily[0].goalStatus, "Выполнено");
  assert.equal(daily[0].exercisesAnswered, 2);
  assert.equal(daily[1].dataQuality, "Нет записей");

  const sum = summaries.buildLearningSummary(exercises, sessions)[0];
  assert.equal(sum.totalExercises, 2);
  assert.equal(sum.twoFormExercises, 2);
  assert.equal(sum.totalMinutes, 10);
  const exposure = summaries.buildGrammarExposure(exercises);
  assert.deepEqual(exposure.map((e) => [e.grammar, e.exerciseCount]), [["-고 싶다", 2], ["-았/었-", 2]]);
});

test("page/view and client errors are stored; short answers are flagged, not removed", async () => {
  const r = await call(load("research/event.js"), "POST", {
    sessionId: "S9", participantCode: "P009", eventType: "client_error",
    payload: { page: "/", view: "exercise", kind: "api_error", path: "/api/check", status: 500, message: "boom" }
  });
  assert.equal(r.status, 200);
  const stored = memory.events.find((e) => e.type === "client_error");
  assert.equal(stored.payload.view, "exercise");
  assert.equal(stored.payload.status, 500);

  const speaking = await call(load("speaking/event.js"), "POST", {
    sessionId: "S9", participantCode: "P009", stage: "pre", eventType: "client_error",
    payload: { page: "/speaking-test", view: "task", kind: "js_error", message: "x" }
  });
  assert.equal(speaking.status, 200);
  assert.ok(memory.events.find((e) => e.type === "speaking_client_error"));

  const events = [10, 3000, 12000].map((ms, i) => ({
    type: "answer_submitted", participantCode: "A", sessionId: "s", loggedAt: `2026-10-30T07:0${i}:00.000Z`,
    payload: { mode: "self", exerciseKey: `k${i}`, durationMs: ms, page: "/", view: "exercise" }
  }));
  const rows = summaries.buildAnswerRows(events);
  assert.equal(rows.length, 3, "nothing removed");
  assert.deepEqual(rows.map((x) => x.shortActivity), ["true", "true", "false"]);
  assert.equal(rows[0].view, "exercise");
  assert.deepEqual(summaries.buildAnswerRows(events, { minMs: 100 }).map((x) => x.shortActivity), ["true", "false", "false"]);
});

(async () => {
  let failed = 0;
  for (const [name, fn] of tests) {
    try {
      await fn();
      console.log(`ok   ${name}`);
    } catch (error) {
      failed += 1;
      console.log(`FAIL ${name}\n     ${error.stack.split("\n").slice(0, 4).join("\n     ")}`);
    }
  }
  process.exit(failed ? 1 : 0);
})();
