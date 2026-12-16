import { CURRENCY_LABEL, RESTAURANT_FULL_NAME } from "@/lib/constants";
import { ChatCartAction, ChatMessage, MenuItem, Order, OrderItem } from "@/lib/types";

export const DEFAULT_QUICK_REPLIES = [
  "شو عندكم فطور؟",
  "بدي فاهيتا جاج",
  "موجود فلافل؟",
  "بدي مشروب بارد",
];

export function getTimeBasedSuggestions(hour: number): {
  periodLabel: string;
  suggestions: string[];
  featuredItemId: string;
} {
  if (hour >= 5 && hour < 12) {
    return {
      periodLabel: "أهلاً بكم على فطور الصباح",
      suggestions: [
        "شو عندكم فطور؟",
        "موجود فلافل؟",
        "قهوة عربية",
        "شاي أسود",
      ],
      featuredItemId: "menu-1",
    };
  }
  if (hour >= 12 && hour < 17) {
    return {
      periodLabel: "مختارات الغداء الطازجة",
      suggestions: [
        "بدي دجاج البارون",
        "مكس جريل",
        "بدي فاهيتا جاج",
        "بدي مشروب بارد",
      ],
      featuredItemId: "menu-101",
    };
  }
  return {
    periodLabel: "سهرة وأمسيات قصر البارون",
    suggestions: [
      "بدي فاهيتا جاج",
      "مكس جريل",
      "بدي مشروب بارد",
      "شو عندكم حلويات؟",
    ],
    featuredItemId: "menu-39",
  };
}

export function buildWelcomeMessage(tableCode: string): ChatMessage {
  return {
    id: `bot-welcome-${tableCode}`,
    role: "bot",
    text: `أهلاً فيكم في ${RESTAURANT_FULL_NAME} · طاولة ${tableCode} ✦\nأنا أبو سليم نادلكم اليوم — بحضرلكم كل شي من قلب مطبخنا وبارنا، بتحبوا أرشّحلكم أطيب أطباقنا ولا جاي ع بالكم إشي معيّن؟`,
    timestamp: new Date().toISOString(),
    quickReplies: DEFAULT_QUICK_REPLIES,
  };
}

function normalizeText(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[.,،؟?!|()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const COLLOQUIAL_REPLACEMENTS: [RegExp, string][] = [
  [/\bجاج\b/g, "دجاج"],
  [/\bجج\b/g, "دجاج"],
  [/\bفهتيا\b/g, "فاهيتا"],
  [/\bفاهتيه\b/g, "فاهيتا"],
  [/\bفاهتيها\b/g, "فاهيتا"],
  [/\bمنءوشه\b/g, "منقوشه"],
  [/\bمنؤوشه\b/g, "منقوشه"],
  [/\bمنئوشه\b/g, "منقوشه"],
  [/\bمنوشه\b/g, "منقوشه"],
  [/\bالايه\b/g, "قلايه"],
  [/\bئلايه\b/g, "قلايه"],
  [/\bاهوه\b/g, "قهوه"],
  [/\bءهوه\b/g, "قهوه"],
  [/\bبطاطس\b/g, "بطاطا"],
  [/\bطماطم\b/g, "بندوره"],
  [/\bدوالي\b/g, "يلنجي"],
  [/\bورق عنب\b/g, "يلنجي"],
  [/\bشيشه\b/g, "ارجيله"],
  [/\bنرجيله\b/g, "ارجيله"],
  [/\bنارجيله\b/g, "ارجيله"],
  [/\bاركيله\b/g, "ارجيله"],
  [/\bترويقه\b/g, "فطور"],
  [/\bترويئه\b/g, "فطور"],
  [/\bروبيان\b/g, "جمبري"],
  [/\bقريدس\b/g, "جمبري"],
  [/\bمكرونه\b/g, "باستا"],
  [/\bمعكرونه\b/g, "باستا"],
  [/\bبتنجان\b/g, "باذنجان"],
  [/\bبدنجان\b/g, "باذنجان"],
  [/\bكبيبه\b/g, "كبه"],
  [/\bتوم\b/g, "ثوم"],
  [/\bتومه\b/g, "ثوم"],
  [/\bتوميه\b/g, "ثوم"],
  [/\bكنافه\b/g, "مدلوقه"],
  [/\bشاورمه\b/g, "شاورما"],
  [/\bسندويشه\b/g, "ساندويش"],
  [/\bساندويشه\b/g, "ساندويش"],
  [/\bسندويش\b/g, "ساندويش"],
  [/\bساندوتش\b/g, "ساندويش"],
  [/\bبلاش\b/g, "بدون"],
  [/\bمن غير\b/g, "بدون"],
  [/\bعجنب\b/g, "على جنب"],
  [/\bع جنب\b/g, "على جنب"],
  [/\bفحمه\b/g, "فحم"],
  [/\bجمره\b/g, "فحم"],
  [/\bجمر\b/g, "فحم"],
  [/\bاديش\b/g, "قديش"],
  [/\bجوعان\b/g, "مشهور"],
  [/\bبرد\b/g, "بارد"],
  [/\bمسقع\b/g, "بارد"],
];

function applyColloquialMap(normalized: string): string {
  let out = normalized;
  for (const [pattern, replacement] of COLLOQUIAL_REPLACEMENTS) {
    out = out.replace(pattern, replacement);
  }
  if (
    !out.includes("مش زاكي") &&
    !out.includes("مو زاكي") &&
    !out.includes("مش طيب")
  ) {
    out = out
      .replace(/\bزاكي\b/g, "مشهور")
      .replace(/\bطيب\b/g, "مشهور")
      .replace(/\bاطيب\b/g, "افضل");
  }
  return out.replace(/\s+/g, " ").trim();
}

const STOP_WORDS = new Set([
  "بدي",
  "بيدي",
  "بدنا",
  "ابغى",
  "عاوز",
  "عايز",
  "اريد",
  "احب",
  "هات",
  "هاتلي",
  "اعطيني",
  "عطيني",
  "جيب",
  "جيبلي",
  "جبلي",
  "نزل",
  "نزلي",
  "حط",
  "حطلي",
  "سجل",
  "سجلي",
  "سويلي",
  "اعملي",
  "زبطلي",
  "جهزلي",
  "وصيلي",
  "ابعتلي",
  "بعتلي",
  "ممكن",
  "لو",
  "سمحت",
  "بالله",
  "عليك",
  "يا",
  "زلمه",
  "معلم",
  "خوي",
  "اخوي",
  "كابتن",
  "حبيبي",
  "يعني",
  "والله",
  "هيك",
  "بصراحه",
  "شوي",
  "كمان",
  "برضه",
  "برضو",
  "تقدر",
  "بتقدر",
  "ضيف",
  "اضف",
  "اضيف",
  "زيد",
  "زيدلي",
  "مع",
  "و",
  "في",
  "من",
  "على",
  "ع",
  "عن",
  "عندكم",
  "عندكو",
  "عنا",
  "موجود",
  "موجوده",
  "متوفر",
  "متوفره",
  "بتعملوا",
  "بتعملو",
  "بتساووا",
  "بتساو",
  "بتبيعوا",
  "بتقدموا",
  "بلاقي",
  "ضل",
  "ضال",
  "ضايل",
  "لسا",
  "لسه",
  "شو",
  "ايش",
  "هل",
  "واحد",
  "وحده",
  "حبه",
  "صحن",
  "كاسه",
  "طلب",
  "اطلب",
  "منيو",
  "اشي",
  "شي",
  "حاجه",
  "لحاله",
  "لحالها",
  "بس",
  "بدون",
  "بصل",
  "بندوره",
  "مخلل",
  "ثوم",
  "سكر",
  "خفيف",
  "جنب",
  "قديش",
  "سعر",
  "سعره",
  "بكم",
  "حق",
  "حقه",
  "حقها",
  "كم",
  "مكونات",
  "وصف",
]);

function stripAl(word: string): string {
  return word.startsWith("ال") && word.length > 3 ? word.slice(2) : word;
}

function foldForFuzzy(word: string): string {
  return normalizeText(word)
    .replace(/[\s_-]+/g, "")
    .replace(/ث/g, "ت")
    .replace(/ذ/g, "د")
    .replace(/ظ/g, "ض")
    .replace(/(.)\1+/g, "$1");
}

function compactForFuzzyMatch(word: string): string {
  return foldForFuzzy(word)
    .replace(/[اويىؤئ]/g, "")
    .replace(/(.)\1+/g, "$1");
}

function damerauLevenshtein(first: string, second: string): number {
  if (first === second) return 0;
  if (!first.length) return second.length;
  if (!second.length) return first.length;

  const rows = Array.from({ length: second.length + 1 }, () =>
    Array<number>(first.length + 1).fill(0)
  );
  for (let i = 0; i <= first.length; i += 1) rows[0][i] = i;
  for (let j = 0; j <= second.length; j += 1) rows[j][0] = j;

  for (let j = 1; j <= second.length; j += 1) {
    for (let i = 1; i <= first.length; i += 1) {
      const substitution = rows[j - 1][i - 1] + (first[i - 1] === second[j - 1] ? 0 : 1);
      rows[j][i] = Math.min(
        rows[j - 1][i] + 1,
        rows[j][i - 1] + 1,
        substitution
      );
      if (
        i > 1 &&
        j > 1 &&
        first[i - 1] === second[j - 2] &&
        first[i - 2] === second[j - 1]
      ) {
        rows[j][i] = Math.min(rows[j][i], rows[j - 2][i - 2] + 1);
      }
    }
  }
  return rows[second.length][first.length];
}

function isFuzzyWordMatch(queryWord: string, itemWord: string): boolean {
  const qFolded = foldForFuzzy(queryWord);
  const iFolded = foldForFuzzy(itemWord);
  if (!qFolded || !iFolded) return false;
  if (qFolded === iFolded) return true;

  const maxLen = Math.max(qFolded.length, iFolded.length);
  const minLen = Math.min(qFolded.length, iFolded.length);
  if (minLen < 4) return false;

  const rawDist = damerauLevenshtein(qFolded, iFolded);

  // Allow 1 typo/swap on words of length 4+ (requiring same first consonant on short 4-5 letter words)
  if (rawDist === 1) {
    return maxLen >= 6 || qFolded[0] === iFolded[0];
  }

  // Allow consonant-skeleton match ONLY when consonants are identical in order (e.g. "فهتيا" -> "فاهيتا", "بتزا" -> "بيتزا")
  const qSkel = compactForFuzzyMatch(queryWord);
  const iSkel = compactForFuzzyMatch(itemWord);
  if (
    qSkel.length >= 3 &&
    iSkel.length >= 3 &&
    qSkel === iSkel &&
    qFolded[0] === iFolded[0] &&
    rawDist <= 2
  ) {
    return true;
  }

  // Allow 2 edits only on long words (8+ characters, e.g. "ساندويشات", "كابتشينو")
  return maxLen >= 8 && rawDist <= 2 && qFolded[0] === iFolded[0];
}

function tokenizeQuery(q: string): string[] {
  return q
    .split(" ")
    .map((w) => stripAl(w.trim()))
    .filter(
      (w) => w.length >= 2 && !STOP_WORDS.has(w) && !STOP_WORDS.has(`ال${w}`)
    );
}

function extractOrderNotes(rawText: string): string | undefined {
  const q = applyColloquialMap(normalizeText(rawText));
  const notes: string[] = [];

  if (q.includes("بدون بصل")) notes.push("بدون بصل");
  if (q.includes("بدون بندوره")) notes.push("بدون بندورة");
  if (q.includes("بدون مخلل")) notes.push("بدون مخلل");
  if (q.includes("بدون ثوم")) notes.push("بدون ثوم");
  if (q.includes("بدون فلفل")) notes.push("بدون فلفل");
  if (q.includes("بدون جبن")) notes.push("بدون جبنة");
  if (q.includes("بدون سكر")) notes.push("بدون سكر");
  if (q.includes("سكر خفيف")) notes.push("سكر خفيف");
  if (q.includes("صوص ع جنب") || q.includes("صوص على جنب")) {
    notes.push("الصوص على جنب");
  }
  if (q.includes("كريما وجبن") || q.includes("جبنه زياده")) {
    notes.push("إضافة كريما وجبنة (+10 ₪)");
  }
  if (q.includes("حار") || q.includes("سبايسي")) notes.push("حار");

  if (q.includes("ميديم رير") || q.includes("medium rare")) {
    notes.push("درجة الاستواء: ميديم رير");
  } else if (q.includes("ميديم ويل") || q.includes("medium well")) {
    notes.push("درجة الاستواء: ميديم ويل");
  } else if (
    q.includes("ميديم") ||
    q.includes("medium") ||
    q.includes("وسط")
  ) {
    notes.push("درجة الاستواء: ميديم");
  } else if (
    q.includes("ويل دن") ||
    q.includes("well done") ||
    q.includes("ناضج") ||
    q.includes("مستوي منيح")
  ) {
    notes.push("درجة الاستواء: ويل دن");
  }

  if (q.includes("دارك")) notes.push("دارك");
  if (q.includes("وايت") && q.includes("موكا")) notes.push("وايت");
  if (q.includes("بطاطا حلوه")) notes.push("بطاطا حلوة");
  if (q.includes("بيكان")) notes.push("بيكان");
  if (q.includes("قرفه")) notes.push("قرفة");
  if (q.includes("كندر")) notes.push("كندر");
  if (q.includes("لوتس")) notes.push("لوتس");
  if (q.includes("بستاشيو") || q.includes("فستق")) notes.push("بستاشيو");
  if (q.includes("فيريرو")) notes.push("فيريرو");
  if (q.includes("حشوه دبي") || q.includes("دبي")) notes.push("حشوة دبي");
  if (q.includes("اوريو")) notes.push("أوريو");
  if (q.includes("مشوي") && !q.includes("دجاج مشوي")) notes.push("مشوي");
  if (q.includes("مقلي") && !q.includes("كبه") && !q.includes("فطر")) {
    notes.push("مقلي");
  }

  return notes.length > 0 ? Array.from(new Set(notes)).join("، ") : undefined;
}

function isInfoMissing(desc: string): boolean {
  const norm = normalizeText(desc);
  return norm.includes("اسال المطعم");
}

function scoreItemMatch(item: MenuItem, q: string, tokens: string[]): number {
  const nameNorm = normalizeText(item.name);
  const nameNoAl = nameNorm.split(" ").map(stripAl).join(" ");
  const enNorm = item.nameEn ? normalizeText(item.nameEn) : "";
  const qNoAl = q.split(" ").map(stripAl).join(" ");

  if (q === nameNorm || qNoAl === nameNoAl || (enNorm && q === enNorm)) {
    return 100;
  }

  if (nameNorm.length >= 4 && (q.includes(nameNorm) || qNoAl.includes(nameNoAl))) {
    return 80 + Math.min(18, nameNoAl.length);
  }
  if (enNorm.length >= 4 && q.includes(enNorm)) {
    return 82;
  }

  const qWords = tokens.filter((word) => word.length >= 3);
  const nameWords = nameNoAl.split(" ").filter((word) => word.length >= 3);
  if (qWords.length > 0 && nameWords.length > 0) {
    const fullyFuzzy =
      qWords.length === nameWords.length &&
      qWords.every((queryWord, index) =>
        isFuzzyWordMatch(queryWord, nameWords[index])
      );
    if (fullyFuzzy) return 88;

    const qJoined = foldForFuzzy(tokens.join(""));
    const nameJoined = foldForFuzzy(nameNoAl.replace(/\s+/g, ""));
    if (qJoined.length >= 5 && nameJoined.length >= 5) {
      if (qJoined === nameJoined) return 92;
      if (
        compactForFuzzyMatch(qJoined) === compactForFuzzyMatch(nameJoined) &&
        compactForFuzzyMatch(qJoined).length >= 4
      ) {
        return 88;
      }
      if (damerauLevenshtein(qJoined, nameJoined) <= (nameJoined.length >= 9 ? 2 : 1)) {
        return 86;
      }
    }
  }

  if (tokens.length === 0) return 0;

  const itemWords = nameNoAl.split(" ").filter((w) => w.length >= 2);
  const enWords = enNorm.split(" ").filter((w) => w.length >= 2);
  let exactWords = 0;
  let fuzzyWords = 0;

  for (const tok of tokens) {
    if (
      itemWords.some((iw) => iw === tok || (tok.length >= 4 && iw.includes(tok))) ||
      enWords.some((ew) => ew === tok)
    ) {
      exactWords += 1;
    } else if (itemWords.some((iw) => isFuzzyWordMatch(tok, iw))) {
      fuzzyWords += 1;
    }
  }

  const matchedWords = exactWords + fuzzyWords;
  if (matchedWords === 0) return 0;

  // Give exact word matches >= 68, while pure-fuzzy matches stay at <= 62 so exact dish/ingredient hits always take priority
  if (matchedWords === tokens.length) {
    const base = exactWords === tokens.length ? 68 : 60;
    return base + exactWords * 2 - Math.max(0, itemWords.length - matchedWords) * 4;
  }

  if (matchedWords >= 2) {
    return 35 + matchedWords * 6 + exactWords * 2;
  }

  return exactWords > 0 ? 22 : 16;
}

const CATEGORY_ALIASES: { category: string; keywords: string[] }[] = [
  { category: "الافطارات", keywords: ["افطار", "فطور", "فطوره", "breakfast"] },
  { category: "القلايات", keywords: ["قلايه", "قلايات", "شكشوكه", "اومليت"] },
  { category: "صاجيات", keywords: ["صاجيه", "صاجيات", "صواني", "كفته"] },
  { category: "طابون البارون", keywords: ["طابون", "منقوشه", "مناقيش", "صفيحه", "فوكاتشا", "معجنات", "فطاير"] },
  { category: "بيتزا البارون", keywords: ["بيتزا", "pizza"] },
  { category: "ساندويشات دجاج", keywords: ["ساندويش دجاج", "ساندويشات دجاج", "سندويشات", "طعجه"] },
  { category: "ساندويشات اللحوم", keywords: ["ساندويشات لحوم", "ساندويش لحم", "برجر", "burger"] },
  { category: "المقبلات الساخنة", keywords: ["مقبلات ساخنه", "مقبلات سخنه", "تغميس", "اصابع"] },
  { category: "مقبلات باردة", keywords: ["مقبلات بارده", "حمص", "متبل", "يلنجي"] },
  { category: "سلطات البارون", keywords: ["سلطه", "سلطات", "salad", "خفيف", "دايت", "صحي", "رجيم"] },
  { category: "الوجبات الرئيسية", keywords: ["وجبات رئيسيه", "وجبه", "رئيسيه"] },
  { category: "وجبات اللحوم", keywords: ["وجبات لحوم", "ستيك", "steak", "منسف", "خاروف", "قدره"] },
  { category: "من إيطاليا", keywords: ["ايطاليا", "باستا", "معكرونه", "مكرونه", "فيتوتشيني", "لازانيا", "سباغيتي", "رافيولي", "pasta"] },
  { category: "الأسماك", keywords: ["اسماك", "سمك", "بحري", "جمبري", "سالمون", "كلماري", "دنيس", "seafood"] },
  { category: "مكس جريل", keywords: ["مكس جريل", "مشاوي", "شقف", "ريش", "فحم", "كباب", "عرايس", "grill"] },
  { category: "الحلويات", keywords: ["حلويات", "حلو", "حلي", "كيك", "تشيز كيك", "dessert"] },
  { category: "المشروبات الساخنة", keywords: ["مشروبات ساخنه", "مشروب ساخن", "سخن", "دافي", "قهوه", "شاي", "كابتشينو", "لاتيه ساخن", "coffee"] },
  { category: "عصائر فرش", keywords: ["عصائر فرش", "عصير فرش", "عصير طازج", "ليموناضه", "كركديه"] },
  { category: "عصائر طبيعية", keywords: ["عصائر طبيعيه", "عصير طبيعي", "عصير"] },
  { category: "كوكتيل البارون", keywords: ["كوكتيل"] },
  { category: "موهيتو البارون", keywords: ["موهيتو", "mojito"] },
  { category: "ميلك شيك", keywords: ["ميلك شيك", "milkshake", "شيك", "بوظه", "ايس كريم"] },
  { category: "ماتشا البارون", keywords: ["ماتشا", "matcha"] },
  { category: "مزيج الآيسات الفاخر", keywords: ["ايس", "مثلج", "بارد", "iced", "ايسات"] },
  { category: "فرابيه", keywords: ["فرابيه", "frappe"] },
  { category: "Velvet Magic", keywords: ["فيلفيت", "velvet"] },
  { category: "Healthy Drinks", keywords: ["healthy", "مشروب صحي", "جرين جوس", "ريد جوس"] },
  { category: "الأراجيل الكلاسيكية", keywords: ["اراجيل كلاسيك", "ارجيله", "اراجيل", "معسل"] },
  { category: "خلطات البارون", keywords: ["خلطات البارون", "خلطه ارجيله"] },
  { category: "أرجيلة البارون الخاصة", keywords: ["ارجيله البارون"] },
];

function findMatchingCategories(q: string, tokens: string[] = []): string[] {
  const matched: string[] = [];
  for (const entry of CATEGORY_ALIASES) {
    const directHit = entry.keywords.some((kw) => q.includes(normalizeText(kw)));
    const fuzzyHit =
      !directHit &&
      tokens.some((tok) =>
        tok.length >= 4 &&
        entry.keywords.some((kw) => {
          const kwNorm = normalizeText(kw);
          return !kwNorm.includes(" ") && kwNorm.length >= 4 && isFuzzyWordMatch(tok, kwNorm);
        })
      );
    if (directHit || fuzzyHit) {
      matched.push(entry.category);
    }
  }
  return matched;
}

interface DrinkPairingRecommendation {
  drinks: MenuItem[];
  pitch: string;
  quickReplies: string[];
}

function getCoOrderedDrinks(
  orders: Order[],
  menu: MenuItem[],
  orderedItem: MenuItem
): MenuItem[] {
  const barAvailable = menu.filter((m) => m.station === "bar" && m.available);
  if (orders.length === 0 || barAvailable.length === 0) return [];

  const menuById = new Map(menu.map((m) => [m.id, m]));
  const barById = new Map(barAvailable.map((m) => [m.id, m]));
  const scores = new Map<string, number>();

  for (const order of orders) {
    const hasExactDish = order.items.some(
      (oi) => oi.menuItemId === orderedItem.id
    );
    const hasSameCategory = order.items.some(
      (oi) => menuById.get(oi.menuItemId)?.category === orderedItem.category
    );

    if (!hasExactDish && !hasSameCategory) continue;

    // Prioritize drinks ordered alongside the exact same dish over same category
    const weight = hasExactDish ? 3 : 1;
    for (const oi of order.items) {
      if (oi.station !== "bar") continue;
      if (!barById.has(oi.menuItemId)) continue;
      scores.set(
        oi.menuItemId,
        (scores.get(oi.menuItemId) ?? 0) + weight * Math.max(1, oi.quantity)
      );
    }
  }

  return Array.from(scores.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => barById.get(id)!)
    .filter(Boolean);
}

function pickAvailableDrinksByNames(
  barAvailable: MenuItem[],
  preferredNames: string[],
  coOrderedFirst: MenuItem[] = []
): MenuItem[] {
  const picked: MenuItem[] = [];
  const seenIds = new Set<string>();

  for (const drink of coOrderedFirst) {
    if (picked.length >= 3) break;
    if (!seenIds.has(drink.id) && drink.available) {
      seenIds.add(drink.id);
      picked.push(drink);
    }
  }

  for (const name of preferredNames) {
    if (picked.length >= 3) break;
    const match = barAvailable.find(
      (m) => !seenIds.has(m.id) && m.name.includes(name)
    );
    if (match) {
      seenIds.add(match.id);
      picked.push(match);
    }
  }

  for (const fallbackName of ["ليمون ونعنع", "موهيتو صودا", "كلاسيك موهيتو نعنع", "شاي أسود"]) {
    if (picked.length >= 3) break;
    const match = barAvailable.find(
      (m) => !seenIds.has(m.id) && m.name.includes(fallbackName)
    );
    if (match) {
      seenIds.add(match.id);
      picked.push(match);
    }
  }

  return picked.slice(0, 3);
}

function buildFoodDrinkPairing(
  menu: MenuItem[],
  orderedItem: MenuItem,
  orders: Order[] = []
): DrinkPairingRecommendation {
  const barAvailable = menu.filter((m) => m.station === "bar" && m.available);
  const customCola = barAvailable.find(
    (m) => m.name.includes("كولا") || m.name.includes("بيبسي")
  );
  const colaPrefix = customCola ? [customCola.name] : [];

  let preferredNames: string[];
  let contextPhrase: string;
  let emoji = "🍹";

  if (
    orderedItem.category === "مكس جريل" ||
    orderedItem.category === "وجبات اللحوم" ||
    orderedItem.category === "مقبلات باردة" ||
    orderedItem.name.includes("منسف") ||
    orderedItem.name.includes("قدرة") ||
    orderedItem.name.includes("كباب") ||
    orderedItem.name.includes("شقف")
  ) {
    preferredNames = [...colaPrefix, "لبن عيران", "ليمون ونعنع", "موهيتو صودا"];
    contextPhrase = "مع المشاوي واللحوم";
    emoji = "🥛🍋";
  } else if (orderedItem.category === "الأسماك") {
    preferredNames = ["ليمون ونعنع", "ليموناضة", "كلاسيك موهيتو نعنع"];
    contextPhrase = "مع المأكولات البحرية";
    emoji = "🍋";
  } else if (orderedItem.category === "سلطات البارون" || orderedItem.healthy) {
    preferredNames = ["جرين جوس", "ريد جوس", "رمان"];
    contextPhrase = "مع الخيارات الصحية والخفيفة";
    emoji = "🥬";
  } else if (
    orderedItem.category === "الافطارات" ||
    orderedItem.category === "القلايات" ||
    orderedItem.category === "صاجيات" ||
    orderedItem.category === "طابون البارون"
  ) {
    if (orderedItem.name.includes("إفطار فلسطيني")) {
      preferredNames = ["برتقال", "كابتشينو", "ليمون ونعنع"];
    } else if (orderedItem.name.includes("إفطار البارون")) {
      preferredNames = ["شاي أسود", "كابتشينو", "قهوة عربية"];
    } else {
      preferredNames = ["شاي أسود", "برتقال", "كابتشينو"];
    }
    contextPhrase = "مع الفطور والمعجنات";
    emoji = "☕🍊";
  } else if (orderedItem.category === "الحلويات") {
    preferredNames = ["قهوة عربية", "كابتشينو", "آيس سبانش لاتيه"];
    contextPhrase = "مع الحلويات";
    emoji = "☕";
  } else if (orderedItem.itemType === "أراجيل") {
    preferredNames = ["شاي أسود", "ليمون ونعنع", "آيس أمريكانو"];
    contextPhrase = "مع الأرجيلة";
    emoji = "☕🍋";
  } else if (
    orderedItem.category === "ساندويشات دجاج" ||
    orderedItem.category === "ساندويشات اللحوم" ||
    orderedItem.category === "بيتزا البارون" ||
    orderedItem.category === "المقبلات الساخنة"
  ) {
    preferredNames = [...colaPrefix, "موهيتو صودا", "ليمون ونعنع", "كلاسيك موهيتو نعنع"];
    contextPhrase = "مع الساندويشات والوجبات السريعة";
    emoji = "🥤🍋";
  } else {
    preferredNames = [...colaPrefix, "كلاسيك موهيتو نعنع", "موهيتو صودا", "فراولة ليموناضة"];
    contextPhrase = "مع الوجبات الرئيسية والباستا";
    emoji = "🍹";
  }

  const coOrdered = getCoOrderedDrinks(orders, menu, orderedItem);
  const drinks = pickAvailableDrinksByNames(barAvailable, preferredNames, coOrdered);
  const firstDrink = drinks[0];
  const secondDrink = drinks[1];
  const hasRealHistoryMatch = coOrdered.length > 0;

  let pitch = "بتحبوا تشربوا إشي مع الطلب؟";
  if (firstDrink && secondDrink) {
    pitch = hasRealHistoryMatch
      ? `بحسب طلبات ضيوفنا، أكثر مشروبات بطلبوها ${contextPhrase} مع «${orderedItem.name}» هي «${firstDrink.name}» (${firstDrink.price} ${CURRENCY_LABEL}) أو «${secondDrink.name}» (${secondDrink.price} ${CURRENCY_LABEL}) — بتحبوا تطلبوا واحد؟ ${emoji}`
      : `إذا بتحبوا، أكثر مشروبات بطلبوها ضيوفنا ${contextPhrase} هي «${firstDrink.name}» (${firstDrink.price} ${CURRENCY_LABEL}) أو «${secondDrink.name}» (${secondDrink.price} ${CURRENCY_LABEL}) — جداً مناسبين مع «${orderedItem.name}»، بتحبوا تطلبوا واحد؟ ${emoji}`;
  } else if (firstDrink) {
    pitch = hasRealHistoryMatch
      ? `بحسب طلبات ضيوفنا، أكثر مشروب بطلبوه ${contextPhrase} مع «${orderedItem.name}» هو «${firstDrink.name}» (${firstDrink.price} ${CURRENCY_LABEL}) — بتحبوا تطلبوه؟ ${emoji}`
      : `إذا بتحبوا، أكثر مشروب بطلبوه ضيوفنا ${contextPhrase} هو «${firstDrink.name}» (${firstDrink.price} ${CURRENCY_LABEL}) — جداً مناسب مع «${orderedItem.name}»، بتحبوا تطلبوه؟ ${emoji}`;
  }

  const isSteak = orderedItem.options?.includes("درجة الاستواء");
  const drinkQuickReplies = drinks.slice(0, 2).map((d) => `ضيف ${d.name}`);
  const quickReplies = isSteak
    ? ["ميديم", "ويل دن", ...drinkQuickReplies.slice(0, 1), "لا شكراً، بس الأكل"]
    : [...drinkQuickReplies, "لا شكراً، بس الأكل", "اعتماد الطلب ✓"];

  return { drinks, pitch, quickReplies };
}

export function buildPairingFollowUpMessage(
  menu: MenuItem[],
  addedItem: MenuItem,
  currentCart: OrderItem[] = [],
  orders: Order[] = []
): ChatMessage | null {
  if (
    !addedItem.available ||
    addedItem.needsPriceCheck ||
    addedItem.itemType === "مشروبات"
  ) {
    return null;
  }

  const hasDrinkInCart = currentCart.some((c) => c.station === "bar");
  if (hasDrinkInCart) {
    return null;
  }

  const pairing = buildFoodDrinkPairing(menu, addedItem, orders);
  if (pairing.drinks.length === 0) return null;

  return {
    id: `bot-pairing-${Date.now()}`,
    role: "bot",
    text: `ذوقكم رائع! ضفتلكم «${addedItem.name}» (${addedItem.price} ${CURRENCY_LABEL}) للسلة ✓\n${pairing.pitch}`,
    timestamp: new Date().toISOString(),
    suggestedItems: pairing.drinks,
    quickReplies: pairing.quickReplies,
  };
}

function hasExactWordOrPhraseHit(item: MenuItem, tokens: string[]): boolean {
  if (tokens.length === 0) return false;
  const hay = normalizeText(`${item.name} ${item.description} ${item.options ?? ""}`);
  const hayWords = new Set(hay.split(" ").map(stripAl).filter((w) => w.length >= 2));
  return tokens.every(
    (t) => hayWords.has(t) || (t.length >= 4 && hay.includes(t))
  );
}

function scoreVoiceHypothesis(transcript: string, menu: MenuItem[]): number {
  const rawNorm = normalizeText(transcript);
  if (!rawNorm) return -1;
  const q = applyColloquialMap(rawNorm);
  const tokens = tokenizeQuery(q);

  let bestExactScore = 0;
  for (const item of menu) {
    const nameNorm = normalizeText(item.name);
    const nameNoAl = nameNorm.split(" ").map(stripAl).join(" ");
    const enNorm = item.nameEn ? normalizeText(item.nameEn) : "";
    const qNoAl = q.split(" ").map(stripAl).join(" ");

    if (q === nameNorm || qNoAl === nameNoAl || (enNorm && q === enNorm)) {
      bestExactScore = Math.max(bestExactScore, 100);
    } else if (nameNorm.length >= 4 && (q.includes(nameNorm) || qNoAl.includes(nameNoAl))) {
      bestExactScore = Math.max(bestExactScore, 88);
    } else if (tokens.length > 0 && hasExactWordOrPhraseHit(item, tokens)) {
      bestExactScore = Math.max(bestExactScore, 78);
    }
  }

  if (findMatchingCategories(q, tokens).length > 0) {
    bestExactScore = Math.max(bestExactScore, 75);
  }
  if (
    q.includes("فحم") ||
    q.includes("حساب") ||
    q.includes("فاتوره") ||
    q.includes("مشهور") ||
    q.includes("موجود") ||
    q.includes("اكد الطلب")
  ) {
    bestExactScore = Math.max(bestExactScore, 75);
  }
  return bestExactScore;
}

export function pickBestVoiceTranscript(
  alternatives: string[],
  menu: MenuItem[]
): string {
  const cleaned = alternatives.map((a) => a.trim()).filter(Boolean);
  if (cleaned.length <= 1) return cleaned[0] ?? "";

  const primary = cleaned[0];
  const primaryScore = scoreVoiceHypothesis(primary, menu);
  // Keep the browser's primary acoustic transcript if it already matches any exact menu item, ingredient, or intent
  if (primaryScore >= 75) {
    return primary;
  }

  let bestText = primary;
  let bestScore = primaryScore;

  for (let i = 1; i < cleaned.length; i += 1) {
    const score = scoreVoiceHypothesis(cleaned[i], menu);
    if (score >= 75 && score > bestScore + 5) {
      bestScore = score;
      bestText = cleaned[i];
    }
  }
  return bestText;
}

export function generateBotReply(
  userText: string,
  menu: MenuItem[],
  tableCode: string,
  history: ChatMessage[] = [],
  currentCart: OrderItem[] = [],
  orders: Order[] = [],
  voiceAlternatives: string[] = []
): ChatMessage {
  const chosenText =
    voiceAlternatives.length > 1
      ? pickBestVoiceTranscript([userText, ...voiceAlternatives], menu)
      : userText;
  const rawNorm = normalizeText(chosenText);
  const q = applyColloquialMap(rawNorm);
  const availableItems = menu.filter((item) => item.available);
  const notes = extractOrderNotes(chosenText);

  // 0. Greetings & Colloquial Thanks
  if (
    q === "مرحبا" ||
    q === "اهلا" ||
    q === "اهلين" ||
    q === "السلام عليكم" ||
    q === "سلام عليكم" ||
    q === "صباح الخير" ||
    q === "مساء الخير" ||
    q.includes("يسعد مساك") ||
    q.includes("يسعد صباحك") ||
    q.includes("يعطيك العافيه") ||
    q === "هلا" ||
    q === "يا هلا" ||
    q === "هاي"
  ) {
    return {
      id: `bot-${Date.now()}`,
      role: "bot",
      text: `يا مية أهلاً وسهلاً فيكم بـ ${RESTAURANT_FULL_NAME} ✦ أنا أبو سليم نادلكم اليوم، تفضلوا احكولي شو بتحبوا نجهزلكم؟`,
      timestamp: new Date().toISOString(),
      quickReplies: DEFAULT_QUICK_REPLIES,
    };
  }

  if (q === "شكرا" || q === "يسلمو" || q === "مشكور" || q.includes("يسلموا")) {
    return {
      id: `bot-${Date.now()}`,
      role: "bot",
      text: "ولو، صحتين وهناء! أنا هون تحت أمركم بأي وقت ✦",
      timestamp: new Date().toISOString(),
      quickReplies: ["شو المشهور؟", "بدي مشروب بارد"],
    };
  }

  // 1. Order Confirmation Intent
  if (
    q.includes("اكد الطلب") ||
    q.includes("تاكيد الطلب") ||
    q.includes("اعتماد الطلب") ||
    q.includes("ابعت الطلب") ||
    q.includes("ارسل الطلب") ||
    q.includes("خلصنا") ||
    q === "خلص" ||
    q === "اكد"
  ) {
    return {
      id: `bot-${Date.now()}`,
      role: "bot",
      text: "تمام، طلبكم جاهز للإرسال إلى الكابتن للموافقة. لن يصل للمطبخ أو البار أو الأرجيلة إلا بعد موافقته ✦",
      timestamp: new Date().toISOString(),
      confirmOrderIntent: true,
    };
  }

  // 1b. Polite decline to drink/dessert upsell ("لا شكراً، بس الأكل" / "ما بدي مشروب")
  if (
    q.includes("لا شكرا") ||
    q.includes("بس الاكل") ||
    q.includes("ما بدي مشروب") ||
    q.includes("بدون مشروب") ||
    q === "لا" ||
    q === "لأ"
  ) {
    return {
      id: `bot-${Date.now()}`,
      role: "bot",
      text: "ولا يهمّكم! طلبكم جاهز ومحفوظ بالسلة ✦ بتحبوا تضيفوا إشي تاني، ولا نعتمد الطلب الآن؟",
      timestamp: new Date().toISOString(),
      quickReplies: ["اعتماد الطلب ✓", "شو عندكم حلويات؟", "شو المشهور؟"],
    };
  }

  // 2a. Post-Meal Customer Issue Reports (delay, taste, missing items, cold food)
  const reportTags: string[] = [];
  if (
    /\bطول\b/.test(q) ||
    q.includes("طولت") ||
    q.includes("تاخر") ||
    q.includes("اتأخر") ||
    q.includes("اتاخرت") ||
    q.includes("بطيء") ||
    q.includes("وين الاكل") ||
    q.includes("وين الطلب")
  ) {
    reportTags.push("الطلب طوّل / تأخر");
  }
  if (
    q.includes("ناقص") ||
    q.includes("نقص") ||
    q.includes("نسيتو") ||
    q.includes("نسيتوا") ||
    q.includes("ما وصل") ||
    q.includes("ما اجا")
  ) {
    reportTags.push("ناقص إشي بالطلب");
  }
  if (
    rawNorm.includes("مش زاكي") ||
    rawNorm.includes("مو زاكي") ||
    rawNorm.includes("مش طيب") ||
    rawNorm.includes("مش عاجب") ||
    rawNorm.includes("ما عجب") ||
    q.includes("مش عاجب") ||
    q.includes("ما عجب") ||
    q.includes("مالح") ||
    q.includes("محروق") ||
    q.includes("مش مستوي") ||
    q.includes("زفر") ||
    q.includes("طعمه مش")
  ) {
    reportTags.push("الأكل مش عاجبني");
  }
  if (
    (rawNorm.includes("بارد") || rawNorm.includes("بارده")) &&
    !q.includes("مشروب") &&
    !q.includes("عصير") &&
    !q.includes("ايس") &&
    !q.includes("موهيتو") &&
    !q.includes("سلطه") &&
    !q.includes("مقبلات")
  ) {
    reportTags.push("الأكل وصل بارد");
  }

  if (reportTags.length > 0) {
    const tagSummary = reportTags.join("، ");
    return {
      id: `bot-${Date.now()}`,
      role: "bot",
      text: `نعتذر جداً منكم في ${RESTAURANT_FULL_NAME} ✦ وصل بلاغكم فوراً للإدارة والكابتن بخصوص (${tagSummary}) على طاولة ${tableCode}، ورح نتابع الموضوع حالاً لنرضيكم.`,
      timestamp: new Date().toISOString(),
      serviceTag: `بلاغ طاولة ${tableCode} للإدارة: ${tagSummary}`,
      issueReport: {
        tags: reportTags,
        summary: tagSummary,
      },
      quickReplies: ["أرسل تقييم مفصّل ⭐", "بدي صوص إضافي", "شو المشهور؟"],
    };
  }

  if (
    q.includes("بدي اقيم") ||
    q.includes("اقيم الاكل") ||
    q.includes("ارسل تقييم") ||
    q.includes("تقرير بعد الاكل") ||
    q.includes("عندي ملاحظه") ||
    q.includes("عندي شكوي")
  ) {
    return {
      id: `bot-${Date.now()}`,
      role: "bot",
      text: `أكيد، رأيكم وملاحظاتكم بتهمّنا جداً في ${RESTAURANT_FULL_NAME} ✦ تقدروا تختاروا النجوم وتحددوا أي ملاحظة (مثل تأخير أو نقص بالطلب أو رأيكم بالطعم) لتصل للإدارة فوراً:`,
      timestamp: new Date().toISOString(),
      requestFeedbackForOrderId: `chat-report-${tableCode}`,
    };
  }

  // 2. Service Requests (Charcoal / Shisha Service -> live to /shisha)
  if (
    q.includes("فحم") ||
    q.includes("جمر") ||
    q.includes("راس") ||
    q.includes("تبديل معسل") ||
    q.includes("بربيش") ||
    (q.includes("تبديل") && q.includes("ارجيله"))
  ) {
    const label =
      q.includes("راس") || q.includes("معسل")
        ? "تغيير راس الأرجيلة"
        : q.includes("بربيش")
          ? "بربيش أرجيلة جديد"
          : "تبديل فحم للأرجيلة";
    return {
      id: `bot-${Date.now()}`,
      role: "bot",
      text: `أكيد، ولا يهمّكم! بعتنا تنبيه فوري لشاشة الأرجيلة والفحم (${label}) على طاولة ${tableCode}، وخلال لحظات بكون عندكم 🔥💨`,
      timestamp: new Date().toISOString(),
      serviceTag: `شاشة الأرجيلة والفحم · ${label} (طاولة ${tableCode})`,
      charcoalRequest: {
        label,
        notes: userText.trim(),
      },
      quickReplies: ["بدي مشروب بارد", "تمام، أكّد الطلب ✓"],
    };
  }

  if (q.includes("حساب") || q.includes("فاتوره") || q.includes("شيك")) {
    return {
      id: `bot-${Date.now()}`,
      role: "bot",
      text: `حاضرين! أبلغنا الكابتن بإحضار الفاتورة لطاولة ${tableCode} خلال لحظات ✦`,
      timestamp: new Date().toISOString(),
      serviceTag: `خدمة الطاولة · طلب الفاتورة (طاولة ${tableCode})`,
      quickReplies: ["شو عندكم حلويات؟", "قهوة عربية"],
    };
  }

  if (
    q.includes("صوص") ||
    q.includes("منديل") ||
    q.includes("مناديل") ||
    q.includes("كاسه مي") ||
    q === "مي" ||
    q.includes("ماء")
  ) {
    return {
      id: `bot-${Date.now()}`,
      role: "bot",
      text: `من عيوني! وصلت ملاحظتكم لفريق الضيافة لطاولة ${tableCode} وسيكون عندكم فوراً.`,
      timestamp: new Date().toISOString(),
      serviceTag: `خدمة الطاولة · طلب ضيافة للطاولة ${tableCode}`,
      quickReplies: ["تمام، أكّد الطلب ✓", "بدي مشروب بارد"],
    };
  }

  if (q.includes("عيد ميلاد")) {
    const bdayItems = availableItems.filter((m) => m.name.includes("عيد ميلاد"));
    return {
      id: `bot-${Date.now()}`,
      role: "bot",
      text: "كل عام وأنتم بخير مقدماً 🎉 عنا باقتين للاحتفال بعيد الميلاد في قصر البارون (تشمل قطعة الكيك):",
      timestamp: new Date().toISOString(),
      suggestedItems: bdayItems,
      quickReplies: ["بدي خدمة عيد ميلاد", "بدي عيد ميلاد البارون"],
    };
  }

  // 2b. Allergy / Tax inquiries
  if (q.includes("حساسيه") || q.includes("مكسرات") || q.includes("جلوتين") || q.includes("الرجي")) {
    return {
      id: `bot-${Date.now()}`,
      role: "bot",
      text: "مهم جداً سلامتكم ✦ نقدر نبحث لكم عن مكونات كل صنف مذكور بالمنيو (مثل المكسرات أو المأكولات البحرية أو الأجبان)، وبالنسبة للأصناف التي مكوناتها غير مفصّلة بالمنيو أو حساسية الجلوتين نؤكد لكم مباشرة مع الشيف قبل تحضير الطلب.",
      timestamp: new Date().toISOString(),
      quickReplies: ["خيارات صحية", "سلطة عربية", "شو مكونات صاجية حلومي؟"],
    };
  }

  if (q.includes("ضريبه") || q.includes("رسوم خدمه")) {
    return {
      id: `bot-${Date.now()}`,
      role: "bot",
      text: `الأسعار المعروضة هي الأسعار بالشيكل (${CURRENCY_LABEL}) كما وردت في المنيو المطبوع لقصر البارون، وللتأكد من تفاصيل الضريبة أو رسوم الخدمة تقدر تسأل الكابتن مباشرة ✦`,
      timestamp: new Date().toISOString(),
      quickReplies: ["شو المشهور؟", "اعتماد الطلب ✓"],
    };
  }

  // 3. Budget Filter
  const budgetMatch = q.match(/(?:اقل من|ارخص من|تحت|ميزانيه)\s*(\d+)/);
  if (budgetMatch) {
    const maxPrice = Number(budgetMatch[1]);
    const isDrinkReq = q.includes("مشروب") || q.includes("عصير") || q.includes("قهوه");
    const isDessertReq = q.includes("حلو") || q.includes("كيك");
    const filtered = availableItems.filter((m) => {
      if (m.needsPriceCheck || m.price <= 0 || m.price > maxPrice) return false;
      if (isDrinkReq) return m.itemType === "مشروبات";
      if (isDessertReq) return m.itemType === "حلويات";
      return m.itemType === "أكل";
    });
    const picks = filtered.slice(0, 5);
    return {
      id: `bot-${Date.now()}`,
      role: "bot",
      text:
        picks.length > 0
          ? `آه، هاي خيارات مميزة بسعر ${maxPrice} ${CURRENCY_LABEL} أو أقل (متوفر عندنا ${filtered.length} صنف ضمن هالميزانية):`
          : `لأ، ما لقيت أصناف بسعر ${maxPrice} ${CURRENCY_LABEL} أو أقل في هذا القسم — تقدر ترفع الميزانية أو تتصفح المنيو.`,
      timestamp: new Date().toISOString(),
      suggestedItems: picks,
      quickReplies: ["شو المشهور؟", "بدي مشروب بارد"],
    };
  }

  // 4. Contextual Short Affirmative ("آه", "نعم", "تمام", "جيبلي منه")
  const lastBot = [...history].reverse().find((m) => m.role === "bot");
  if (
    q === "اه" ||
    q === "ايوه" ||
    q === "نعم" ||
    q === "تمام" ||
    q === "ماشي" ||
    q === "حاضر" ||
    q === "اكيد" ||
    q === "اوك" ||
    q === "اوكي" ||
    q === "يا ريت" ||
    q === "بليز" ||
    q === "اه بدي" ||
    q === "نعم بدي" ||
    q.includes("جيبلي منه") ||
    q.includes("حطلي منه") ||
    q.includes("بدي ياه") ||
    q.includes("بدي ياها") ||
    q.includes("ضيفه") ||
    q.includes("ضيفها")
  ) {
    const suggested = lastBot?.suggestedItems?.[0];
    if (suggested && suggested.available && !suggested.needsPriceCheck) {
      const pairingAfterAdd =
        suggested.itemType !== "مشروبات" &&
        !currentCart.some((c) => c.station === "bar")
          ? buildFoodDrinkPairing(menu, suggested, orders)
          : null;

      if (pairingAfterAdd && pairingAfterAdd.drinks.length > 0) {
        return {
          id: `bot-${Date.now()}`,
          role: "bot",
          text: `تم! ضفتلكم «${suggested.name}» (${suggested.price} ${CURRENCY_LABEL}) على طلبكم ✓\n${pairingAfterAdd.pitch}`,
          timestamp: new Date().toISOString(),
          cartActions: [{ type: "add", item: suggested, quantity: 1 }],
          suggestedItems: pairingAfterAdd.drinks,
          quickReplies: pairingAfterAdd.quickReplies,
        };
      }

      return {
        id: `bot-${Date.now()}`,
        role: "bot",
        text: `تم! ضفتلكم «${suggested.name}» (${suggested.price} ${CURRENCY_LABEL}) على طلبكم ✓\nتحبوا تضيفوا إشي تاني، ولا نعتمد الطلب الآن؟`,
        timestamp: new Date().toISOString(),
        cartActions: [{ type: "add", item: suggested, quantity: 1 }],
        quickReplies: ["اعتماد الطلب ✓", "شو عندكم حلويات؟"],
      };
    }
  }

  // 5. Availability / Yes-No Colloquial Check ("موجود فلافل؟", "في منسف؟", "عندكم سوشي؟")
  const tokens = tokenizeQuery(q);
  const scored = menu
    .map((item) => ({ item, score: scoreItemMatch(item, q, tokens) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  const top = scored[0];
  const strongMatches = scored.filter((s) => s.score >= 55);

  const hasOrderVerb =
    q.startsWith("بدي") ||
    q.startsWith("بيدي") ||
    q.startsWith("بدنا") ||
    q.startsWith("هات") ||
    q.startsWith("جيب") ||
    q.startsWith("جبلي") ||
    q.startsWith("اعطيني") ||
    q.startsWith("عطيني") ||
    q.startsWith("حطلي") ||
    q.startsWith("سجلي") ||
    q.startsWith("سويلي") ||
    q.startsWith("اعملي") ||
    q.includes("اضف") ||
    q.includes("ضيف");

  const isAvailabilityCheck =
    !hasOrderVerb &&
    (q.includes("موجود") ||
      q.includes("متوفر") ||
      q.includes("بتعملوا") ||
      q.includes("بتعملو") ||
      q.includes("بتساووا") ||
      q.includes("بتبيعوا") ||
      q.includes("بلاقي") ||
      q.includes("ضال") ||
      q.includes("ضايل") ||
      q.startsWith("في ") ||
      q.startsWith("عندكم ") ||
      q.startsWith("عندكو ") ||
      q.startsWith("عنا "));

  const matchedCategories = findMatchingCategories(q, tokens);

  if (isAvailabilityCheck && tokens.length > 0 && matchedCategories.length === 0) {
    const exactIngredientHits = availableItems.filter((m) =>
      hasExactWordOrPhraseHit(m, tokens)
    );

    // Case A1: Exact or very strong standalone dish match (exact name/words, score >= 68)
    if (top && top.score >= 68) {
      const item = top.item;
      if (!item.available) {
        const alt = availableItems.find((m) => m.category === item.category);
        return {
          id: `bot-${Date.now()}`,
          role: "bot",
          text: `لأ والله، حالياً «${item.name}» مش متوفر.${
            alt ? ` بس عنا «${alt.name}» (${alt.price} ${CURRENCY_LABEL}) متوفر الآن، تحبوا أضيفه؟` : ""
          }`,
          timestamp: new Date().toISOString(),
          suggestedItems: alt ? [alt] : [item],
          quickReplies: alt ? [`بدي ${alt.name}`, "شو المشهور؟"] : ["شو المشهور؟"],
        };
      }

      if (item.needsPriceCheck) {
        return {
          id: `bot-${Date.now()}`,
          role: "bot",
          text: `آه موجود «${item.name}» (${item.description})، بس سعره مش محدد بالمنيو المطبوع وبنأكّده لكم من المطعم قبل التثبيت ✦`,
          timestamp: new Date().toISOString(),
          suggestedItems: [item],
          quickReplies: ["دجاج البارون", "تشيكن روزيه"],
        };
      }

      return {
        id: `bot-${Date.now()}`,
        role: "bot",
        text: `آه موجود! عنا «${item.name}» بـ ${item.price} ${CURRENCY_LABEL}${
          item.options ? ` (${item.options})` : ""
        } ✓ تحب أضيفلك واحد عالطلب؟`,
        timestamp: new Date().toISOString(),
        suggestedItems: [item],
        quickReplies: [`بدي ${item.name}`, "لأ شكراً، شو المشهور؟"],
      };
    }

    // Case B: Exact match inside dish descriptions/ingredients (e.g. "في فلافل؟" -> inside إفطار فلسطيني)
    if (exactIngredientHits.length > 0) {
      const first = exactIngredientHits[0];
      const searchWord = tokens.join(" ");
      return {
        id: `bot-${Date.now()}`,
        role: "bot",
        text: `ما عنا صنف «${searchWord}» لحاله بالمنيو، بس موجود ضمن «${first.name}» (${first.price} ${CURRENCY_LABEL}${
          first.options ? ` · ${first.options}` : ""
        }) — تحبوا تطلبوه أو تشوفوه؟`,
        timestamp: new Date().toISOString(),
        suggestedItems: exactIngredientHits.slice(0, 3),
        quickReplies: [`بدي ${first.name}`, "شو المشهور؟"],
      };
    }

    // Case A2: Fuzzy dish name match when no exact dish or ingredient exists (e.g. "في فهتيا؟" -> فاهيتا الدجاج)
    if (top && top.score >= 55) {
      const item = top.item;
      if (!item.available) {
        const alt = availableItems.find((m) => m.category === item.category);
        return {
          id: `bot-${Date.now()}`,
          role: "bot",
          text: `لأ والله، حالياً «${item.name}» مش متوفر.${
            alt ? ` بس عنا «${alt.name}» (${alt.price} ${CURRENCY_LABEL}) متوفر الآن، تحبوا أضيفه؟` : ""
          }`,
          timestamp: new Date().toISOString(),
          suggestedItems: alt ? [alt] : [item],
          quickReplies: alt ? [`بدي ${alt.name}`, "شو المشهور؟"] : ["شو المشهور؟"],
        };
      }

      if (item.needsPriceCheck) {
        return {
          id: `bot-${Date.now()}`,
          role: "bot",
          text: `آه موجود «${item.name}» (${item.description})، بس سعره مش محدد بالمنيو المطبوع وبنأكّده لكم من المطعم قبل التثبيت ✦`,
          timestamp: new Date().toISOString(),
          suggestedItems: [item],
          quickReplies: ["دجاج البارون", "تشيكن روزيه"],
        };
      }

      return {
        id: `bot-${Date.now()}`,
        role: "bot",
        text: `آه موجود! عنا «${item.name}» بـ ${item.price} ${CURRENCY_LABEL}${
          item.options ? ` (${item.options})` : ""
        } ✓ تحب أضيفلك واحد عالطلب؟`,
        timestamp: new Date().toISOString(),
        suggestedItems: [item],
        quickReplies: [`بدي ${item.name}`, "لأ شكراً، شو المشهور؟"],
      };
    }

    // Case C: Not found anywhere in the 282-item menu -> Clear honest "لأ"
    const missingTerm = tokens.join(" ");
    return {
      id: `bot-${Date.now()}`,
      role: "bot",
      text: `لأ والله، ما عنا «${missingTerm}» في منيو ${RESTAURANT_FULL_NAME} حالياً 😅\nتقدروا تفتحوا زر «المنيو» فوق أو تسألوني مثلاً عن الفطور، الساندويشات، البيتزا، أو المشروبات.`,
      timestamp: new Date().toISOString(),
      quickReplies: DEFAULT_QUICK_REPLIES,
    };
  }

  // 6. Specific Item Inquiry ("شو مكونات ...؟" / "قديش سعر ...؟")
  const isAskingInfoOnly =
    q.includes("مكونات") ||
    q.includes("شو فيه") ||
    q.includes("ايش فيه") ||
    q.includes("قديش") ||
    q.includes("سعر") ||
    q.includes("بكم") ||
    q.includes("كم حق");

  if (top && top.score >= 50 && isAskingInfoOnly) {
    const item = top.item;
    if (item.needsPriceCheck) {
      return {
        id: `bot-${Date.now()}`,
        role: "bot",
        text: `«${item.name}» (${item.nameEn}) — ${item.description}.\nملاحظة: سعر هذا الصنف غير مذكور في المنيو المطبوع، نقدر نأكدلكم السعر من المطعم قبل إضافته ✦`,
        timestamp: new Date().toISOString(),
        suggestedItems: [item],
        quickReplies: ["دجاج البارون", "تشيكن روزيه"],
      };
    }

    if (isInfoMissing(item.description)) {
      return {
        id: `bot-${Date.now()}`,
        role: "bot",
        text: `«${item.name}» سعره ${item.price} ${CURRENCY_LABEL}، ولكن تفاصيل مكوناته مش مكتوبة بالمنيو المطبوع (مكتوب: اسأل المطعم). تحبوا أسأل الشيف أو أضيفه لطلبكم؟`,
        timestamp: new Date().toISOString(),
        suggestedItems: [item],
        quickReplies: [`أضف ${item.name}`, "شو المشهور؟"],
      };
    }

    return {
      id: `bot-${Date.now()}`,
      role: "bot",
      text: `«${item.name}» بـ ${item.price} ${CURRENCY_LABEL} — المكونات: ${item.description}${
        item.options ? ` (${item.options})` : ""
      }.\nتحبوا أضيفه لطلبكم${notes ? ` (${notes})` : ""}؟`,
      timestamp: new Date().toISOString(),
      suggestedItems: [item],
      quickReplies: [`بدي ${item.name}`, "شو المشهور؟"],
    };
  }

  // 7. Category Browse
  const isExplicitCategoryBrowse =
    q.includes("شو عندكم") ||
    q.includes("شو في") ||
    q.includes("ايش في") ||
    q.includes("ورجيني") ||
    q.includes("قائمه") ||
    q.includes("انواع") ||
    q.includes("بدي اشرب") ||
    q === "بدي مشروب" ||
    q === "بدي مشروب بارد" ||
    q === "بدي مشروب ساخن" ||
    q === "بدي حلو" ||
    q === "بدي ارجيله" ||
    q === "فطور" ||
    q === "افطار" ||
    q === "بيتزا" ||
    q === "باستا" ||
    q === "سلطه" ||
    q === "سلطات";

  if (
    (isExplicitCategoryBrowse && matchedCategories.length > 0) ||
    (!top && matchedCategories.length > 0)
  ) {
    const catItems = availableItems.filter((m) =>
      matchedCategories.includes(m.category)
    );
    const displayItems = catItems.slice(0, 5);
    const catTitle = matchedCategories.join(" و ");
    const firstNames = displayItems.slice(0, 3).map((i) => i.name);

    return {
      id: `bot-${Date.now()}`,
      role: "bot",
      text: `في قسم ${catTitle} عنا ${catItems.length} صنف جاهز ✦ اخترتلكم أبرزها تحت، وتقدروا تشوفوا الباقي من زر «المنيو» بأي وقت:`,
      timestamp: new Date().toISOString(),
      suggestedItems: displayItems,
      quickReplies: [...firstNames, "بدي مشروب بارد"],
    };
  }

  // 8. Clear Single Dish / Drink / Shisha Match -> Add to Cart + Smart Pairing!
  if (strongMatches.length > 0 && !isExplicitCategoryBrowse) {
    const uniqueByStation: MenuItem[] = [];
    const primary = strongMatches[0].item;
    uniqueByStation.push(primary);

    const secondary = strongMatches.find(
      (s) =>
        s.item.id !== primary.id &&
        s.score >= 70 &&
        s.item.station !== primary.station
    );
    if (secondary) {
      uniqueByStation.push(secondary.item);
    }

    const equallyScoredAlts = strongMatches.filter(
      (s) => Math.abs(s.score - strongMatches[0].score) <= 4
    );
    if (equallyScoredAlts.length >= 2 && strongMatches[0].score < 80 && !secondary) {
      const choices = equallyScoredAlts.slice(0, 4).map((s) => s.item);
      return {
        id: `bot-${Date.now()}`,
        role: "bot",
        text: `عنا أكثر من خيار مطابق لطلبكم — أي واحد بتحبوا أضيفه؟`,
        timestamp: new Date().toISOString(),
        suggestedItems: choices,
        quickReplies: choices.map((c) => c.name),
      };
    }

    const unavailable = uniqueByStation.find((i) => !i.available);
    if (unavailable) {
      const alt = availableItems.find(
        (m) => m.category === unavailable.category || m.station === unavailable.station
      );
      return {
        id: `bot-${Date.now()}`,
        role: "bot",
        text: `للأسف «${unavailable.name}» غير متوفر حالياً.${
          alt ? ` بنصحكم بتجربة «${alt.name}» بـ ${alt.price} ${CURRENCY_LABEL}، تحبوا أضيفه؟` : ""
        }`,
        timestamp: new Date().toISOString(),
        suggestedItems: [unavailable, ...(alt ? [alt] : [])],
        quickReplies: alt ? [alt.name, "شو المشهور؟"] : ["شو المشهور؟"],
      };
    }

    const needsPrice = uniqueByStation.find((i) => i.needsPriceCheck);
    if (needsPrice) {
      return {
        id: `bot-${Date.now()}`,
        role: "bot",
        text: `«${needsPrice.name}» متوفر مع البطاطا البوريه وخضار السوتيه (والصوص حسب اختياركم)، بس سعره غير محدد بالمنيو المطبوع — خلينا نأكد السعر مع المطعم أولاً، أو تقدروا تختاروا طبق دجاج مشابه مثل «دجاج البارون» (60 ${CURRENCY_LABEL}) أو «تشيكن روزيه» (50 ${CURRENCY_LABEL}) ✦`,
        timestamp: new Date().toISOString(),
        suggestedItems: availableItems.filter((m) => m.id === "menu-101" || m.id === "menu-107"),
        quickReplies: ["دجاج البارون", "تشيكن روزيه"],
      };
    }

    const actions: ChatCartAction[] = uniqueByStation.map((item) => ({
      type: "add",
      item,
      quantity: 1,
      notes,
    }));

    const addedDesc = uniqueByStation
      .map((i) => `«${i.name}» (${i.price} ${CURRENCY_LABEL})${notes ? ` — ${notes}` : ""}`)
      .join(" و ");

    const optionHint = uniqueByStation.find((i) => i.options)?.options;
    const hasDrinkInCart = currentCart.some((c) => c.station === "bar");
    const shouldRecommendDrink =
      uniqueByStation.length === 1 &&
      primary.itemType !== "مشروبات" &&
      !hasDrinkInCart;

    if (shouldRecommendDrink) {
      const pairing = buildFoodDrinkPairing(menu, primary, orders);
      return {
        id: `bot-${Date.now()}`,
        role: "bot",
        text: `تم! ضفتلكم ${addedDesc} لطلبكم ✓${
          optionHint ? `\nملاحظة الصنف: ${optionHint}.` : ""
        }\n${pairing.pitch}`,
        timestamp: new Date().toISOString(),
        cartActions: actions,
        suggestedItems: pairing.drinks,
        quickReplies: pairing.quickReplies,
      };
    }

    if (primary.itemType === "أكل" && hasDrinkInCart) {
      const desserts = availableItems
        .filter((m) => m.id === "menu-162" || m.id === "menu-167")
        .slice(0, 2);
      return {
        id: `bot-${Date.now()}`,
        role: "bot",
        text: `تم! ضفتلكم ${addedDesc} لطلبكم ✓${
          optionHint ? ` (${optionHint})` : ""
        }\nمشروبكم جاهز بالسلة — تحبوا نضيف حلى، ولا نعتمد الطلب الآن؟`,
        timestamp: new Date().toISOString(),
        cartActions: actions,
        suggestedItems: desserts,
        quickReplies: ["اعتماد الطلب ✓", "شو عندكم حلويات؟"],
      };
    }

    if (primary.itemType === "مشروبات") {
      const desserts = availableItems
        .filter((m) => m.id === "menu-162" || m.id === "menu-167")
        .slice(0, 2);
      return {
        id: `bot-${Date.now()}`,
        role: "bot",
        text: `من عيوني! ضفتلكم ${addedDesc} ✓${
          optionHint ? ` (${optionHint})` : ""
        }\nتحبوا تضيفوا حلى مميز متل سان سيباستيان أو تيراميسو، ولا نعتمد الطلب الآن؟`,
        timestamp: new Date().toISOString(),
        cartActions: actions,
        suggestedItems: desserts,
        quickReplies: ["اعتماد الطلب ✓", "سان سيباستيان", "تيراميسو"],
      };
    }

    return {
      id: `bot-${Date.now()}`,
      role: "bot",
      text: `تم! ضفتلكم ${addedDesc} لطلبكم ✓\nتحبوا تزيدوا إشي تاني، ولا نعتمد الطلب الآن؟`,
      timestamp: new Date().toISOString(),
      cartActions: actions,
      quickReplies: ["اعتماد الطلب ✓", "ليمون ونعنع", "شو المشهور؟"],
    };
  }

  // 9. Popular / Signature Recommendations
  if (
    q.includes("مشهور") ||
    q.includes("افضل") ||
    q.includes("احسن") ||
    q.includes("تنصح") ||
    q.includes("اقترح") ||
    q.includes("مميز") ||
    q.includes("ذوقك")
  ) {
    const signatures = availableItems.filter((m) =>
      ["menu-39", "menu-44", "menu-101", "menu-162", "menu-223"].includes(m.id)
    );
    return {
      id: `bot-${Date.now()}`,
      role: "bot",
      text: `من أشهر وأطيب أطباق ومشروبات ${RESTAURANT_FULL_NAME}: فاهيتا الدجاج، ساندويش البارون، دجاج البارون بالترفل، سان سيباستيان، وليمون ونعنع ✦`,
      timestamp: new Date().toISOString(),
      suggestedItems: signatures,
      quickReplies: ["بدي فاهيتا جاج", "ساندويش البارون", "ليمون ونعنع"],
    };
  }

  // 10. Healthy Options
  if (q.includes("صحي") || q.includes("خفيف") || q.includes("دايت") || q.includes("كينوا")) {
    const healthy = availableItems.filter((m) => m.healthy).slice(0, 5);
    return {
      id: `bot-${Date.now()}`,
      role: "bot",
      text: "للخيارات الصحية والخفيفة، عنا سلطات البارون الطازجة (مثل سلطة البارون وسلطة الكينوا بالمكسرات) ومشروبات Healthy Drinks:",
      timestamp: new Date().toISOString(),
      suggestedItems: healthy,
      quickReplies: ["سلطة البارون", "جرين جوس", "آيس كوفي دايت"],
    };
  }

  // 10b. Soft-drink / Cola inquiry fallback when not added to custom admin menu
  if (
    q.includes("كولا") ||
    q.includes("كوكاكولا") ||
    q.includes("بيبسي") ||
    q.includes("سبرايت") ||
    q.includes("سفن") ||
    q.includes("فانتا") ||
    q.includes("مشروب غازي") ||
    q.includes("صودا")
  ) {
    const barAvailable = availableItems.filter((m) => m.station === "bar");
    const sodaAlternatives = pickAvailableDrinksByNames(barAvailable, [
      "موهيتو صودا",
      "ليمون ونعنع",
      "كلاسيك موهيتو نعنع",
    ]);
    return {
      id: `bot-${Date.now()}`,
      role: "bot",
      text: "المشروبات الغازية المعلّبة (مثل الكولا) مش مدرجة بالمنيو الرقمي، بس تقدروا تسألوا الكابتن عنها — وعنا بالبار مشروبات منعشة ومشابهة بفقاعات الصودا بطلبوها الناس بكثرة مع الأكل:",
      timestamp: new Date().toISOString(),
      suggestedItems: sodaAlternatives,
      quickReplies: [
        ...sodaAlternatives.slice(0, 2).map((d) => `ضيف ${d.name}`),
        "لا شكراً، بس الأكل",
      ],
    };
  }

  // 11. Ingredient / Keyword Search across all 282 items (exact first, then fuzzy)
  if (tokens.length > 0) {
    const exactIngredientMatches = availableItems
      .filter((m) => hasExactWordOrPhraseHit(m, tokens))
      .slice(0, 5);
    const ingredientMatches =
      exactIngredientMatches.length > 0
        ? exactIngredientMatches
        : availableItems
            .filter((m) => {
              const hay = normalizeText(`${m.name} ${m.description} ${m.category} ${m.options ?? ""}`);
              const hayWords = hay.split(" ").map(stripAl).filter((w) => w.length >= 2);
              return tokens.every(
                (t) => hay.includes(t) || hayWords.some((hw) => isFuzzyWordMatch(t, hw))
              );
            })
            .slice(0, 5);

    if (ingredientMatches.length > 0) {
      const searchWord = tokens.join(" ");
      return {
        id: `bot-${Date.now()}`,
        role: "bot",
        text: `آه موجود! لقيتلكم هاي الأصناف المتعلقة بـ «${searchWord}» في منيو ${RESTAURANT_FULL_NAME}:`,
        timestamp: new Date().toISOString(),
        suggestedItems: ingredientMatches,
        quickReplies: [...ingredientMatches.slice(0, 2).map((m) => m.name), "شو المشهور؟"],
      };
    }

    // Not found anywhere
    const searchWord = tokens.join(" ");
    return {
      id: `bot-${Date.now()}`,
      role: "bot",
      text: `لأ والله، ما لقيت «${searchWord}» في منيو ${RESTAURANT_FULL_NAME} حالياً 😅\nتقدروا تفتحوا زر «المنيو» فوق أو تسألوني عن الأطباق المتوفرة.`,
      timestamp: new Date().toISOString(),
      quickReplies: DEFAULT_QUICK_REPLIES,
    };
  }

  // 12. Friendly Fallback
  return {
    id: `bot-${Date.now()}`,
    role: "bot",
    text: `تفضلوا! عندي كامل منيو ${RESTAURANT_FULL_NAME} (٢٨٢ صنف من الإفطارات، الساندويشات، البيتزا، الإيطالي، المشاوي، الحلويات، المشروبات والأراجيل). اسألوني مثلاً: «موجود فلافل؟»، «بدي فاهيتا جاج»، أو «أكل أقل من ٣٠» ✦`,
    timestamp: new Date().toISOString(),
    quickReplies: DEFAULT_QUICK_REPLIES,
  };
}
