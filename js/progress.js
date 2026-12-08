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
