const { route, sendJson } = require("../lib/http");
const { generateStudentOptions } = require("../lib/grammarEngine");
const { CONTROL_GRAMMAR_SELECTION, EXERCISES_PER_SET } = require("../lib/exercises");

let cachedOptions = null;

module.exports = route("GET", async (req, res) => {
  if (!cachedOptions) {
    cachedOptions = generateStudentOptions();
  }
  res.setHeader("Cache-Control", "public, max-age=300");
  sendJson(res, 200, {
    ok: true,
    options: cachedOptions,
    constraints: {
      // Control group: one grammar per practice set.
      minGrammarSelection: CONTROL_GRAMMAR_SELECTION,
      maxGrammarSelection: CONTROL_GRAMMAR_SELECTION,
      exercisesPerSet: EXERCISES_PER_SET
    }
  });
});