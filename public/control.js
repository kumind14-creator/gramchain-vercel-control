// GramChain, control-group version (thesis): the same app, the same words and grammars,
// but every exercise has ONE grammar. Loaded after gramchain-v2.js and changes only what
// talks about combining: texts, the hint, the "why" note, the worked example, the stage 2
// intro example, the review of mistakes, and the selection screen
// (custom practice: ONE grammar, 5 words) and free practice (the app picks one grammar,
// no difficulty level; api/exercise/free.js).

// ---------- texts ----------

Object.assign(uiText.ru, {
  siteTitle: "Тренировка корейских грамматик",
  freePracticeIntro: "Приложение само выберет грамматику, и вы потренируете её с пятью словами.",
  chooseDifficulty: "Приложение само выберет грамматику.",
  notConnectable: "Эти грамматики нельзя выбрать вместе.",
  tryConnect: "Поставьте слово в форму с указанной грамматикой. Впишите только получившуюся форму слова, а не полное предложение.",
  tryConnectShort: "Поставьте слово в форму с указанной грамматикой и впишите только получившуюся форму.",
  taskDetails: "В каждом задании одно слово и одна грамматика.|Пишите только форму этого слова, а не всё предложение.|Ситуация на русском показывает смысл: выделенная часть соответствует нужной форме.|Если не помните, как образуется форма, нажмите «Подсказка» под полем ответа.",
  hintOrder: "Подсказка",
  finishChain: "Завершить набор",
  chainCompleted: "Набор завершён",
  exerciseGrammar: "Грамматика",
  summaryGoodJob: "Хорошая работа. Можно перейти к следующему набору или повторить этот же ещё раз.",
  repeatChain: "Повторить этот набор",
  chooseAnotherChain: "Выбрать другую грамматику",
  chooseOtherGrammars: "Выбрать другую грамматику",
  incorrectRetry: "Форма образована с ошибкой.",
  selfPracticeIntro: "Выберите грамматику, которую хотите потренировать.",
  chooseGrammarsV2: "Выберите одну грамматику. Вы потренируете её с пятью словами.",
  reasonGrammar: "Нельзя выбрать вместе",
  selectionReady: "Выбрано:",
  tutorialIntro: "Короткий пример перед первой тренировкой.",
  tutorialStep1: "Вы видите слово и грамматику, с которой нужно его употребить.",
  tutorialSituation: "Я часто встречаюсь с другом, но времени всегда мало.",
  tutorialSituationTarget: "встречаюсь с другом, но",
  tutorialStep3: "Присоедините грамматику к основе слова:",
  tutorialStep4: "Впишите только получившуюся форму, без остальных слов предложения:",
  tutorialStep4Note: "Если форма заканчивает предложение, приложение попросит окончание 아요/어요, например 만나고 싶어요.",
  tutorialStep5: "Не помните, как образуется форма? Нажмите «💡 Подсказка» под полем ответа. После проверки можно попробовать ещё раз.",
  reviewBannerText: "В прошлый раз были ошибки в грамматиках: {chains}. Те же грамматики — с другими словами.",
  reviewDoneText: "Вы ещё раз потренировали грамматики, в которых раньше были ошибки.",
  stage2IntroText: "Теперь те же слова даны в корейских предложениях с пропуском. Впишите в пропуск нужную форму слова.",
  hintGrammar: "Грамматика",
  hintRule: "Как образуется"
});

Object.assign(uiText.en, {
  siteTitle: "Korean grammar practice",
  freePracticeIntro: "The app picks a grammar pattern, and you practise it with five words.",
  chooseDifficulty: "The app picks a grammar pattern.",
  notConnectable: "These grammar patterns cannot be chosen together.",
  tryConnect: "Put the word into the form with the given grammar pattern. Type only the resulting word form, not a full sentence.",
  tryConnectShort: "Put the word into the form with the given grammar pattern and type only the resulting form.",
  taskDetails: "Each exercise has one word and one grammar pattern.|Type only the form of this word, not the whole sentence.|The situation shows the meaning: the highlighted part matches the form you need.|If you do not remember how the form is made, press “Hint” under the answer box.",
  hintOrder: "Hint",
  finishChain: "Finish the set",
  chainCompleted: "Set completed",
  summaryGoodJob: "Good job. You can move on to the next set or repeat this one.",
  repeatChain: "Repeat this set",
  chooseAnotherChain: "Choose another pattern",
  chooseOtherGrammars: "Choose another pattern",
  incorrectRetry: "The form has a mistake.",
  selfPracticeIntro: "Choose the grammar pattern you want to practise.",
  chooseGrammarsV2: "Choose one grammar pattern. You will practise it with five words.",
  reasonGrammar: "Cannot be chosen together",
  selectionReady: "Selected:",
  tutorialStep1: "You see a word and the grammar pattern to use it with.",
  tutorialSituation: "I often meet my friend, but there is never enough time.",
  tutorialSituationTarget: "meet my friend, but",
  tutorialStep3: "Attach the pattern to the stem of the word:",
  tutorialStep4: "Type only the resulting form, without the rest of the sentence:",
  tutorialStep4Note: "If the form ends the sentence, the app asks for the 아요/어요 ending, e.g. 만나고 싶어요.",
  tutorialStep5: "Do not remember how the form is made? Press “💡 Hint” under the answer box. After checking, you can try again.",
  reviewBannerText: "Last time you made mistakes with these patterns: {chains}. Same patterns, different words.",
  reviewDoneText: "You practised again the patterns in which you made mistakes earlier.",
  stage2IntroText: "Now the same words are given in Korean sentences with a gap. Type the right form of the word into the gap.",
  hintGrammar: "Grammar",
  hintRule: "Formation"
});

document.title = t("siteTitle");
const appTitleElement = document.getElementById("appTitle");
if (appTitleElement) appTitleElement.textContent = t("siteTitle");

// ---------- selection: one grammar ----------

// Custom practice takes exactly one grammar, so there is no green/grey compatibility:
// tapping a grammar selects it, tapping another one replaces it.
getGrammarStatus = function getGrammarStatusControl(grammarId) {
  return { status: state.selectedGrammarIds.includes(grammarId) ? "selected" : "neutral" };
};

getSelectionStatus = function getSelectionStatusControl() {
  return state.selectedGrammarIds.length === 1 ? { status: "ok" } : null;
};

toggleGrammarV2 = function toggleGrammarControl(grammarId) {
  if (state.selectedGrammarIds.includes(grammarId)) {
    state.selectedGrammarIds = [];
    void logResearchEvent("grammar_deselected", { grammarId, selectedGrammarIds: [] });
  } else {
    state.selectedGrammarIds = [grammarId];
    void logResearchEvent("grammar_selected", { grammarId, selectedGrammarIds: [grammarId] });
  }
  practiceTracker?.persist();
  const scrollY = window.scrollY;
  renderSelfSelection();
  window.scrollTo(0, scrollY);
};

const renderSelfSelectionBeforeControl = renderSelfSelection;
renderSelfSelection = function renderSelfSelectionControl() {
  renderSelfSelectionBeforeControl();
  appRoot.querySelectorAll(".legend-chip.is-available, .legend-chip.is-unavailable").forEach((chip) => chip.remove());
  const status = appRoot.querySelector(".selection-status.is-ok");
  if (status) {
    status.innerHTML = `✓ ${escapeHtml(t("selectionReady"))} <span lang="ko">${escapeHtml(getGrammarLabel(state.selectedGrammarIds[0]))}</span>`;
  }
};

// The reason a grammar cannot be chosen would explain how grammars combine, so it is not shown.
getUnavailableMessage = function getUnavailableMessageControl(info) {
  if (info.status === "max") return t("reasonMax", { max: state.maxGrammarSelection });
  if (info.status === "no_exercises") return state.currentLanguage === "en" ? info.messageEn : info.messageRu;
  return t("notConnectable");
};

// ---------- exercise: hint, why, instruction ----------

// The rule plus the book's note on combining with other grammars (as in the experimental hint).
function getGrammarRuleText(grammarId) {
  const info = GRAMMAR_INFO[grammarId]?.[state.currentLanguage === "en" ? "en" : "ru"];
  if (!info?.rule) return "";
  return info.note ? `${info.rule} ${info.note}` : info.rule;
}

// The hint names the grammar and how its form is made (in stage 2 the grammar card is hidden).
getHintHtml = function getHintHtmlControl(exercise) {
  const grammarId = exercise?.resolvedOrder?.[0];
  if (!grammarId) return "";
  const rule = getGrammarRuleText(grammarId);
  return `
    <div class="hint-card">
      <div><strong>${t("hintGrammar")}:</strong> <span lang="ko">${escapeHtml(getGrammarLabel(grammarId))}</span></div>
      ${rule ? `<div><strong>${t("hintRule")}:</strong> ${escapeHtml(rule)}</div>` : ""}
    </div>
  `;
};

// No "Why?" button: with one grammar it would repeat the rule already in the hint.
getExplanationText = function getExplanationTextControl() {
  return "";
};

const getPoliteInstructionBeforeControl = getPoliteInstruction;
getPoliteInstruction = function getPoliteInstructionControl(exercise) {
  return getPoliteInstructionBeforeControl(exercise)
    .replace("с грамматиками", "с этой грамматикой")
    .replace("with the grammar patterns", "with this grammar pattern");
};

const getExerciseLogPayloadBeforeControl = getExerciseLogPayload;
getExerciseLogPayload = function getExerciseLogPayloadControl(exercise) {
  return {
    ...getExerciseLogPayloadBeforeControl(exercise),
    condition: "control"
  };
};

// ---------- review of mistakes: one entry per grammar ----------

getPendingReview = function getPendingReviewControl() {
  const sessionStart = state.practiceSession?.startedAt;
  if (!sessionStart) return [];
  const byGrammar = new Map();
  for (const record of state.mistakeHistory) {
    if (record.reviewedAt || !record.loggedAt || record.loggedAt >= sessionStart) continue;
    for (const grammarId of grammarIdsOfMistake(record)) {
      const entry = byGrammar.get(grammarId) || { grammarIds: [grammarId], avoidWordIds: [], records: [] };
      if (record.wordId && !entry.avoidWordIds.includes(record.wordId)) entry.avoidWordIds.push(record.wordId);
      if (!entry.records.includes(record)) entry.records.push(record);
      byGrammar.set(grammarId, entry);
    }
  }
  return [...byGrammar.values()].slice(0, state.exercisesPerSet || 5);
};

// ---------- free practice: the app picks one grammar ----------

renderFreeSelection = function renderFreeSelectionControl() {
  setView("free_selection");
  appRoot.innerHTML = `
    <section class="screen">
      <div class="screen-header">
        ${getParticipantBadgeHtml()}
        ${renderLanguageToggle()}
        <h2>${t("freePractice")}</h2>
        <p>${t("freePracticeIntro")}</p>
      </div>
      <div class="button-row">
        <button class="ghost-btn" data-action="back-home">${t("backHome")}</button>
        <button class="primary-btn" data-difficulty="easy">${t("startShort")}</button>
      </div>
    </section>
  `;
  // The server ignores the difficulty in the control version; "easy" only fills the log field.
  appRoot.querySelector("[data-difficulty]").addEventListener("click", () => startFreeExercise("easy"));
};

// ---------- worked example and stage 2 intro ----------

renderTutorial = function renderTutorialControl() {
  setView("tutorial");
  void logResearchEvent("tutorial_opened", { condition: "control" });
  appRoot.innerHTML = `
    <section class="screen">
      <div class="screen-header">
        ${getParticipantBadgeHtml()}
        ${renderLanguageToggle()}
        <h2>${t("tutorialTitle")}</h2>
        <p>${t("tutorialIntro")}</p>
      </div>

      <ol class="tutorial-steps">
        <li>
          <p>${t("tutorialStep1")}</p>
          <div class="exercise-focus">
            <section class="exercise-focus-card exercise-word-card">
              <h3 class="exercise-focus-label">${t("word")}</h3>
              <div class="exercise-word-text" lang="ko">만나다</div>
              <div class="exercise-word-meaning">(${t("tutorialMeaning")})</div>
            </section>
            <section class="exercise-focus-card exercise-grammar-card">
              <h3 class="exercise-focus-label">${t("exerciseGrammar")}</h3>
              <ul class="exercise-grammar-list" lang="ko"><li class="exercise-grammar-item">-지만</li></ul>
            </section>
          </div>
        </li>
        <li>
          <p>${t("tutorialStep2")}</p>
          <div class="hint-card exercise-situation"><strong>${t("situation")}</strong><div>${renderHighlightedTranslation(t("tutorialSituation"), t("tutorialSituationTarget"), ["jiman"])}</div></div>
        </li>
        <li>
          <p>${t("tutorialStep3")}</p>
          <ol class="tutorial-chain">
            <li class="tutorial-chain-step"><span class="tutorial-chain-form" lang="ko">만나다</span></li>
            <li class="tutorial-chain-arrow" aria-hidden="true">→</li>
            <li class="tutorial-chain-step"><span class="tutorial-chain-grammar" lang="ko">+ -지만</span><span class="tutorial-chain-form is-final" lang="ko">만나지만</span></li>
          </ol>
        </li>
        <li>
          <p>${t("tutorialStep4")}</p>
          <div class="tutorial-answer" lang="ko">만나지만 <span class="status-ok">✓</span></div>
          <p class="helper">${t("tutorialStep4Note")}</p>
        </li>
        <li><p>${t("tutorialStep5")}</p></li>
      </ol>

      <div class="button-row">
        <button class="primary-btn" data-v2-action="tutorial-done">${t("tutorialDone")}</button>
      </div>
    </section>
  `;
};

const renderStage2IntroBeforeControl = renderStage2Intro;
renderStage2Intro = function renderStage2IntroControl() {
  renderStage2IntroBeforeControl();
  const sample = appRoot.querySelector(".gap-sentence");
  if (sample) sample.innerHTML = `친구를 자주 <span class="gap-blank">&nbsp;</span> 시간이 늘 부족해요.`;
};
