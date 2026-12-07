const { route, sendJson } = require("../../lib/http");
const { generateExerciseBatch } = require("../../lib/grammarEngine");
const {
  CONTROL_GRAMMAR_SELECTION,
  EXERCISES_PER_SET,
  buildExerciseSetResponse
} = require("../../lib/exercises");

// Control group: the learner chooses ONE grammar and gets 5 words with it.
module.exports = route("POST", async (req, res, body) => {
  const grammarIds = Array.isArray(body.grammarIds) ? body.grammarIds : [];

  if (grammarIds.length !== CONTROL_GRAMMAR_SELECTION) {
    sendJson(res, 400, {
      ok: false,
      message: "Выберите одну грамматику."
    });
    return;
  }

  const result = generateExerciseBatch(grammarIds, { count: EXERCISES_PER_SET });
  sendJson(res, 200, buildExerciseSetResponse(result, { mode: "self", selectedGrammarIds: grammarIds }));
});
