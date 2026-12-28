/*
 * クイズを一度開いたことがあれば、電波が無い場所(電車の中など)でも
 * そのまま続けられるようにする、最小限のオフラインキャッシュ。
 *
 * 購入者限定のボーナス問題(/data/bonus_*.json)はCookieで検証してから
 * worker.js経由で配信される特典コンテンツなので、このキャッシュの対象
 * には含めない。常にネットワーク経由で、その時点の検証結果をそのまま
 * 反映させる(ここでキャッシュすると、Cookieが無効になった後も古い
 * キャッシュから特典が見えてしまいかねない)。
 */
const CACHE_NAME = "karasu-v1";

const APP_SHELL = [
  "/",
  "/index.html",
  "/css/style.css",
  "/js/amazon-links.js",
  "/js/progress.js",
  "/js/quiz.js",
  "/site.webmanifest",
  "/assets/icon-192.png",
  "/assets/icon-512.png",
  "/assets/favicon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
  );
  self.clients.claim();
});

function isBonusData(url) {
  return url.pathname.startsWith("/data/bonus_");
}

// キャッシュしつつ裏側でネットワークから更新する(次回以降に新しい版が
// 反映される)。オフライン時はキャッシュを、オンラインでもキャッシュが
// 無ければネットワークの結果を返す。
async function staleWhileRevalidate(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  const networkPromise = fetch(request)
    .then((response) => {
      if (response.ok) cache.put(request, response.clone());
      return response;
    })
    .catch(() => null);
  return cached || (await networkPromise) || Response.error();
}

// HTMLページは「オンラインなら常に最新」を優先し、取得に失敗した時だけ
// キャッシュ(前回訪問時の版)にフォールバックする。
async function networkFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch (err) {
    const cached = await cache.match(request);
    return cached || Response.error();
  }
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // フォント等の外部リソースには関与しない
  if (isBonusData(url)) return; // 特典コンテンツは常にネットワーク経由にする

  if (req.mode === "navigate") {
    event.respondWith(networkFirst(req));
    return;
  }

  event.respondWith(staleWhileRevalidate(req));
});
