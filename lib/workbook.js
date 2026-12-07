// Excel workbook (one sheet per table) and the one-row-per-participant table for the research export.

const ExcelJS = require("exceljs");

function round(value, digits = 1) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

// One row per participant: learning summary + exercises per grammar + answers + speaking/task activity.
function buildParticipantRows({ learningSummary, grammarExposure, answerRows, taskRows, speakingRows, usabilityRows }) {
  const grammars = [...new Set(grammarExposure.map((r) => r.grammar))].sort();
  const codes = new Set([
    ...learningSummary.map((r) => r.participantCode),
    ...taskRows.map((r) => r.participantCode),
    ...speakingRows.map((r) => r.participantCode)
  ]);

  return [...codes].filter(Boolean).sort().map((code) => {
    const summary = learningSummary.find((r) => r.participantCode === code) || {};
    const row = {
      participantCode: code,
      totalExercises: summary.totalExercises ?? 0,
      twoFormExercises: summary.twoFormExercises ?? 0,
      threeFormExercises: summary.threeFormExercises ?? 0,
      customPractice: summary.customPractice ?? 0,
      freePractice: summary.freePractice ?? 0,
      totalMinutes: summary.totalMinutes ?? 0,
      sessions: summary.sessions ?? 0,
      activeDays: summary.activeDays ?? 0
    };

    for (const grammar of grammars) {
      const found = grammarExposure.find((r) => r.participantCode === code && r.grammar === grammar);
      row[`exposure ${grammar}`] = found ? found.exerciseCount : 0;
    }

    const answers = answerRows.filter((r) => r.participantCode === code);
    const correct = answers.filter((r) => r.isCorrect === "true").length;
    row.answersLogged = answers.length;
    row.answersCorrect = correct;
    row.shareCorrect = answers.length ? round(correct / answers.length, 3) : "";
    row.shortActivityAnswers = answers.filter((r) => r.shortActivity === "true").length;

    const tasks = taskRows.filter((r) => r.participantCode === code);
    const ratings = tasks.filter((r) => r.event === "task_difficulty_rated" && r.difficultyRating !== "")
      .map((r) => Number(r.difficultyRating)).filter(Number.isFinite);
    // Distinct tasks (task_1..task_5), counted across all sessions of the participant.
    const taskIds = (status) => new Set(usabilityRows
      .filter((r) => r.participantCode === code && r.status === status).map((r) => r.taskId));
    const completedIds = taskIds("completed");
    const unfinishedIds = taskIds("started_not_completed");
    row.tasksCompleted = completedIds.size;
    row.tasksNeverCompleted = [...unfinishedIds].filter((id) => !completedIds.has(id)).length;
    row.tasksRated = new Set(tasks.filter((r) => r.event === "task_difficulty_rated").map((r) => r.taskId)).size;
    row.meanDifficultyRating = ratings.length ? round(ratings.reduce((a, b) => a + b, 0) / ratings.length, 2) : "";

    const speaking = speakingRows.filter((r) => r.participantCode === code);
    row.speakingRecordingsUploaded = speaking.filter((r) => r.event === "speaking_recording_uploaded").length;
    row.speakingTasksSaved = speaking.filter((r) => r.event === "speaking_task_saved").length;
    row.speakingStagesCompleted = speaking.filter((r) => r.event === "speaking_stage_completed").length;
    return row;
  });
}

// sheets: [{ name, rows, headers? }]. Sheet names are limited to 31 characters.
async function writeWorkbook(file, sheets) {
  const workbook = new ExcelJS.Workbook();
  for (const { name, rows, headers } of sheets) {
    const columns = headers || (rows[0] ? Object.keys(rows[0]) : []);
    const sheet = workbook.addWorksheet(name.slice(0, 31), { views: [{ state: "frozen", ySplit: 1 }] });
    sheet.columns = columns.map((key) => ({ header: key, key, width: Math.min(Math.max(key.length + 2, 12), 40) }));
    sheet.getRow(1).font = { bold: true };
    for (const row of rows) sheet.addRow(row);
  }
  await workbook.xlsx.writeFile(file);
}

module.exports = { buildParticipantRows, writeWorkbook };
