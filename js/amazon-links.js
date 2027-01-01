/*
 * Amazon Kindleは国ごとにストア（ドメイン）が分かれていますが、同じ本なら
 * ASIN（商品番号）はどのストアでも共通です。訪問者に一番合いそうな
 * Amazonストアのリンクを自動的に作ります。
 *
 * 判定は2段階：
 * 1. まずCloudflare（worker.js）が判定した「実際にいる国」を見る
 *    （window.CF_COUNTRY。ローカルでの確認時など、この値が無い場合もある）
 * 2. それが無い/使えない場合は、ブラウザの言語設定で判定する
 *    （こちらは「言語設定と実際の国が違う」というズレが起こり得る簡易的な仕組み）
 */

// このサイトで紹介する全ての本。ASINはAmazonの商品ページURLの
// "/dp/XXXXXXXXXX" の部分から取れる10文字のコードです。
const BOOKS = {
  n5: {
    series: "n5",
    asin: "B0H98N6GNX",
    title: "Gramática y Práctica JLPT N5",
  },
  n4: {
    series: "n4",
    asin: "B0HHGLWMFC",
    title: "Gramática y Práctica JLPT N4",
  },
  n3: {
    series: "n3",
    asin: "B0HHTX1WWH",
    title: "Gramática y Práctica JLPT N3",
  },
  n2: {
    series: "n2",
    asin: "B0HKML3NMJ",
    title: "Gramática y Práctica JLPT N2",
  },
  // ポルトガル語版（Gramática e Prática JLPT）。スペイン語版とは別のKindle
  // 商品（別のASIN）なので、別のキーで管理する。
  n5pt: {
    series: "n5",
    asin: "B0HPMVYPH3",
    title: "Gramática e Prática JLPT N5",
    lang: "pt",
  },
  n4pt: {
    series: "n4",
    asin: "B0HPNFR1DX",
    title: "Gramática e Prática JLPT N4",
    lang: "pt",
  },
  n3pt: {
    series: "n3",
    asin: "B0HQ5QYF2Z",
    title: "Gramática e Prática JLPT N3",
    lang: "pt",
  },
  n2pt: {
    series: "n2",
    asin: "B0HQ8GFDNH",
    title: "Gramática e Prática JLPT N2",
    lang: "pt",
  },
  // フランス語版（JLPT Grammaire et Pratique）。スペイン語版・ポルトガル語版とは
  // 別のKindle商品（別のASIN）なので、別のキーで管理する。
  n5fr: {
    series: "n5",
    asin: "B0HRHSV4Z2",
    title: "JLPT Grammaire et Pratique N5",
    lang: "fr",
  },
  n4fr: {
    series: "n4",
    asin: "B0HRHWK1DN",
    title: "JLPT Grammaire et Pratique N4",
    lang: "fr",
  },
  n3fr: {
    series: "n3",
    asin: "B0HSM4G7KX",
    title: "JLPT Grammaire et Pratique N3",
    lang: "fr",
  },
  n2fr: {
    series: "n2",
    asin: "B0HSKCDX74",
    title: "JLPT Grammaire et Pratique N2",
    lang: "fr",
  },
  // 英語版（Grammar and Practice JLPT）。スペイン語版・ポルトガル語版とは
  // 別のKindle商品（別のASIN）なので、別のキーで管理する。
  n5en: {
    series: "n5",
    asin: "B0HLTTBBS6",
    title: "JLPT N5 Grammar and Practice: Formal and Casual Examples, 3 Full Mock Exams, and Essential Vocabulary",
    lang: "en",
  },
  n4en: {
    series: "n4",
    asin: "B0HLV74N1P",
    title: "JLPT N4 Grammar and Practice: Formal and Casual Examples, 3 Full Mock Exams, and Essential Vocabulary",
    lang: "en",
  },
  n3en: {
    series: "n3",
    asin: "B0HM26J1BH",
    title: "JLPT N3 Grammar and Practice: Formal and Casual Examples, 3 Full Mock Exams, and Essential Vocabulary",
    lang: "en",
  },
  n2en: {
    series: "n2",
    asin: "B0HLZPKNYL",
    title: "JLPT N2 Grammar and Practice: Formal and Casual Examples, 3 Full Mock Exams, and Essential Vocabulary",
    lang: "en",
  },
  ejercicios_n3en: {
    series: "ejercicios_n3",
    asin: "B0H2M63JQ4",
    title: "Japanese Grammar Blueprint 4: Constructing JLPT N3",
    lang: "en",
  },
  curso1en: {
    series: "curso1",
    asin: "B0H1T6RC2X",
    title: "Japanese Grammar Blueprint 1: JLPT N5, N4",
    lang: "en",
  },
  curso2en: {
    series: "curso2",
    asin: "B0H1DPK7Y2",
    title: "Japanese Grammar Blueprint 2: JLPT N5, N4",
    lang: "en",
  },
  curso3en: {
    series: "curso3",
    asin: "B0H2G9SX3S",
    title: "Japanese Grammar Blueprint 3: JLPT N4, N3 - Keigo",
    lang: "en",
  },
  cuentosen: {
    series: "cuentos",
    asin: "B0H9QY2DCG",
    title: "Japanese Folktales Annotated: Original Japanese, English Translation, Cultural Explanations",
    lang: "en",
  },
  viaja1en: {
    series: "viaja1",
    asin: "B0C4J46L5M",
    title: "Unlocked Japan I: Insider's Japan Travel Tips",
    lang: "en",
  },
  ejercicios_n3: {
    series: "ejercicios_n3",
    asin: "B0BSDW9CMS",
    title: "Ejercicios de Examen Japonés JLPT N3",
  },
  curso1: {
    series: "curso1",
    asin: "B08YYD2ZL2",
    title: "Primer Curso de Japonés Real (N5, N4)",
  },
  curso2: {
    series: "curso2",
    asin: "B0B4X36M7F",
    title: "Segundo Curso de Japonés Real (N5, N4)",
  },
  curso3: {
    series: "curso3",
    asin: "B0BJRWZ3TT",
    title: "Tercer Curso de Japonés Real - Keigo (N4, N3)",
  },
  cuentos: {
    series: "cuentos",
    asin: "B0BRDBRQXF",
    title: "Cuentos Japoneses Tradicionales (N4, N3)",
  },
  culinaria: {
    series: "culinaria",
    asin: "B0B7KRNQ5Y",
    title: "Tesoros Culinarios de las 47 Prefecturas de Japón",
  },
  viaja1: {
    series: "viaja1",
    asin: "B09HVFCRR3",
    title: "Viaja Fácil a Japón I",
  },
  viaja2: {
    series: "viaja2",
    asin: "B09Q336MCC",
    title: "Viaja Fácil a Japón II",
  },
  // ポルトガル語版の「基礎／教養」シリーズ。スペイン語版とは別のKindle商品。
  ejercicios_n3pt: {
    series: "ejercicios_n3",
    asin: "B0GZN1JK87",
    title: "Objetivo JLPT N3: Gramática e Compreensão Escrita",
    lang: "pt",
  },
  curso1pt: {
    series: "curso1",
    asin: "B0989LWVD7",
    title: "Primeiro Curso de Japonês Real (N5, N4)",
    lang: "pt",
  },
  curso2pt: {
    series: "curso2",
    asin: "B0BL78LSMC",
    title: "Segundo Curso de Japonês Real (N5, N4)",
    lang: "pt",
  },
  curso3pt: {
    series: "curso3",
    asin: "B0DFW864PK",
    title: "Terceiro Curso de Japonês Real - Keigo (N4, N3)",
    lang: "pt",
  },
  cuentospt: {
    series: "cuentos",
    asin: "B0D9BFVHF8",
    title: "Contos Japoneses Tradicionais (N4, N3)",
    lang: "pt",
  },
  culinariapt: {
    series: "culinaria",
    asin: "B0BVXMJ8BJ",
    title: "Guia de Cozinha Regional para Viajar pelo Japão",
    lang: "pt",
  },
  viaja1pt: {
    series: "viaja1",
    asin: "B09NGRSDVR",
    title: "Viaje para o Japão I",
    lang: "pt",
  },
  viaja2pt: {
    series: "viaja2",
    asin: "B0GHL2X9C1",
    title: "Viaje para o Japão II",
    lang: "pt",
  },
  // フランス語版の「基礎／教養」シリーズ。スペイン語版・ポルトガル語版とは別のKindle商品。
  curso1fr: {
    series: "curso1",
    asin: "B0GX2ZC1D6",
    title: "Cours pour débutant japonais pratique 1 : JLPT N5, N4",
    lang: "fr",
  },
  curso2fr: {
    series: "curso2",
    asin: "B0FDBYGBBQ",
    title: "Cours pour débutant japonais pratique 2 : JLPT N5, N4",
    lang: "fr",
  },
  curso3fr: {
    series: "curso3",
    asin: "B0G5HV53NP",
    title: "Cours pour débutant japonais pratique 3 : JLPT N4, N3",
    lang: "fr",
  },
  ejercicios_n3fr: {
    series: "ejercicios_n3",
    asin: "B0GFT19RTW",
    title: "Préparation JLPT N3 : Grammaire et Compréhension écrite",
    lang: "fr",
  },
  cuentosfr: {
    series: "cuentos",
    asin: "B0GLLBGP25",
    title: "Anthologie des récits japonais : avec texte original en japonais",
    lang: "fr",
  },
  // ドイツ語版（JLPT Grammatik und Praxis）。他言語版とは別のKindle商品
  // （別のASIN）なので、別のキーで管理する。
  n5de: {
    series: "n5",
    asin: "B0HTKH6KD4",
    title: "JLPT N5 Grammatik und Praxis",
    lang: "de",
  },
  n4de: {
    series: "n4",
    asin: "B0HTK9Y3B9",
    title: "JLPT N4 Grammatik und Praxis",
    lang: "de",
  },
  n3de: {
    series: "n3",
    asin: "B0HV5KBPY2",
    title: "JLPT N3 Grammatik und Praxis",
    lang: "de",
  },
  n2de: {
    series: "n2",
    asin: "B0HV5WPY9S",
    title: "JLPT N2 Grammatik und Praxis",
    lang: "de",
  },
  // ドイツ語版の「基礎」シリーズ（Japanisch-Grammatik-Kompass）。他言語版とは
  // 別のKindle商品（別のASIN）なので、別のキーで管理する。
  curso1de: {
    series: "curso1",
    asin: "B0HWTLRS7Q",
    title: "Japanisch-Grammatik-Kompass 1",
    lang: "de",
  },
  curso2de: {
    series: "curso2",
    asin: "B0HWSWWM4T",
    title: "Japanisch-Grammatik-Kompass 2",
    lang: "de",
  },
  curso3de: {
    series: "curso3",
    asin: "B0HXP6B522",
    title: "Japanisch-Grammatik-Kompass 3 – Keigo",
    lang: "de",
  },
  ejercicios_n3de: {
    series: "ejercicios_n3",
    asin: "B0HXPDV2MR",
    title: "Japanisch-Grammatik-Kompass 4 – JLPT N3",
    lang: "de",
  },
  cuentosde: {
    series: "cuentos",
    asin: "B0HYMHL4T2",
    title: "13 Japanische Volksmärchen",
    lang: "de",
  },
};

// 言語コード（navigator.languageの値）→ Amazonの国別ドメイン
// 該当する専用ストアがない国のスペイン語話者は、スペインのストアに送る
// （少なくとも言語は一致するため）。
const LOCALE_TO_DOMAIN = {
  "es-mx": "amazon.com.mx",
  "es-es": "amazon.es",
  "pt-br": "amazon.com.br",
  "pt-pt": "amazon.com.br",
  "fr-fr": "amazon.fr",
  "fr-ca": "amazon.fr",
  "en-gb": "amazon.co.uk",
  "en-ca": "amazon.ca",
  "en-au": "amazon.com.au",
  "en-us": "amazon.com",
  "de-de": "amazon.de",
  "it-it": "amazon.it",
  "ja-jp": "amazon.co.jp",
};

// 言語の最初の2文字（"es", "pt", "fr"...）だけで判定するときの既定ストア
const LANGUAGE_FALLBACK_DOMAIN = {
  es: "amazon.es",
  pt: "amazon.com.br",
  fr: "amazon.fr",
  en: "amazon.com",
  de: "amazon.de",
  it: "amazon.it",
  ja: "amazon.co.jp",
};

const DEFAULT_DOMAIN = "amazon.com";

// 訪問者がいる国（ISO国コード）→ 一番合いそうなAmazonストア。
// スペイン語圏のほとんどの国には専用のAmazonストアが無いため、
// メキシコ以外は基本的にamazon.esに案内する。
// プエルトリコはアメリカの通貨・配送網を使うため例外的にamazon.com。
const COUNTRY_TO_DOMAIN = {
  ES: "amazon.es",
  MX: "amazon.com.mx",
  AR: "amazon.es",
  BO: "amazon.es",
  CL: "amazon.es",
  CO: "amazon.es",
  CR: "amazon.es",
  CU: "amazon.es",
  DO: "amazon.es",
  EC: "amazon.es",
  SV: "amazon.es",
  GT: "amazon.es",
  HN: "amazon.es",
  NI: "amazon.es",
  PA: "amazon.es",
  PY: "amazon.es",
  PE: "amazon.es",
  UY: "amazon.es",
  VE: "amazon.es",
  PR: "amazon.com",
  US: "amazon.com",
  GB: "amazon.co.uk",
  CA: "amazon.ca",
  AU: "amazon.com.au",
  DE: "amazon.de",
  FR: "amazon.fr",
  IT: "amazon.it",
  BR: "amazon.com.br",
  PT: "amazon.com.br",
  JP: "amazon.co.jp",
};

function detectAmazonDomain() {
  try {
    const country = typeof window !== "undefined" ? window.CF_COUNTRY : null;
    if (country && COUNTRY_TO_DOMAIN[country]) {
      return COUNTRY_TO_DOMAIN[country];
    }
  } catch (err) {
    // window.CF_COUNTRYが無い/使えない環境でも壊れないようにする
  }

  try {
    const languages = navigator.languages && navigator.languages.length
      ? navigator.languages
      : [navigator.language || "en-US"];

    for (const lang of languages) {
      const lower = lang.toLowerCase();
      if (LOCALE_TO_DOMAIN[lower]) {
        return LOCALE_TO_DOMAIN[lower];
      }
      const short = lower.split("-")[0];
      if (LANGUAGE_FALLBACK_DOMAIN[short]) {
        return LANGUAGE_FALLBACK_DOMAIN[short];
      }
    }
  } catch (err) {
    // navigator.languageが使えない環境でも壊れないようにする
  }
  return DEFAULT_DOMAIN;
}

// Amazonアソシエイトのトラッキングタグ。マーケットプレイス（ドメイン）ごとに
// 別々のプログラム・別々のIDなので、登録済みのドメインにだけ付与する。
// 未登録のドメインにはタグを付けない（付けても無効、または規約違反になるため）。
const DOMAIN_TO_ASSOCIATE_TAG = {
  "amazon.es": "karasu06a-21",
};

function amazonLinkFor(bookKey) {
  const book = BOOKS[bookKey];
  if (!book || book.asin === "PENDING_ASIN") {
    return null;
  }
  const domain = detectAmazonDomain();
  const url = `https://www.${domain}/dp/${book.asin}`;
  const tag = DOMAIN_TO_ASSOCIATE_TAG[domain];
  return tag ? `${url}?tag=${tag}` : url;
}

// ページ内の <a data-book="n2"> のようなリンクに、自動的に
// 一番合いそうなAmazonストアのURLをセットする。
function wireUpBookLinks(root) {
  const scope = root || document;
  const links = scope.querySelectorAll("[data-book]");
  links.forEach((link) => {
    const key = link.getAttribute("data-book");
    const url = amazonLinkFor(key);
    if (url) {
      link.setAttribute("href", url);
      link.setAttribute("target", "_blank");
      link.setAttribute("rel", "noopener noreferrer");
    }
  });
}

// 本の表紙alt属性に使う「表紙」という言葉。本の言語ごとに違う単語になる
// （スペイン語版サイトではes、ポルトガル語版サイトではptのbookが出てくる）。
const COVER_ALT_LABEL = {
  es: "Portada del libro",
  pt: "Capa do livro",
  en: "Book cover",
  fr: "Couverture du livre",
  de: "Buchcover",
};

// ページ内の <h3 data-book-title="n2"></h3> のような要素に、
// 上のBOOKSに書かれているタイトルを自動的に流し込む。
// タイトルの正解はBOOKSオブジェクトの1箇所だけ、というルールを守るための仕組み。
// Kindleでタイトルを変更したら、このファイルの上のBOOKSだけ直せば、
// サイト中の全ての表示が揃って更新される。
function wireUpBookTitles(root) {
  const scope = root || document;
  const titleEls = scope.querySelectorAll("[data-book-title]");
  titleEls.forEach((el) => {
    const key = el.getAttribute("data-book-title");
    const book = BOOKS[key];
    if (book) {
      el.textContent = book.title;
      const card = el.closest(".book-card");
      const cover = card && card.querySelector(".book-cover");
      if (cover) {
        const label = COVER_ALT_LABEL[book.lang || "es"];
        cover.setAttribute("alt", `${label}: ${book.title}`);
      }
    }
  });
}

// 同じ本の別言語版をまとめるためのグループ分け（BOOKSのseriesフィールドが
// 同じキーなら「同じ本の別言語版」という意味）。
const SERIES_TO_BOOKS = {};
Object.keys(BOOKS).forEach((key) => {
  const book = BOOKS[key];
  if (!book.series) return;
  const lang = book.lang || "es";
  if (!SERIES_TO_BOOKS[book.series]) {
    SERIES_TO_BOOKS[book.series] = {};
  }
  SERIES_TO_BOOKS[book.series][lang] = key;
});

// 「他の言語版もあります」のリンクを並べる順番（表示の一貫性のため固定）。
const LANG_DISPLAY_ORDER = ["es", "en", "pt", "fr", "de"];

// 言語名はその言語自身の表記で統一する（訪問者がどの言語のページを
// 見ていても、リンク先の言語名は同じ表記になる）。
const LANGUAGE_NATIVE_NAME = {
  es: "Español",
  pt: "Português",
  fr: "Français",
  en: "English",
  de: "Deutsch",
};

// 「他の言語版もあります」という一文。表示しているページの言語ごとに変える。
const OTHER_LANGS_CAPTION = {
  es: "También disponible en:",
  pt: "Também disponível em:",
  fr: "Aussi disponible en :",
  en: "Also available in:",
  de: "Auch erhältlich auf:",
};

// 他言語版へのリンクは、訪問者がいる場所ではなく「その言語の本を出している
// ストア」に固定する（フランス語版を紹介するなら常にamazon.fr、など）。
function amazonLinkForHomeDomain(bookKey) {
  const book = BOOKS[bookKey];
  if (!book || book.asin === "PENDING_ASIN") {
    return null;
  }
  const domain = LANGUAGE_FALLBACK_DOMAIN[book.lang || "es"] || DEFAULT_DOMAIN;
  const url = `https://www.${domain}/dp/${book.asin}`;
  const tag = DOMAIN_TO_ASSOCIATE_TAG[domain];
  return tag ? `${url}?tag=${tag}` : url;
}

// 各本のカードに「他の言語版もあります」という行を追加する。
// 同じseriesの本が他言語にもある場合にだけ表示する。
function wireUpOtherLanguages(root) {
  const scope = root || document;
  const pageLang = document.documentElement.lang || "es";
  const caption = OTHER_LANGS_CAPTION[pageLang] || OTHER_LANGS_CAPTION.es;

  const titleEls = scope.querySelectorAll("[data-book-title]");
  titleEls.forEach((el) => {
    const key = el.getAttribute("data-book-title");
    const book = BOOKS[key];
    const group = book && book.series && SERIES_TO_BOOKS[book.series];
    if (!group) return;

    const ownLang = book.lang || "es";
    const others = LANG_DISPLAY_ORDER.filter(
      (lang) => lang !== ownLang && group[lang]
    );
    if (others.length === 0) return;

    const card = el.closest(".book-card");
    const buyBtn = card && card.querySelector(".btn-accent");
    if (!buyBtn) return;

    const p = document.createElement("p");
    p.className = "book-other-langs";
    p.append(`${caption} `);
    others.forEach((lang, i) => {
      if (i > 0) p.append(" · ");
      const a = document.createElement("a");
      a.href = amazonLinkForHomeDomain(group[lang]) || "#";
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = LANGUAGE_NATIVE_NAME[lang] || lang;
      p.append(a);
    });
    buyBtn.before(p);
  });
}

// 表示している本の一覧をGoogleにも分かりやすくするための構造化データ（JSON-LD）。
// タイトルの出どころは上のBOOKSオブジェクトだけ（画面表示と完全に同じ
// データソース）なので、ここだけ書き換えて情報がずれる心配がない。
function injectBookStructuredData() {
  const titleEls = document.querySelectorAll("[data-book-title]");
  if (titleEls.length === 0) return;

  const seen = new Set();
  const books = [];
  titleEls.forEach((el) => {
    const key = el.getAttribute("data-book-title");
    const book = BOOKS[key];
    if (book && !seen.has(key)) {
      seen.add(key);
      books.push({
        "@type": "Book",
        "name": book.title,
        "author": { "@type": "Person", "name": "BABEROU" },
        "publisher": { "@type": "Organization", "name": "BABEROU" },
        "bookFormat": "https://schema.org/EBook",
        "inLanguage": book.lang || "es",
      });
    }
  });
  if (books.length === 0) return;

  const script = document.createElement("script");
  script.type = "application/ld+json";
  script.textContent = JSON.stringify({
    "@context": "https://schema.org",
    "@graph": books,
  });
  document.head.appendChild(script);
}

document.addEventListener("DOMContentLoaded", () => {
  wireUpBookLinks();
  wireUpBookTitles();
  wireUpOtherLanguages();
  injectBookStructuredData();
});
