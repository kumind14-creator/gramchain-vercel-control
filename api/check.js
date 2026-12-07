const { route, sendJson } = require("../lib/http");
const { checkExerciseAnswer } = require("../lib/grammarEngine");
const { getBestExampleResponse } = require("../lib/exercises");

module.exports = route("POST", async (req, res, body) => {
  const exercise = body.exercise;
  const answer = String(body.answer ?? "");

  if (!exercise?.correctAnswer) {
    sendJson(res, 400, { ok: false, message: "Некорректное упражнение." });
    return;
  }

  sendJson(res, 200, {
    ok: true,
    checkResult: checkExerciseAnswer(exercise, answer),
    example: getBestExampleResponse(exercise)
  });
});