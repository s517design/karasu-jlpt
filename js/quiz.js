/*
 * クイズページの動き。
 * 1. URLの ?level=n5 を読み取る（?placement=1 なら診断モード）
 * 2. data/questions_n5.json を読み込む
 * 3. 1問ずつ表示 → 選んだら正解/不正解と解説を表示 → 次の問題へ
 * 4. 最後にスコアと「本を見る」ボタンを表示（自己ベストも保存）
 *    間違えた問題があれば「repasar mis errores」で再挑戦できる
 */

const LEVEL_LABELS = {
  n5: "N5",
  n4: "N4",
  n3: "N3",
  n2: "N2",
  n5en: "N5",
  n4en: "N4",
  n3en: "N3",
  n2en: "N2",
  n5pt: "N5",
  n4pt: "N4",
  n3pt: "N3",
  n2pt: "N2",
  n5fr: "N5",
  n4fr: "N4",
  n3fr: "N3",
  n2fr: "N2",
  n5de: "N5",
  n4de: "N4",
  n3de: "N3",
  n2de: "N2",
};
// "n5en"/"n4en"/"n3en" are the English-language bonus sets, "n5pt"/"n4pt"/"n2pt"
// are the Portuguese ones, "n5fr"/"n4fr"/"n3fr"/"n2fr" are the French ones and
// "n5de"/"n4de"/"n3de"/"n2de" are the German ones (data/bonus_{level}.json,
// answer_sentence_{lang}/explanation_{lang} fields) - every other level/type
// is Spanish-only. Mapping each bonus level to its language here, rather
// than adding a per-question language field, keeps adding a future language
// to a single line: a new LEVEL_LABELS entry plus a new LANG_BY_LEVEL entry
// plus a new UI_STRINGS entry below.
const LANG_BY_LEVEL = {
  n5en: "en",
  n4en: "en",
  n3en: "en",
  n2en: "en",
  n5pt: "pt",
  n4pt: "pt",
  n3pt: "pt",
  n2pt: "pt",
  n5fr: "fr",
  n4fr: "fr",
  n3fr: "fr",
  n2fr: "fr",
  n5de: "de",
  n4de: "de",
  n3de: "de",
  n2de: "de",
};

// All the UI text that varies by language, keyed the same way as
// LANG_BY_LEVEL's values ("es" is the default and reached by falling back
// to this object's "es" entry whenever a level isn't in LANG_BY_LEVEL).
// en/pt/fr each have their own questions_{level}.json/vocab_{level}.json
// (so their UI_STRINGS include the type === "vocab"/"grammar" keys too) -
// a future bonus-only language would only need the keys the "es" block
// above those don't share with this comment's siblings.
const UI_STRINGS = {
  es: {
    progress: (n, total) => `Pregunta ${n} / ${total}`,
    nextBtn: (isLast) => (isLast ? "Ver resultado" : "Siguiente pregunta →"),
    reviewCompleteTitle: "¡Repaso terminado!",
    reviewCompleteMessage: (total) =>
      `Repasaste ${total} pregunta${total === 1 ? "" : "s"} que habías fallado antes. ¡Sigue así!`,
    srsNote:
      "Estas preguntas te volverán a aparecer en los próximos días —con más frecuencia las que fallaste— hasta que las domines.",
    bonusCompleteTitleHTML: '¡Completaste el simulacro extra de <span data-level-label></span>!',
    ranks: [
      { min: 0.8, label: "🐦‍⬛ Cuervo veterano", message: "Vuelas alto: dominas la mayoría de este tramo del camino. Sigue así y el siguiente nivel será aún más tuyo." },
      { min: 0.5, label: "Cuervo en vuelo", message: "Buen ritmo de vuelo. Con un poco más de práctica, este nivel dejará de ponerte a prueba." },
      { min: 0, label: "Cuervo en el nido", message: "Todavía hay terreno nuevo por delante. Como todo buen vuelo, se empieza paso a paso — vamos a reforzar las bases juntos." },
    ],
    reviewBoxMessage: (count) =>
      `Fallaste ${count} pregunta${count === 1 ? "" : "s"}. Repasarlas ayuda a que se te queden mejor.`,
    reviewBtn: (count) => `Repasar mis ${count} error${count === 1 ? "" : "es"}`,
    bonusShareText: (score, total, label) => `Hice ${score}/${total} en el simulacro extra de JLPT ${label} de Karasu.`,
    copiedText: "¡Copiado! Pégalo donde quieras compartirlo",
    shareBtnDefault: "Compartir mi resultado",
    copyFailedText: "No se pudo copiar, cópialo manualmente",
    tryAnotherLevel: "← Probar otro nivel",
    bonusDocTitle: (label) => `Simulacro extra ${label} — Karasu`,
    // 以下は type==="vocab"/"grammar"（本のあるレベルの無料クイズ）専用の文言。
    // 今日これを使うのはes（スペイン語）だが、pt（ポルトガル語）が同じ構造の
    // クイズを追加したので、同じキー名で両言語に用意している。
    resultTitleHTML: {
      vocab: '¡Terminaste el vocabulario de <span data-level-label></span>!',
      grammar: '¡Terminaste el nivel <span data-level-label></span>!',
    },
    buyCtaTextHTML: {
      vocab: 'Esto fue solo una muestra. El libro cubre el nivel <strong data-level-label></strong> completo: vocabulario, kanji y gramática explicados a fondo, con 3 simulacros de examen incluidos.',
      grammar: 'Esto fue solo una muestra. El libro cubre el nivel <strong data-level-label></strong> completo: cada punto de gramática explicado a fondo, en formal e informal, con 3 simulacros de examen incluidos.',
    },
    practiceShareText: (score, total, label, type) => {
      const topic = type === "vocab" ? "vocabulario" : "gramática";
      return `Hice ${score}/${total} en la práctica de ${topic} JLPT ${label} de Karasu. ¡Pruébalo tú también!`;
    },
    nextLevelBtn: (label) => `Probar el nivel ${label} →`,
    docTitle: {
      vocab: (label) => `Vocabulario y Kanji ${label} — Karasu`,
      grammar: (label) => `Práctica JLPT ${label} — Karasu`,
    },
    courseTopic: { vocab: "Vocabulario y Kanji", grammar: "Práctica de gramática" },
    courseDescription: (topic, label) =>
      `Cuestionario gratuito de ${topic.toLowerCase()} para el nivel ${label} del JLPT, con explicaciones bilingües en japonés y español.`,
    placementDocTitle: "Diagnóstico de nivel — Karasu",
    placementResultTitle: "Resultado de tu diagnóstico",
    placementAllPerfectMessage:
      "¡Respondiste todo correctamente! Prueba el nivel N2 para ponerte a prueba de verdad.",
    placementRecommendMessage: (label) => `Te recomendamos empezar por el nivel ${label}.`,
    placementStartBtn: (label) => `Empezar en el nivel ${label} →`,
  },
  en: {
    progress: (n, total) => `Question ${n} / ${total}`,
    nextBtn: (isLast) => (isLast ? "See result" : "Next question →"),
    reviewCompleteTitle: "Review complete!",
    reviewCompleteMessage: (total) =>
      `You reviewed ${total} question${total === 1 ? "" : "s"} you missed before. Keep it up!`,
    srsNote:
      "These questions will keep resurfacing over the next few days — more often the ones you missed — until you've mastered them.",
    bonusCompleteTitleHTML: 'You completed the <span data-level-label></span> bonus mock exam!',
    ranks: [
      { min: 0.8, label: "🐦‍⬛ Veteran crow", message: "You're flying high: you've mastered most of this stretch of the path. Keep it up." },
      { min: 0.5, label: "Crow in flight", message: "Good pace. With a bit more practice, this level won't test you anymore." },
      { min: 0, label: "Crow in the nest", message: "There's still new ground ahead. Every good flight starts step by step - let's strengthen the basics together." },
    ],
    reviewBoxMessage: (count) =>
      `You missed ${count} question${count === 1 ? "" : "s"}. Reviewing them helps them stick.`,
    reviewBtn: (count) => `Review my ${count} mistake${count === 1 ? "" : "s"}`,
    bonusShareText: (score, total, label) => `I scored ${score}/${total} on the JLPT ${label} bonus mock exam from Karasu.`,
    copiedText: "Copied! Paste it anywhere you want to share it",
    shareBtnDefault: "Share my result",
    copyFailedText: "Couldn't copy it, copy it manually",
    tryAnotherLevel: "← Try another level",
    bonusDocTitle: (label) => `${label} Bonus Mock Exam — Karasu`,
    resultTitleHTML: {
      vocab: 'You finished the <span data-level-label></span> vocabulary!',
      grammar: 'You finished <span data-level-label></span>!',
    },
    buyCtaTextHTML: {
      vocab: 'This was just a sample. The book covers the full <strong data-level-label></strong> level: vocabulary, kanji, and grammar explained in depth, with 3 full mock exams included.',
      grammar: 'This was just a sample. The book covers the full <strong data-level-label></strong> level: every grammar point explained in depth, in both formal and casual speech, with 3 full mock exams included.',
    },
    practiceShareText: (score, total, label, type) => {
      const topic = type === "vocab" ? "vocabulary" : "grammar";
      return `I scored ${score}/${total} on the JLPT ${label} ${topic} practice from Karasu. Try it yourself!`;
    },
    nextLevelBtn: (label) => `Try level ${label} →`,
    docTitle: {
      vocab: (label) => `${label} Vocabulary and Kanji — Karasu`,
      grammar: (label) => `JLPT ${label} Practice — Karasu`,
    },
    courseTopic: { vocab: "Vocabulary and Kanji", grammar: "Grammar practice" },
    courseDescription: (topic, label) =>
      `Free ${topic.toLowerCase()} quiz for JLPT level ${label}, with bilingual Japanese-English explanations.`,
    placementDocTitle: "Level diagnostic — Karasu",
    placementResultTitle: "Your diagnostic result",
    placementAllPerfectMessage:
      "You answered everything correctly! Try level N2 to really put yourself to the test.",
    placementRecommendMessage: (label) => `We recommend starting at level ${label}.`,
    placementStartBtn: (label) => `Start at level ${label} →`,
  },
  pt: {
    progress: (n, total) => `Pergunta ${n} / ${total}`,
    nextBtn: (isLast) => (isLast ? "Ver resultado" : "Próxima pergunta →"),
    reviewCompleteTitle: "Revisão concluída!",
    reviewCompleteMessage: (total) =>
      `Você revisou ${total} pergunta${total === 1 ? "" : "s"} que tinha errado antes. Continue assim!`,
    srsNote:
      "Essas perguntas vão voltar a aparecer nos próximos dias — com mais frequência as que você errou — até que você as domine.",
    bonusCompleteTitleHTML: 'Você completou o simulado extra de <span data-level-label></span>!',
    ranks: [
      { min: 0.8, label: "🐦‍⬛ Corvo veterano", message: "Você está voando alto: domina a maior parte deste trecho do caminho. Continue assim e o próximo nível será ainda mais seu." },
      { min: 0.5, label: "Corvo em voo", message: "Bom ritmo de voo. Com um pouco mais de prática, este nível vai deixar de te testar." },
      { min: 0, label: "Corvo no ninho", message: "Ainda há terreno novo pela frente. Como todo bom voo, começa passo a passo — vamos reforçar as bases juntos." },
    ],
    reviewBoxMessage: (count) =>
      `Você errou ${count} pergunta${count === 1 ? "" : "s"}. Revisá-las ajuda a fixar melhor.`,
    reviewBtn: (count) => `Revisar meus ${count} erro${count === 1 ? "" : "s"}`,
    bonusShareText: (score, total, label) => `Fiz ${score}/${total} no simulado extra de JLPT ${label} da Karasu.`,
    copiedText: "Copiado! Cole onde quiser compartilhar",
    shareBtnDefault: "Compartilhar meu resultado",
    copyFailedText: "Não foi possível copiar, copie manualmente",
    tryAnotherLevel: "← Experimentar outro nível",
    bonusDocTitle: (label) => `Simulado extra ${label} — Karasu`,
    resultTitleHTML: {
      vocab: 'Você terminou o vocabulário de <span data-level-label></span>!',
      grammar: 'Você terminou o nível <span data-level-label></span>!',
    },
    buyCtaTextHTML: {
      vocab: 'Isto foi apenas uma amostra. O livro cobre o nível <strong data-level-label></strong> completo: vocabulário, kanji e gramática explicados em detalhes, com 3 simulados completos incluídos.',
      grammar: 'Isto foi apenas uma amostra. O livro cobre o nível <strong data-level-label></strong> completo: cada ponto de gramática explicado em detalhes, em linguagem formal e informal, com 3 simulados completos incluídos.',
    },
    practiceShareText: (score, total, label, type) => {
      const topic = type === "vocab" ? "vocabulário" : "gramática";
      return `Fiz ${score}/${total} na prática de ${topic} JLPT ${label} da Karasu. Experimente você também!`;
    },
    nextLevelBtn: (label) => `Testar o nível ${label} →`,
    docTitle: {
      vocab: (label) => `Vocabulário e Kanji ${label} — Karasu`,
      grammar: (label) => `Prática JLPT ${label} — Karasu`,
    },
    courseTopic: { vocab: "Vocabulário e Kanji", grammar: "Prática de gramática" },
    courseDescription: (topic, label) =>
      `Questionário gratuito de ${topic.toLowerCase()} para o nível ${label} do JLPT, com explicações bilíngues em japonês e português.`,
    placementDocTitle: "Diagnóstico de nível — Karasu",
    placementResultTitle: "Resultado do seu diagnóstico",
    placementAllPerfectMessage:
      "Você respondeu tudo corretamente! Experimente o nível N2 para se testar de verdade.",
    placementRecommendMessage: (label) => `Recomendamos que você comece pelo nível ${label}.`,
    placementStartBtn: (label) => `Começar no nível ${label} →`,
  },
  fr: {
    progress: (n, total) => `Question ${n} / ${total}`,
    nextBtn: (isLast) => (isLast ? "Voir le résultat" : "Question suivante →"),
    reviewCompleteTitle: "Révision terminée !",
    reviewCompleteMessage: (total) =>
      `Tu as révisé ${total} question${total === 1 ? "" : "s"} où tu avais fait une erreur. Continue comme ça !`,
    srsNote:
      "Ces questions reviendront dans les prochains jours — plus souvent celles que tu as ratées — jusqu'à ce que tu les maîtrises.",
    bonusCompleteTitleHTML: "Tu as terminé l'examen blanc bonus de <span data-level-label></span> !",
    ranks: [
      { min: 0.8, label: "🐦‍⬛ Corbeau vétéran", message: "Tu voles haut : tu maîtrises la plus grande partie de ce tronçon du chemin. Continue comme ça, et le niveau suivant sera encore plus à toi." },
      { min: 0.5, label: "Corbeau en vol", message: "Bon rythme de vol. Avec un peu plus de pratique, ce niveau ne te testera plus." },
      { min: 0, label: "Corbeau au nid", message: "Il reste encore du terrain à parcourir. Comme tout bon vol, on commence pas à pas — renforçons les bases ensemble." },
    ],
    reviewBoxMessage: (count) =>
      `Tu as raté ${count} question${count === 1 ? "" : "s"}. Les réviser t'aide à mieux les retenir.`,
    reviewBtn: (count) => (count === 1 ? "Réviser mon erreur" : `Réviser mes ${count} erreurs`),
    bonusShareText: (score, total, label) => `J'ai obtenu ${score}/${total} à l'examen blanc bonus JLPT ${label} de Karasu.`,
    copiedText: "Copié ! Colle-le où tu veux le partager",
    shareBtnDefault: "Partager mon résultat",
    copyFailedText: "Impossible de copier, copie-le manuellement",
    tryAnotherLevel: "← Essayer un autre niveau",
    bonusDocTitle: (label) => `Examen blanc bonus ${label} — Karasu`,
    resultTitleHTML: {
      vocab: 'Tu as terminé le vocabulaire de <span data-level-label></span> !',
      grammar: 'Tu as terminé le niveau <span data-level-label></span> !',
    },
    buyCtaTextHTML: {
      vocab: "Ceci n'était qu'un échantillon. Le livre couvre tout le niveau <strong data-level-label></strong> : vocabulaire, kanji et grammaire expliqués en détail, avec 3 examens blancs complets inclus.",
      grammar: "Ceci n'était qu'un échantillon. Le livre couvre tout le niveau <strong data-level-label></strong> : chaque point de grammaire expliqué en détail, en registre formel et informel, avec 3 examens blancs complets inclus.",
    },
    practiceShareText: (score, total, label, type) => {
      const topic = type === "vocab" ? "vocabulaire" : "grammaire";
      return `J'ai obtenu ${score}/${total} à l'entraînement de ${topic} JLPT ${label} de Karasu. Essaie-le toi aussi !`;
    },
    nextLevelBtn: (label) => `Essayer le niveau ${label} →`,
    docTitle: {
      vocab: (label) => `Vocabulaire et Kanji ${label} — Karasu`,
      grammar: (label) => `Pratique JLPT ${label} — Karasu`,
    },
    courseTopic: { vocab: "Vocabulaire et Kanji", grammar: "Pratique de grammaire" },
    courseDescription: (topic, label) =>
      `Questionnaire gratuit de ${topic.toLowerCase()} pour le niveau ${label} du JLPT, avec des explications bilingues en japonais et en français.`,
    placementDocTitle: "Diagnostic de niveau — Karasu",
    placementResultTitle: "Résultat de ton diagnostic",
    placementAllPerfectMessage:
      "Tu as tout répondu correctement ! Essaie le niveau N2 pour vraiment te mettre à l'épreuve.",
    placementRecommendMessage: (label) => `Nous te recommandons de commencer au niveau ${label}.`,
    placementStartBtn: (label) => `Commencer au niveau ${label} →`,
  },
  de: {
    progress: (n, total) => `Frage ${n} / ${total}`,
    nextBtn: (isLast) => (isLast ? "Ergebnis ansehen" : "Nächste Frage →"),
    reviewCompleteTitle: "Wiederholung abgeschlossen!",
    reviewCompleteMessage: (total) =>
      `Du hast ${total} Frage${total === 1 ? "" : "n"} wiederholt, die du zuvor falsch hattest. Weiter so!`,
    srsNote:
      "Diese Fragen tauchen in den nächsten Tagen wieder auf – die, die du falsch hattest, öfter – bis du sie sicher beherrschst.",
    bonusCompleteTitleHTML: 'Du hast die Bonus-Probeprüfung <span data-level-label></span> abgeschlossen!',
    ranks: [
      { min: 0.8, label: "🐦‍⬛ Erfahrene Krähe", message: "Du fliegst hoch: Du beherrschst den größten Teil dieser Etappe. Weiter so, dann gehört dir auch das nächste Niveau." },
      { min: 0.5, label: "Krähe im Flug", message: "Guter Rhythmus. Mit etwas mehr Übung wird dich dieses Niveau nicht mehr auf die Probe stellen." },
      { min: 0, label: "Krähe im Nest", message: "Es liegt noch neues Terrain vor dir. Wie jeder gute Flug beginnt es Schritt für Schritt - lass uns gemeinsam die Grundlagen festigen." },
    ],
    reviewBoxMessage: (count) =>
      `Du hast ${count} Frage${count === 1 ? "" : "n"} falsch beantwortet. Sie zu wiederholen hilft, sie dir besser einzuprägen.`,
    reviewBtn: (count) => `Meine ${count} Fehler wiederholen`,
    bonusShareText: (score, total, label) => `Ich habe ${score}/${total} in der JLPT-${label}-Bonus-Probeprüfung von Karasu erreicht.`,
    copiedText: "Kopiert! Füge es ein, wo du es teilen möchtest",
    shareBtnDefault: "Mein Ergebnis teilen",
    copyFailedText: "Kopieren fehlgeschlagen, bitte manuell kopieren",
    tryAnotherLevel: "← Ein anderes Niveau ausprobieren",
    bonusDocTitle: (label) => `Bonus-Probeprüfung ${label} — Karasu`,
    resultTitleHTML: {
      vocab: 'Du hast den Wortschatz von <span data-level-label></span> abgeschlossen!',
      grammar: 'Du hast das Niveau <span data-level-label></span> abgeschlossen!',
    },
    buyCtaTextHTML: {
      vocab: 'Dies war nur ein Beispiel. Das Buch deckt das gesamte Niveau <strong data-level-label></strong> ab: Wortschatz, Kanji und Grammatik ausführlich erklärt, mit 3 vollständigen Probeprüfungen.',
      grammar: 'Dies war nur ein Beispiel. Das Buch deckt das gesamte Niveau <strong data-level-label></strong> ab: jeder Grammatikpunkt ausführlich erklärt, im formellen und informellen Register, mit 3 vollständigen Probeprüfungen.',
    },
    practiceShareText: (score, total, label, type) => {
      const topic = type === "vocab" ? "Wortschatz" : "Grammatik";
      return `Ich habe ${score}/${total} im JLPT-${label}-${topic}-Training von Karasu erreicht. Probier es auch!`;
    },
    nextLevelBtn: (label) => `Niveau ${label} ausprobieren →`,
    docTitle: {
      vocab: (label) => `Wortschatz und Kanji ${label} — Karasu`,
      grammar: (label) => `JLPT-${label}-Training — Karasu`,
    },
    courseTopic: { vocab: "Wortschatz und Kanji", grammar: "Grammatiktraining" },
    courseDescription: (topic, label) =>
      `Kostenloses ${topic.toLowerCase()}-Quiz für das JLPT-Niveau ${label}, mit zweisprachigen Erklärungen auf Japanisch und Deutsch.`,
    placementDocTitle: "Niveau-Diagnose — Karasu",
    placementResultTitle: "Dein Diagnoseergebnis",
    placementAllPerfectMessage:
      "Du hast alles richtig beantwortet! Probiere das Niveau N2, um dich wirklich auf die Probe zu stellen.",
    placementRecommendMessage: (label) => `Wir empfehlen dir, mit Niveau ${label} zu beginnen.`,
    placementStartBtn: (label) => `Mit Niveau ${label} beginnen →`,
  },
};
// レベルアップの順番（N5が一番やさしく、N2が一番むずかしい）
const NEXT_LEVEL = {
  n5: "n4",
  n4: "n3",
  n3: "n2",
  n2: null,
  n5pt: "n4pt",
  n4pt: "n3pt",
  n3pt: "n2pt",
  n2pt: null,
  n5en: "n4en",
  n4en: "n3en",
  n3en: "n2en",
  n2en: null,
  n5fr: "n4fr",
  n4fr: "n3fr",
  n3fr: "n2fr",
  n2fr: null,
  n5de: "n4de",
  n4de: "n3de",
  n3de: "n2de",
  n2de: null,
};
// 診断モード（?placement=1）は本のある言語ごとに別々の4レベルを使う。
// URLにlevelパラメータが無いので、パス（/pt/ や /en/ 配下かどうか）で言語を判定する。
const PLACEMENT_LEVELS_BY_LANG = {
  es: ["n5", "n4", "n3", "n2"],
  pt: ["n5pt", "n4pt", "n3pt", "n2pt"],
  en: ["n5en", "n4en", "n3en", "n2en"],
  fr: ["n5fr", "n4fr", "n3fr", "n2fr"],
  de: ["n5de", "n4de", "n3de", "n2de"],
};
const PLACEMENT_QUESTIONS_PER_LEVEL = 2;

function getPlacementLang() {
  if (window.location.pathname.startsWith("/pt/")) return "pt";
  if (window.location.pathname.startsWith("/en/")) return "en";
  if (window.location.pathname.startsWith("/fr/")) return "fr";
  if (window.location.pathname.startsWith("/de/")) return "de";
  return "es";
}
// 各レベルの問題プールは30問。毎回ランダムに12問だけ出題することで、
// 同じ問題を覚えてしまっても再挑戦する価値があるようにする。
const QUESTIONS_PER_QUIZ = 12;

function getLevelFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const fallback = PLACEMENT_LEVELS_BY_LANG[getPlacementLang()][0];
  const level = (params.get("level") || fallback).toLowerCase();
  return LEVEL_LABELS[level] ? level : fallback;
}

// ?type=vocab なら語彙・漢字クイズ、?type=bonus なら本の読者限定ボーナス
// 問題（data/bonus_n5.jsonはコード入力後だけWorkerが配信する）、
// それ以外（省略時含む）は文法クイズ。
function getTypeFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const type = params.get("type");
  if (type === "vocab") return "vocab";
  if (type === "bonus") return "bonus";
  return "grammar";
}

function isPlacementMode() {
  const params = new URLSearchParams(window.location.search);
  return params.get("placement") === "1";
}

function shuffle(array) {
  const copy = array.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Quizインスタンスの外（出題プールを組み立てる時点）でも使うので、
// Quiz.progressKey()と同じロジックを独立した関数にしている。
function computeProgressKey(level, type) {
  if (type === "vocab") return `${level}-vocab`;
  if (type === "bonus") return `${level}-bonus`;
  return level;
}

// 出題プールの中から、間隔反復（srsState/recordSrsResult、progress.js側）で
// 「今日出すべき」と判定された問題を優先してcount問選ぶ。期限が来た問題
// （一度も解いていない問題も含む）をまず集め、それだけで足りない分は
// 期限が一番近いものから埋める。こうすることでクイズの出題数自体は
// 今まで通り変わらず、中身の選ばれ方だけが間隔反復を反映する。
function pickSrsQuestions(progressKey, pool, count) {
  const now = Date.now();
  const withState = pool.map((q) => ({ q, state: srsState(progressKey, q.id) }));
  const due = withState.filter((item) => item.state.dueAt <= now);
  const notDue = withState
    .filter((item) => item.state.dueAt > now)
    .sort((a, b) => a.state.dueAt - b.state.dueAt);

  const chosen = shuffle(due).slice(0, count);
  if (chosen.length < count) {
    chosen.push(...notDue.slice(0, count - chosen.length));
  }
  return shuffle(chosen.map((item) => item.q));
}

class Quiz {
  constructor(questions, level, options = {}) {
    this.level = level;
    this.type = options.type || "grammar";
    this.lang = options.lang || LANG_BY_LEVEL[level] || "es";
    this.strings = UI_STRINGS[this.lang];
    this.isReview = Boolean(options.isReview);
    this.isPlacement = Boolean(options.isPlacement);
    this.questions = options.skipShuffle ? questions : shuffle(questions);
    this.index = 0;
    this.score = 0;
    this.answered = false;
    this.wrongQuestions = [];

    if (this.isPlacement) {
      this.placementLevels = options.placementLevels || PLACEMENT_LEVELS_BY_LANG.es;
      this.placementTally = {};
      this.placementLevels.forEach((lvl) => {
        this.placementTally[lvl] = { correct: 0, total: 0 };
      });
    }

    this.els = {
      progressText: document.getElementById("progress-text"),
      progressBar: document.getElementById("progress-bar"),
      progressBarWrap: document.getElementById("progress-bar-wrap"),
      card: document.getElementById("question-card"),
      grammarTag: document.getElementById("grammar-tag"),
      questionText: document.getElementById("question-text"),
      choices: document.getElementById("choices"),
      explanation: document.getElementById("explanation-box"),
      answerSentenceJa: document.getElementById("answer-sentence-ja"),
      answerSentenceEs: document.getElementById("answer-sentence-es"),
      explanationEs: document.getElementById("explanation-es"),
      nextBtn: document.getElementById("next-btn"),
      quizShell: document.getElementById("quiz-shell"),
      resultShell: document.getElementById("result-shell"),
    };

    this.els.nextBtn.addEventListener("click", () => this.goNext());
    this.render();
  }

  currentQuestion() {
    return this.questions[this.index];
  }

  render() {
    const total = this.questions.length;
    const q = this.currentQuestion();

    const progressPercent = Math.round((this.index / total) * 100);
    this.els.progressText.textContent = this.strings.progress(this.index + 1, total);
    this.els.progressBar.style.width = `${progressPercent}%`;
    this.els.progressBarWrap.setAttribute("aria-valuenow", String(progressPercent));

    this.els.grammarTag.textContent = q.grammar_point;
    this.els.questionText.textContent = q.question_ja;
    this.els.explanation.classList.remove("is-visible");
    this.els.nextBtn.disabled = true;
    this.answered = false;

    // 選択肢の表示順をシャッフルする（元のJSONで正解が常に1番目に
    // 書かれていても、見た目の順番はランダムになるようにするため）。
    this.currentChoiceOrder = shuffle(q.choices.map((_, i) => i));

    this.els.choices.innerHTML = "";
    this.currentChoiceOrder.forEach((originalIndex, displayIndex) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "choice-btn";
      btn.lang = "ja";
      btn.textContent = `${displayIndex + 1}. ${q.choices[originalIndex]}`;
      btn.addEventListener("click", () => this.selectChoice(originalIndex, btn));
      this.els.choices.appendChild(btn);
    });
  }

  selectChoice(chosenIndex, chosenBtn) {
    if (this.answered) return;
    this.answered = true;

    const q = this.currentQuestion();
    const isCorrect = chosenIndex === q.correct_index;
    const buttons = Array.from(this.els.choices.children);
    buttons.forEach((btn, displayIndex) => {
      btn.disabled = true;
      const originalIndex = this.currentChoiceOrder[displayIndex];
      if (originalIndex === q.correct_index) {
        btn.classList.add("is-correct");
      } else if (originalIndex === chosenIndex) {
        btn.classList.add("is-wrong");
      }
    });

    if (isCorrect) {
      this.score += 1;
    } else {
      this.wrongQuestions.push(q);
    }

    // 診断テスト（isPlacement）は複数レベルを横断する一度きりの出題なので、
    // 間隔反復の対象にはしない（isReviewの再出題は対象にする：同じ問題を
    // もう一度正解したなら、それも間隔反復上は正解の実績として数えてよい）。
    if (!this.isPlacement) {
      recordSrsResult(this.progressKey(), q.id, isCorrect);
    }

    if (this.isPlacement && q._sourceLevel) {
      const tally = this.placementTally[q._sourceLevel];
      tally.total += 1;
      if (isCorrect) tally.correct += 1;
    }

    this.els.answerSentenceJa.textContent = q.answer_sentence_ja || q.question_ja;
    this.els.answerSentenceEs.textContent = q[`answer_sentence_${this.lang}`] || "";
    this.els.explanationEs.textContent = q[`explanation_${this.lang}`] || "";
    this.els.explanation.classList.add("is-visible");
    this.els.nextBtn.disabled = false;
    const isLastQuestion = this.index === this.questions.length - 1;
    this.els.nextBtn.textContent = this.strings.nextBtn(isLastQuestion);
  }

  goNext() {
    if (!this.answered) return;
    this.index += 1;
    if (this.index >= this.questions.length) {
      this.showResult();
    } else {
      this.render();
    }
  }

  // "Repasar mis errores": reinicia la prueba usando solo las preguntas falladas.
  startReview() {
    const reviewQuestions = this.wrongQuestions;
    if (reviewQuestions.length === 0) return;
    this.questions = reviewQuestions;
    this.wrongQuestions = [];
    this.index = 0;
    this.score = 0;
    this.isReview = true;
    this.els.quizShell.hidden = false;
    this.els.resultShell.hidden = true;
    this.render();
  }

  showResult() {
    this.els.quizShell.hidden = true;
    this.els.resultShell.hidden = false;

    if (this.isPlacement) {
      this.showPlacementResult();
      return;
    }

    const total = this.questions.length;
    const rankEl = document.getElementById("result-rank");
    const titleEl = document.getElementById("result-title");
    const srsNoteEl = document.getElementById("srs-note");
    document.getElementById("result-score").textContent = `${this.score} / ${total}`;
    if (srsNoteEl) srsNoteEl.hidden = true;

    if (this.isReview) {
      titleEl.textContent = this.strings.reviewCompleteTitle;
      rankEl.style.display = "none";
      document.getElementById("result-message").textContent =
        this.strings.reviewCompleteMessage(total);
      document.getElementById("next-level-box").hidden = true;
      document.getElementById("share-cta").hidden = true;
    } else {
      // type==="bonus" siempre usa el título del simulacro extra (en
      // cualquier idioma); type==="vocab"/"grammar" usa el título propio de
      // ese tipo, en el idioma de este nivel.
      titleEl.innerHTML =
        this.type === "bonus"
          ? this.strings.bonusCompleteTitleHTML
          : this.strings.resultTitleHTML[this.type];
      document.querySelectorAll("[data-level-label]").forEach((el) => {
        el.textContent = LEVEL_LABELS[this.level];
      });
      rankEl.style.display = "";

      const ratio = this.score / total;
      const tier = this.strings.ranks.find((r) => ratio >= r.min);
      rankEl.textContent = tier.label;
      document.getElementById("result-message").textContent = tier.message;

      if (this.type === "bonus") {
        // Quien llega aquí ya compró el libro (desbloqueó este simulacro
        // extra con el código impreso en él) - mostrarle el mismo CTA de
        // compra y el aviso de "siguiente nivel" no tiene sentido.
        document.getElementById("buy-cta").hidden = true;
        document.getElementById("next-level-box").hidden = true;
      } else {
        document.getElementById("buy-cta-text").innerHTML = this.strings.buyCtaTextHTML[this.type];
        document.querySelectorAll("[data-level-label]").forEach((el) => {
          el.textContent = LEVEL_LABELS[this.level];
        });

        const buyBtn = document.getElementById("result-buy-btn");
        buyBtn.setAttribute("data-book", this.level);
        wireUpBookLinks(this.els.resultShell);
        this.setUpNextLevel();

        if (srsNoteEl) {
          srsNoteEl.textContent = this.strings.srsNote;
          srsNoteEl.hidden = false;
        }
      }

      document.getElementById("share-cta").hidden = false;
      this.setUpShareButton(total);
      saveBestScore(this.progressKey(), this.score, total);
      recordStudyDay();
    }

    this.setUpReviewBox();
  }

  setUpReviewBox() {
    const reviewBox = document.getElementById("review-box");
    const reviewBtn = document.getElementById("review-btn");
    const count = this.wrongQuestions.length;
    if (count > 0) {
      document.getElementById("review-message").textContent = this.strings.reviewBoxMessage(count);
      reviewBtn.textContent = this.strings.reviewBtn(count);
      reviewBtn.onclick = () => this.startReview();
      reviewBox.hidden = false;
    } else {
      reviewBox.hidden = true;
    }
  }

  showPlacementResult() {
    const strings = this.strings;
    document.getElementById("result-title").textContent = strings.placementResultTitle;
    document.getElementById("result-score").hidden = true;
    document.getElementById("result-rank").style.display = "none";
    document.getElementById("result-message").hidden = true;
    document.getElementById("buy-cta").hidden = true;
    document.getElementById("next-level-box").hidden = true;
    document.getElementById("share-cta").hidden = true;
    document.getElementById("review-box").hidden = true;

    // Busca el primer nivel (de N5 a N2) donde no acertaste todo:
    // ese es el punto donde probablemente tengas más que aprender.
    let recommended = this.placementLevels[this.placementLevels.length - 1];
    let allPerfect = true;
    for (const lvl of this.placementLevels) {
      const tally = this.placementTally[lvl];
      if (tally.total > 0 && tally.correct < tally.total) {
        recommended = lvl;
        allPerfect = false;
        break;
      }
    }

    const placementResult = document.getElementById("placement-result");
    const placementMessage = document.getElementById("placement-message");
    const placementBtn = document.getElementById("placement-btn");

    if (allPerfect) {
      placementMessage.textContent = strings.placementAllPerfectMessage;
    } else {
      placementMessage.textContent = strings.placementRecommendMessage(LEVEL_LABELS[recommended]);
    }
    const urlPrefix = this.lang === "es" ? "" : `/${this.lang}`;
    placementBtn.href = `${urlPrefix}/quiz?level=${recommended}`;
    placementBtn.textContent = strings.placementStartBtn(LEVEL_LABELS[recommended]);
    placementResult.hidden = false;
  }

  progressKey() {
    return computeProgressKey(this.level, this.type);
  }

  setUpNextLevel() {
    const nextLevelBox = document.getElementById("next-level-box");
    const nextLevelBtn = document.getElementById("next-level-btn");
    const nextLevel = NEXT_LEVEL[this.level];
    const typeParam = this.type === "vocab" ? "&type=vocab" : "";
    if (nextLevel) {
      nextLevelBtn.href = `/quiz?level=${nextLevel}${typeParam}`;
      nextLevelBtn.textContent = this.strings.nextLevelBtn(LEVEL_LABELS[nextLevel]);
      nextLevelBox.hidden = false;
    } else {
      nextLevelBox.hidden = true;
    }
  }

  setUpShareButton(total) {
    const shareBtn = document.getElementById("share-btn");
    // El simulacro extra está bloqueado detrás de un código del libro, así
    // que no tiene sentido invitar a quien lo vea a "probarlo también" -
    // no podría sin haber comprado el libro.
    let shareText;
    if (this.type === "bonus") {
      shareText = this.strings.bonusShareText(this.score, total, LEVEL_LABELS[this.level]);
    } else {
      shareText = this.strings.practiceShareText(this.score, total, LEVEL_LABELS[this.level], this.type);
    }
    const shareUrl = window.location.href;
    const copiedText = this.strings.copiedText;
    const shareBtnDefaultText = this.strings.shareBtnDefault;
    const copyFailedText = this.strings.copyFailedText;
    // The button's static HTML text is Spanish by default - reset it here
    // so a non-Spanish session doesn't flash Spanish text before the first
    // click (and so re-entering results after a review isn't left stale).
    shareBtn.textContent = shareBtnDefaultText;
    const tryAnotherLevelLink = document.getElementById("try-another-level-link");
    if (tryAnotherLevelLink) {
      tryAnotherLevelLink.textContent = this.strings.tryAnotherLevel;
    }

    shareBtn.onclick = async () => {
      if (navigator.share) {
        try {
          await navigator.share({ text: shareText, url: shareUrl });
          return;
        } catch (err) {
          // el usuario canceló, o el navegador no pudo compartir; seguimos con el respaldo
        }
      }
      try {
        await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
        shareBtn.textContent = copiedText;
        setTimeout(() => {
          shareBtn.textContent = shareBtnDefaultText;
        }, 2500);
      } catch (err) {
        shareBtn.textContent = copyFailedText;
      }
    };
  }
}

async function fetchLevelQuestions(level, type = "grammar") {
  const fileName =
    type === "vocab" ? `vocab_${level}` : type === "bonus" ? `bonus_${level}` : `questions_${level}`;
  const response = await fetch(`/data/${fileName}.json`);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  const questions = await response.json();
  if (!Array.isArray(questions) || questions.length === 0) {
    throw new Error("Datos de preguntas vacíos");
  }
  return questions;
}

async function initPlacementQuiz() {
  const lang = getPlacementLang();
  const strings = UI_STRINGS[lang];
  const placementLevels = PLACEMENT_LEVELS_BY_LANG[lang];
  document.title = strings.placementDocTitle;
  document.documentElement.lang = lang;
  const perLevel = await Promise.all(
    placementLevels.map(async (level) => {
      const questions = await fetchLevelQuestions(level);
      return shuffle(questions)
        .slice(0, PLACEMENT_QUESTIONS_PER_LEVEL)
        .map((q) => ({ ...q, _sourceLevel: level }));
    })
  );
  const combined = shuffle(perLevel.flat());
  new Quiz(combined, "placement", {
    isPlacement: true,
    skipShuffle: true,
    lang,
    placementLevels,
  });
}

// canonical/og:url/構造化データのurlが全部ここから来るので、どこか一箇所だけ
// ズレて別のURLを指す、ということが起きない。
function levelQuizUrl(level, type) {
  const lang = LANG_BY_LEVEL[level] || "es";
  const urlPrefix = lang === "es" ? "" : `/${lang}`;
  return `https://karasu.page${urlPrefix}/quiz?level=${level}${type === "vocab" ? "&type=vocab" : ""}`;
}

// このクイズページを「Course（講座）」として構造化データで伝える。
function injectCourseStructuredData(level, type) {
  const lang = LANG_BY_LEVEL[level] || "es";
  const strings = UI_STRINGS[lang] || UI_STRINGS.es;
  const topic = strings.courseTopic[type];
  const url = levelQuizUrl(level, type);
  const script = document.createElement("script");
  script.type = "application/ld+json";
  script.textContent = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Course",
    name: `${topic} JLPT ${LEVEL_LABELS[level]}`,
    description: strings.courseDescription(topic, LEVEL_LABELS[level]),
    provider: {
      "@type": "Organization",
      name: "Karasu",
      sameAs: "https://karasu.page/",
    },
    url,
    inLanguage: lang,
    isAccessibleForFree: true,
  });
  document.head.appendChild(script);
}

async function initLevelQuiz() {
  const level = getLevelFromUrl();
  const type = getTypeFromUrl();
  document.querySelectorAll("[data-level-label]").forEach((el) => {
    el.textContent = LEVEL_LABELS[level];
  });
  const lang = LANG_BY_LEVEL[level] || "es";
  const strings = UI_STRINGS[lang] || UI_STRINGS.es;
  document.title =
    type === "bonus"
      ? strings.bonusDocTitle(LEVEL_LABELS[level])
      : strings.docTitle[type](LEVEL_LABELS[level]);
  document.documentElement.lang = lang;
  // El simulacro extra no es contenido público/indexable (está bloqueado
  // detrás de un código), así que no debe anunciarse como un Course
  // gratuito en los datos estructurados, ni llevar un canonical/og:url
  // propio (se queda con el genérico /quiz del HTML).
  if (type !== "bonus") {
    injectCourseStructuredData(level, type);
    const url = levelQuizUrl(level, type);
    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) canonical.href = url;
    const ogUrl = document.querySelector('meta[property="og:url"]');
    if (ogUrl) ogUrl.content = url;
    const metaDescription = document.querySelector('meta[name="description"]');
    if (metaDescription) {
      metaDescription.content = strings.courseDescription(strings.courseTopic[type], LEVEL_LABELS[level]);
    }
  }

  const pool = await fetchLevelQuestions(level, type);
  // El simulacro extra se presenta completo y en su orden original (como
  // un simulacro real), no como una muestra aleatoria de 12 preguntas.
  // Las demás (grammar/vocab) sí son una muestra de 12, elegida con
  // repetición espaciada: prioriza lo que ya toca repasar hoy.
  const questions =
    type === "bonus"
      ? pool
      : pickSrsQuestions(computeProgressKey(level, type), pool, QUESTIONS_PER_QUIZ);
  new Quiz(questions, level, { skipShuffle: true, type });
}

async function initQuiz() {
  try {
    if (isPlacementMode()) {
      await initPlacementQuiz();
    } else {
      await initLevelQuiz();
    }
  } catch (err) {
    document.getElementById("quiz-shell").hidden = true;
    document.getElementById("error-shell").hidden = false;
  }
}

document.addEventListener("DOMContentLoaded", initQuiz);
