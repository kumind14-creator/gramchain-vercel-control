const { route, sendJson } = require("../../lib/http");
const { grammarList, generateExerciseBatch } = require("../../lib/grammarEngine");
const { EXERCISES_PER_SET, buildExerciseSetResponse } = require("../../lib/exercises");

// Control group: free practice = the app picks ONE grammar at random and gives 5 words with it
// (the same as custom practice, but the learner does not choose). There is no difficulty level,
// because in the experimental version difficulty means the length of the chain.
module.exports = route("POST", async (req, res) => {
  const grammarIds = grammarList.map((grammar) => grammar.id).sort(() => Math.random() - 0.5);
  for (const grammarId of grammarIds) {
    const result = generateExerciseBatch([grammarId], { count: EXERCISES_PER_SET });
    if (!result.ok) continue;
    sendJson(res, 200, buildExerciseSetResponse(result, { mode: "free", selectedGrammarIds: [grammarId] }));
    return;
  }
  sendJson(res, 200, buildExerciseSetResponse({ ok: false }, { mode: "free", selectedGrammarIds: [] }));
});
