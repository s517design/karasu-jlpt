/*
 * 各レベルの自己ベストスコアを、ブラウザだけに保存する仕組み。
 * サーバーには何も送信されない（localStorageのみ）ので、
 * 別の端末やブラウザからは見えない。
 */

const PROGRESS_KEY = "karasu_progress";

function loadProgress() {
  try {
    return JSON.parse(localStorage.getItem(PROGRESS_KEY)) || {};
  } catch (err) {
    return {};
  }
}

function saveBestScore(level, score, total) {
  try {
    const progress = loadProgress();
    const current = progress[level];
    if (!current || score > current.score) {
      progress[level] = { score, total };
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
    }
  } catch (err) {
    // localStorageが使えない環境（プライベートモード等）では何もしない
  }
}

// 「自己ベスト」の文言は、サイトの言語（<html lang="...">）によって変える。
// 未知の言語の場合はスペイン語にフォールバックする。
const BEST_SCORE_TEXT = {
  es: (score, total) => `Tu mejor puntaje: ${score} / ${total}`,
  pt: (score, total) => `Sua melhor pontuação: ${score} / ${total}`,
  fr: (score, total) => `Ton meilleur score : ${score} / ${total}`,
  de: (score, total) => `Deine Bestleistung: ${score} / ${total}`,
};

function renderBestScores(root) {
  const scope = root || document;
  const progress = loadProgress();
  const lang = document.documentElement.lang || "es";
  const bestScoreText = BEST_SCORE_TEXT[lang] || BEST_SCORE_TEXT.es;
  scope.querySelectorAll("[data-level-best]").forEach((el) => {
    const level = el.getAttribute("data-level-best");
    const best = progress[level];
    if (best) {
      el.textContent = bestScoreText(best.score, best.total);
      el.hidden = false;
    }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  renderBestScores();
});

/*
 * 間隔反復（Leitner方式）の状態を、自己ベストと同じくブラウザの
 * localStorageだけに保存する仕組み。サーバーには何も送信されない。
 *
 * 各問題はbox（0〜SRS_MAX_BOX）を持つ。正解すると箱が1つ上がり、次に
 * 出題されるまでの間隔（SRS_INTERVAL_DAYS）が延びる。不正解だと箱0に
 * 戻り、次回のクイズですぐまた出題の候補になる。
 */
const SRS_KEY = "karasu_srs";
const SRS_INTERVAL_DAYS = [0, 1, 3, 7, 16, 35];
const SRS_MAX_BOX = SRS_INTERVAL_DAYS.length - 1;
const SRS_DAY_MS = 24 * 60 * 60 * 1000;

function loadSrs() {
  try {
    return JSON.parse(localStorage.getItem(SRS_KEY)) || {};
  } catch (err) {
    return {};
  }
}

function saveSrs(all) {
  try {
    localStorage.setItem(SRS_KEY, JSON.stringify(all));
  } catch (err) {
    // localStorageが使えない環境（プライベートモード等）では何もしない
  }
}

// progressKeyごと（レベル・種別ごと）に、問題idに対する箱の状態を分けて
// 持つ。これにより例えばn5の文法とn5の語彙は別々に間隔反復が進む。
function srsState(progressKey, questionId) {
  const bucket = loadSrs()[progressKey] || {};
  return bucket[questionId] || { box: 0, dueAt: 0 };
}

function recordSrsResult(progressKey, questionId, isCorrect) {
  const all = loadSrs();
  const bucket = all[progressKey] || (all[progressKey] = {});
  const previousBox = (bucket[questionId] || { box: 0 }).box;
  const nextBox = isCorrect ? Math.min(previousBox + 1, SRS_MAX_BOX) : 0;
  bucket[questionId] = {
    box: nextBox,
    dueAt: Date.now() + SRS_INTERVAL_DAYS[nextBox] * SRS_DAY_MS,
  };
  saveSrs(all);
}
