const { route, sendJson } = require("../../lib/http");
const { getBestExampleResponse } = require("../../lib/exercises");

module.exports = route("POST", async (req, res, body) => {
  const exercise = body.exercise;

  if (!exercise?.correctAnswer) {
    sendJson(res, 400, { ok: false, message: "Некорректное упражнение." });
    return;
  }

  const example = getBestExampleResponse(exercise);

  // The learner sees the Russian situation before answering, not the Korean
  // sentence that contains the completed target form. The full object is
  // returned once so the later feedback uses this exact same example.
  sendJson(res, 200, {
    ok: true,
    example: example || null,
    situationRu: example?.meaningRu || null,
    situationTargetRu: example?.targetRu || null,
    situationEn: example?.meaningEn || null,
    situationTargetEn: example?.targetEn || null
  });
});