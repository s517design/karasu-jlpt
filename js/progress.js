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
  en: (score, total) => `Your best score: ${score} / ${total}`,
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
  renderStreak();
});

// オフラインでもクイズを続けられるようにするService Worker（sw.js）。
// ページの表示自体を遅らせないよう、load後に登録する。
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // 登録に失敗しても、オフライン対応が無いだけでサイト自体は使える
    });
  });
}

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

/*
 * 連続学習日数（ストリーク）。クイズを1回完走するたびに「今日は勉強した」
 * と記録し、前回の記録日が昨日ならカウントを伸ばす、それより前なら1に
 * 戻す。自己ベストと同じくlocalStorageのみで、サーバーには送らない。
 */
const STREAK_KEY = "karasu_streak";
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

// サーバー不要のローカル日付文字列（UTCではなく端末のタイムゾーン基準）。
function todayDateString() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function daysSinceDateString(dateString) {
  const then = new Date(`${dateString}T00:00:00`);
  const now = new Date(`${todayDateString()}T00:00:00`);
  return Math.round((now - then) / ONE_DAY_MS);
}

function loadStreak() {
  try {
    return JSON.parse(localStorage.getItem(STREAK_KEY)) || { count: 0, lastDate: null };
  } catch (err) {
    return { count: 0, lastDate: null };
  }
}

function recordStudyDay() {
  try {
    const streak = loadStreak();
    const today = todayDateString();
    if (streak.lastDate === today) return; // 今日はもう記録済み
    const gap = streak.lastDate ? daysSinceDateString(streak.lastDate) : null;
    streak.count = gap === 1 ? streak.count + 1 : 1;
    streak.lastDate = today;
    localStorage.setItem(STREAK_KEY, JSON.stringify(streak));
  } catch (err) {
    // localStorageが使えない環境（プライベートモード等）では何もしない
  }
}

// 今日分をまだ勉強していなくても、昨日までのストリークは「継続中」として
// 見せる（今日やらないと途切れる、という表示にはしない）。
function currentStreakCount() {
  const streak = loadStreak();
  if (!streak.lastDate) return 0;
  const gap = daysSinceDateString(streak.lastDate);
  return gap <= 1 ? streak.count : 0;
}

const STREAK_TEXT = {
  es: (n) => (n === 1 ? "🔥 1 día seguido estudiando" : `🔥 ${n} días seguidos estudiando`),
  pt: (n) => (n === 1 ? "🔥 1 dia seguido estudando" : `🔥 ${n} dias seguidos estudando`),
  fr: (n) => (n === 1 ? "🔥 1 jour d'affilée" : `🔥 ${n} jours d'affilée`),
  de: (n) => (n === 1 ? "🔥 1 Tag in Folge" : `🔥 ${n} Tage in Folge`),
  en: (n) => (n === 1 ? "🔥 1-day streak" : `🔥 ${n}-day streak`),
};

function renderStreak(root) {
  const scope = root || document;
  const el = scope.querySelector("[data-streak]");
  if (!el) return;
  const count = currentStreakCount();
  if (count < 1) {
    el.hidden = true;
    return;
  }
  const lang = document.documentElement.lang || "es";
  const streakText = STREAK_TEXT[lang] || STREAK_TEXT.es;
  el.textContent = streakText(count);
  el.hidden = false;
}
