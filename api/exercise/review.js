const { route, sendJson } = require("../../lib/http");
const { grammarList, generateExerciseBatch } = require("../../lib/grammarEngine");
const { MAX_GRAMMAR_SELECTION, EXERCISES_PER_SET, buildExerciseSetResponse } = require("../../lib/exercises");

const knownIds = new Set(grammarList.map((grammar) => grammar.id));

// Review set: one exercise per chain the learner got wrong earlier, with another
// word than the one in the mistake whenever the app has one.
module.exports = route("POST", async (req, res, body) => {
  const chains = (Array.isArray(body.chains) ? body.chains : [])
    .map((chain) => ({
      grammarIds: (Array.isArray(chain?.grammarIds) ? chain.grammarIds : []).filter((id) => knownIds.has(id)),
      avoidWordIds: Array.isArray(chain?.avoidWordIds) ? chain.avoidWordIds.map(String) : []
    }))
    // Control group: the mistakes are on single grammars, so one grammar is enough here.
    .filter((chain) => chain.grammarIds.length >= 1 && chain.grammarIds.length <= MAX_GRAMMAR_SELECTION)
    .slice(0, EXERCISES_PER_SET);

  if (!chains.length) {
    sendJson(res, 400, { ok: false, message: "Нет цепочек для повторения." });
    return;
  }

  const exercises = [];
  for (const chain of chains) {
    const batch = generateExerciseBatch(chain.grammarIds, { count: EXERCISES_PER_SET });
    if (!batch.ok) continue;
    const fresh = batch.exercises.find((exercise) => !chain.avoidWordIds.includes(exercise.word.id));
    exercises.push({ ...(fresh || batch.exercises[0]), reviewOfMistake: true });
  }

  sendJson(res, 200, buildExerciseSetResponse(
    exercises.length ? { ok: true, exercises } : { ok: false, message: "Не удалось подобрать упражнения для повторения." },
    { mode: "review", selectedGrammarIds: chains[0].grammarIds }
  ));
});
