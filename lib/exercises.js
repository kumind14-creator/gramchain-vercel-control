const { randomUUID } = require("crypto");
const { getBankExampleForExercise } = require("./exampleBank");

const MIN_GRAMMAR_SELECTION = 2;
const MAX_GRAMMAR_SELECTION = 4;
const EXERCISES_PER_SET = 5;
// Control group: custom and free practice use one grammar (the limits above still describe
// chains; the compatibility map uses them internally).
const CONTROL_GRAMMAR_SELECTION = 1;

// Examples come only from the prepared bank. A combination missing from the
// bank returns null and the client shows the exercise without an example.
function getBestExampleResponse(exercise) {
  return getBankExampleForExercise(exercise);
}

function getNotConnectableExplanationEn(grammarIds) {
  const selected = Array.isArray(grammarIds) ? grammarIds : [];

  if (selected.includes("go_sipda") && selected.includes("neuryeogo_hada")) {
    const includesPast = selected.includes("past_tense");
    return includesPast
      ? "Both -고 싶다 and -(으)려고 하다 express desire or intention, so they are not normally combined in one predicate. Use either -고 싶다 -> -았/었- or -(으)려고 하다 -> -았/었-."
      : "Both -고 싶다 and -(으)려고 하다 express desire or intention, so they are not normally combined in one predicate. Choose one of them for this chain.";
  }

  return "These grammar patterns cannot all be combined into one natural predicate. Try removing one pattern or choosing a shorter compatible chain.";
}

function addExampleVariation(exercises) {
  const groupId = randomUUID();
  const angles = ["time", "place", "person", "object", "occasion"];
  for (let i = angles.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [angles[i], angles[j]] = [angles[j], angles[i]];
  }
  return exercises.map((exercise, index) => ({
    ...exercise,
    exampleVariation: { groupId, id: `${groupId}:${index}`, angle: angles[index % angles.length] }
  }));
}

function buildExerciseSetResponse(result, meta = {}) {
  if (!result?.ok) {
    return {
      ok: false,
      errorType: result?.errorType || "not_connectable",
      message: result?.message || "Эти грамматики не соединяются.",
      messageEn: getNotConnectableExplanationEn(meta.selectedGrammarIds),
      mode: meta.mode || null
    };
  }

  const exercises = addExampleVariation(Array.isArray(result.exercises) ? result.exercises : [result]);

  return {
    ok: true,
    mode: meta.mode || null,
    difficulty: meta.difficulty || null,
    exercises,
    totalExercises: exercises.length,
    selectedGrammarIds: result.selectedGrammarIds || exercises[0]?.selectedGrammarIds || [],
    resolvedOrder: result.resolvedOrder || exercises[0]?.resolvedOrder || []
  };
}

module.exports = {
  MIN_GRAMMAR_SELECTION,
  MAX_GRAMMAR_SELECTION,
  CONTROL_GRAMMAR_SELECTION,
  EXERCISES_PER_SET,
  getBestExampleResponse,
  getNotConnectableExplanationEn,
  addExampleVariation,
  buildExerciseSetResponse
};
