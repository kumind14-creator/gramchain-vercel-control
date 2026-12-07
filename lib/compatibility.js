const {
  grammarList,
  findValidGrammarOrder,
  generateExercise,
  buildNotConnectableExplanation
} = require("./grammarEngine");
const { MAX_GRAMMAR_SELECTION, getNotConnectableExplanationEn } = require("./exercises");

// For every set of 2-4 grammars: can it be practised in the app, and if not, why.
//   ok           - the app has exercises for this set;
//   grammar      - the forms cannot be joined into one predicate (a grammatical restriction);
//   no_exercises - the forms can be joined, but the app has no exercises for this chain.
// The selection screen uses it to colour the remaining grammars green or grey.

function setKey(ids) {
  return [...ids].sort().join("+");
}

function hasGrammaticalOrder(ids) {
  return ["verb", "adjective"].some((pos) => findValidGrammarOrder(ids, pos).ok);
}

function labelOf(id) {
  return grammarList.find((grammar) => grammar.id === id)?.label || id;
}

function describeSet(ids) {
  if (generateExercise(ids).ok) {
    return { status: "ok" };
  }

  const labels = ids.map(labelOf).join(", ");
  if (hasGrammaticalOrder(ids)) {
    return {
      status: "no_exercises",
      messageRu: `Грамматически ${labels} можно соединить, но в приложении пока нет упражнений на такую цепочку.`,
      messageEn: `${labels} can be combined grammatically, but the app has no exercises for this chain yet.`
    };
  }

  return {
    status: "grammar",
    messageRu: explainGrammarRu(ids),
    messageEn: ids.includes("go_sipda") && ids.includes("neuryeogo_hada")
      ? getNotConnectableExplanationEn(ids)
      : `${labels} cannot be combined into one natural predicate.`
  };
}

// The engine's explanation is written for longer chains ("almost the whole chain works...").
// For a pair, keep only the reason itself.
function explainGrammarRu(ids) {
  const has = (a, b) => ids.length === 2 && ids.includes(a) && ids.includes(b);
  if (has("go_sipda", "neuryeogo_hada")) {
    return "-고 싶다 и -(으)려고 하다 обе выражают желание или намерение, поэтому в одном сказуемом их обычно не соединяют.";
  }
  if (has("past_tense", "aseo_eoseo")) {
    return "-아서/어서 не присоединяется к -았/었-: время выражается в конце всего предложения (어제 바빠서 못 갔어요).";
  }
  if (has("geot_gatda_adj", "geot_gatda_verb_present")) {
    return "-(으)ㄴ 것 같다 и -는 것 같다 — это варианты одной грамматики (для прилагательных и для глаголов). В цепочке нужен только один из них.";
  }
  const enders = ["aseo_eoseo", "jiman", "myeon_eumyeon", "eul_ttae"];
  if (ids.length === 2 && ids.every((id) => enders.includes(id))) {
    return `${ids.map(labelOf).join(" и ")} обе завершают первую часть предложения, поэтому в одной цепочке нужна только одна из них.`;
  }
  const message = buildNotConnectableExplanation(ids);
  const marker = "Дальше цепочка останавливается, потому что ";
  if (ids.length === 2 && message.startsWith("Почти вся цепочка") && message.includes(marker)) {
    return `${ids.map(labelOf).join(" и ")} не соединяются: ${message.slice(message.indexOf(marker) + marker.length)}`;
  }
  return message;
}

function subsets(items, size, start = 0, prefix = [], out = []) {
  if (prefix.length === size) {
    out.push([...prefix]);
    return out;
  }
  for (let index = start; index < items.length; index += 1) {
    prefix.push(items[index]);
    subsets(items, size, index + 1, prefix, out);
    prefix.pop();
  }
  return out;
}

let cached = null;

function buildCompatibilityMap() {
  if (cached) return cached;
  const ids = grammarList.map((grammar) => grammar.id);
  const sets = {};
  for (let size = 2; size <= MAX_GRAMMAR_SELECTION; size += 1) {
    for (const set of subsets(ids, size)) {
      sets[setKey(set)] = describeSet(set);
    }
  }
  cached = { sets };
  return cached;
}

module.exports = { buildCompatibilityMap, setKey };
