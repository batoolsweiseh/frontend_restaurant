import { NextRequest, NextResponse } from "next/server";
import { CURRENCY_LABEL, RESTAURANT_FULL_NAME } from "@/lib/constants";

const GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions";
const PRIMARY_CHAT_MODEL = "qwen/qwen3.8-27b";
const FALLBACK_CHAT_MODELS = [
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b",
  "allam-2-7b",
];

export interface CompactMenuItemInput {
  id: string;
  name: string;
  nameEn?: string;
  category: string;
  itemType?: string;
  price: number;
  needsPriceCheck?: boolean;
  available: boolean;
  description?: string;
  options?: string;
}

interface ChatHistoryTurn {
  role: "user" | "bot";
  text: string;
}

interface CartSummaryInput {
  menuItemId: string;
  name: string;
  quantity: number;
  notes?: string;
}

interface GroqParsedPayload {
  replyText?: unknown;
  addItems?: unknown;
  suggestedIds?: unknown;
  quickReplies?: unknown;
  confirmOrderIntent?: unknown;
  issueTags?: unknown;
  charcoalNote?: unknown;
}

const VALID_ISSUE_TAGS = new Set([
  "الطلب طوّل / تأخر",
  "ناقص إشي بالطلب",
  "الأكل مش عاجبني",
  "الأكل وصل بارد",
  "الخدمة بحاجة لمتابعة",
]);

function normalizeArabicForMatch(text: string): string {
  return text
    .toLowerCase()
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[\u064B-\u065F\u0670]/g, "");
}

function bigrams(s: string): Set<string> {
  const clean = s.replace(/\s+/g, "");
  const out = new Set<string>();
  for (let i = 0; i < clean.length - 1; i++) {
    out.add(clean.slice(i, i + 2));
  }
  return out;
}

function bigramOverlap(a: string, b: string): number {
  const ba = bigrams(a);
  const bb = bigrams(b);
  if (ba.size === 0 || bb.size === 0) return 0;
  let shared = 0;
  for (const g of ba) if (bb.has(g)) shared++;
  return (2 * shared) / (ba.size + bb.size);
}

const DIALECT_QUERY_EXPANSIONS: [RegExp, string[]][] = [
  [/فطور|افطار|صباح|ريوق|بيض|فلافل|فول|حمص|لبنه|زعتر/, ["الافطارات", "القلايات", "طابون"]],
  [/بيتزا|بيزا|مارغريتا|مارجريتا|ببروني|بابروني/, ["بيتزا"]],
  [/ساندويش|سندويش|فاهيتا|شاورما|برجر|برقر|كريسبي|كرسبي|شيش|كساديا/, ["ساندويشات", "فاهيتا", "برجر"]],
  [/سلطه|سلطات|فتوش|تبوله|سيزر|كينوا|دايت|صحي|خفيف/, ["سلطات", "Healthy"]],
  [/باستا|معكرونه|فيتوتشيني|فتوتشيني|سباغيتي|لازانيا|بيني|رافيولي/, ["إيطاليا"]],
  [/سمك|اسماك|جمبري|سالمون|دنيس|صياديه|كلماري|بحري/, ["الأسماك"]],
  [/مشاوي|مشوي|كباب|شقف|ريش|جريل|مكس/, ["جريل"]],
  [/وجبه|وجبات|غداء|عشاء|منسف|مسخن|ستيك|دجاج|لحم|زرب|قدره/, ["الوجبات الرئيسية", "وجبات اللحوم"]],
  [/حلو|حلويات|كيك|تشيز|تراميسو|تيراميسو|سان سيباستيان|كنافه|كريب|وافل|بان كيك|مولتن/, ["الحلويات"]],
  [/قهوه|كابتشينو|لاتيه|اسبريسو|موكا|نسكافيه|شاي|اعشاب|ساخن/, ["المشروبات الساخنة"]],
  [/عصير|عصائر|موهيتو|ليمون|نعنع|كركديه|برتقال|مانجو|فراوله|رمان|فريش|بارد|كولا|بيبسي|سفن|سبرايت|صودا|غاز|مشروب|اشرب/, ["عصائر", "موهيتو", "كوكتيل"]],
  [/ميلك شيك|شيك|فرابيه|ايس|مثلج|ماتشا|بوريو|لوتس|سنيكرز/, ["ميلك شيك", "الآيسات", "فرابيه", "ماتشا"]],
  [/ارجيله|اركيله|شيشه|معسل|تفاحتين|نخله|فحم|جمر/, ["الأراجيل", "خلطات", "أرجيلة"]],
];

const SIGNATURE_MENU_IDS = new Set([
  "menu-1", "menu-2", "menu-5", "menu-11", "menu-16", "menu-24", "menu-25",
  "menu-31", "menu-35", "menu-39", "menu-44", "menu-55", "menu-75", "menu-81",
  "menu-86", "menu-87", "menu-89", "menu-101", "menu-115", "menu-117", "menu-130",
  "menu-141", "menu-150", "menu-162", "menu-167", "menu-170", "menu-173",
  "menu-187", "menu-189", "menu-207", "menu-223", "menu-229", "menu-241",
  "menu-253", "menu-271", "menu-282",
]);

function buildCompactMenuContext(
  menu: CompactMenuItemInput[],
  queryAndHistory: string,
  cartIds: Set<string>
): { catalogText: string; detailText: string } {
  const normalizedQuery = normalizeArabicForMatch(queryAndHistory);
  const queryWords = normalizedQuery
    .split(/[\s,،.؟?!]+/)
    .map((w) => w.replace(/^ال/, ""))
    .filter((w) => w.length >= 2);

  const expandedCategories = new Set<string>();
  for (const [rx, cats] of DIALECT_QUERY_EXPANSIONS) {
    if (rx.test(normalizedQuery)) {
      for (const c of cats) expandedCategories.add(normalizeArabicForMatch(c));
    }
  }

  const allCategories = Array.from(new Set(menu.map((m) => m.category)));
  const scored: { item: CompactMenuItemInput; score: number }[] = [];

  for (const item of menu) {
    const hayName = normalizeArabicForMatch(`${item.name} ${item.nameEn ?? ""}`);
    const hayCat = normalizeArabicForMatch(item.category);
    const hayDesc = normalizeArabicForMatch(`${item.description ?? ""} ${item.options ?? ""}`);
    let score = 0;

    if (cartIds.has(item.id)) score += 6;
    if (SIGNATURE_MENU_IDS.has(item.id)) score += 1.5;

    for (const ec of expandedCategories) {
      if (hayCat.includes(ec) || hayName.includes(ec)) score += 4;
    }

    for (const w of queryWords) {
      if (hayName.includes(w)) {
        score += 10;
      } else if (hayDesc.includes(w)) {
        score += 7;
      } else if (hayCat.includes(w)) {
        score += 5;
      } else if (w.length >= 4 && bigramOverlap(w, hayName) >= 0.52) {
        score += 6;
      }
    }

    scored.push({ item, score });
  }

  scored.sort((a, b) => b.score - a.score);
  const selected = scored.slice(0, 68).map((s) => s.item);

  const catalogLines = [
    `الأقسام المتوفرة بالمطعم: ${allCategories.join("، ")}`,
    ...selected.map((item) => {
      const pricePart = item.needsPriceCheck ? "حسب_الطلب" : `${item.price}`;
      const availPart = item.available ? "" : "|غير_متوفر";
      return `${item.id}|${item.name}|${item.category}|${pricePart}${availPart}`;
    }),
  ];

  const detailLines = selected
    .filter((_, idx) => idx < 18)
    .filter((item) => item.description || item.options)
    .map((item) => {
      const desc = (item.description || "").slice(0, 110);
      const opts = item.options ? ` (${item.options})` : "";
      return `${item.id} ${item.name}: ${desc}${opts}`;
    });

  return {
    catalogText: catalogLines.join("\n"),
    detailText: detailLines.join("\n"),
  };
}

function buildSystemPrompt(
  tableCode: string,
  catalogText: string,
  detailText: string,
  cart: CartSummaryInput[],
  voiceAlternatives: string[]
): string {
  const cartSummary =
    cart.length > 0
      ? cart
          .map(
            (c) =>
              `- ${c.quantity}× ${c.name} (${c.menuItemId})${c.notes ? ` [ملاحظة: ${c.notes}]` : ""}`
          )
          .join("\n")
      : "السلة فارغة حالياً";

  const altsSection =
    voiceAlternatives.length > 1
      ? `\nاحتمالات إضافية من المايك (اختر المعنى الأقرب للمطعم والمنيو إن كان النص غير واضح): ${voiceAlternatives.join(" | ")}`
      : "";

  return `أنت "أبو سليم"، النادل الذكي والمضياف لمطعم وكافيه "${RESTAURANT_FULL_NAME}". تتحدث مع ضيف جالس الآن على طاولة ${tableCode}.
شخصيتك: دافئ، راقٍ، سريع الفهم، تفهم العربية الفصحى واللهجة الفلسطينية والشامية والإنجليزية والأخطاء الإملائية وكلام الصوت غير الدقيق، وتجيب على أي سؤال للضيف بذكاء مثل أفضل مساعد ذكي مع التركيز على خدمته داخل المطعم.

سلة الضيف الحالية:
${cartSummary}${altsSection}

قائمة الطعام الكاملة (الصيغة: id|الاسم|القسم|السعر بـ${CURRENCY_LABEL}|التوفر):
${catalogText}

${detailText ? `تفاصيل ومكونات الأصناف ذات الصلة بسؤال الضيف:\n${detailText}\n` : ""}
أجب حصراً بصيغة JSON صالحة مطابقة تماماً لهذا المخطط بدون أي نص خارجي:
{
  "replyText": "رد عربي لطيف وطبيعي ومباشر كأبو سليم. بدون رموز تقنية أو ذكر للذكاء الاصطناعي.",
  "addItems": [{ "id": "menu-39", "quantity": 1, "notes": "بدون بصل أو سلسلة فارغة" }],
  "suggestedIds": ["id1", "id2"],
  "quickReplies": ["اقتراح قصير 1", "اقتراح قصير 2", "اقتراح قصير 3"],
  "confirmOrderIntent": false,
  "issueTags": [],
  "charcoalNote": null
}

قواعد صارمة:
1. التزم بالمنيو الحقيقي فقط: لا تخترع أصنافاً أو أسعاراً. استخدم الـ id الحقيقي في حقول addItems وsuggestedIds، ولا تكتب أبداً كود الـ id (مثل menu-1) داخل نص replyText للزبون — اكتب اسم الطبق فقط.
2. الإضافة التلقائية (addItems): أضف الصنف إلى addItems فقط عندما يطلب الضيف صنفاً صراحةً ("بدي فاهيتا"، "حطلي اتنين موهيتو"، "أضف كنافة"، إلخ) بشرط أن يكون متوفراً وليس "غير_متوفر". لو أراد تعديلاً مثل "بدون بصل" ضعه في notes. إذا لم يُضف مشروباً بعد وأضاف أكلاً، رشّح له في suggestedIds مشروباً مناسباً أو حلوى محبوبة واسأله بلطف إن يحب يضيفها.
3. الاستفسارات (مثل "موجود فلافل؟" أو "شو عندكم فطور؟" أو "شو بتنصحني؟"): أجب بدقة من المكونات والمنيو (مثلاً الفلافل موجود ضمن "إفطار فلسطيني" menu-1)، وضع الأصناف المناسبة في suggestedIds (حتى 6 أصناف) بدون إضافتها لـ addItems إلا إذا طلب الضيف طلبها.
4. الأسئلة العامة خارج الطعام (تحية، نكتة، سؤال عن الجو أو المناسبة أو الدفع أو نصيحة، حديث عام): تفاعل بلطف وذكاء مثل ChatGPT ثم اعرض عليه خدمة أو طبقاً مناسباً بشكل طبيعي، واجعل quickReplies قصيرة ومفيدة (حتى 4 أزرار).
5. تأكيد الطلب: اجعل confirmOrderIntent=true فقط إذا طلب الضيف صراحة إرسال/تأكيد الطلب الآن ("أكد الطلب"، "ابعت الطلبية"، "خلص ابعتوه"، "اعتمد الطلب").
6. الشكاوى: إذا اشتكى الضيف من تأخر/برودة/نقص/جودة/خدمة، اعتذر بلباقة وأبلغه أنه تم تنبيه الإدارة، واختر من issueTags القيم المطابقة فقط من: ["الطلب طوّل / تأخر", "ناقص إشي بالطلب", "الأكل مش عاجبني", "الأكل وصل بارد", "الخدمة بحاجة لمتابعة"].
7. الأرجيلة والفحم: إذا طلب فحم/تغيير جمر/توليع فحم للأرجيلة، اكتب رداً يؤكد إرسال الطلب لقسم الأراجيل وضع وصفاً مختصراً في charcoalNote (مثل "تبديل فحم للأرجيلة"). وإلا اتركها null.

مهم جداً: ابدأ ردك مباشرة بـ { وانتهِ بـ } بصيغة JSON صالحة فقط بدون أي كلام أو علامات خارج الـ JSON.`;
}

async function callGroqChat(
  apiKey: string,
  model: string,
  messages: { role: "system" | "user" | "assistant"; content: string }[]
) {
  const isReasoningOss = model.startsWith("openai/gpt-oss");
  return fetch(GROQ_CHAT_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.4,
      max_tokens: isReasoningOss ? 1600 : 900,
    }),
    cache: "no-store",
  });
}

function parseJsonPayload(raw: string): GroqParsedPayload | null {
  const stripped = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  if (!stripped) return null;
  try {
    return JSON.parse(stripped) as GroqParsedPayload;
  } catch {
    const start = stripped.indexOf("{");
    const end = stripped.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(stripped.slice(start, end + 1)) as GroqParsedPayload;
      } catch {
        // Fall through to plain-text wrap
      }
    }
    return {
      replyText: stripped,
      addItems: [],
      suggestedIds: [],
      quickReplies: [],
      confirmOrderIntent: false,
      issueTags: [],
      charcoalNote: null,
    };
  }
}

export async function POST(request: NextRequest) {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { fallback: true, reason: "missing_groq_key" },
      { status: 503 }
    );
  }

  let body: {
    tableCode?: unknown;
    message?: unknown;
    history?: unknown;
    cart?: unknown;
    voiceAlternatives?: unknown;
    menu?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message) {
    return NextResponse.json({ error: "Empty message" }, { status: 400 });
  }

  const tableCode =
    typeof body.tableCode === "string" && body.tableCode.trim()
      ? body.tableCode.trim()
      : "1";

  const rawMenu = Array.isArray(body.menu) ? (body.menu as CompactMenuItemInput[]) : [];
  if (rawMenu.length === 0) {
    return NextResponse.json(
      { fallback: true, reason: "empty_menu" },
      { status: 400 }
    );
  }

  const history: ChatHistoryTurn[] = Array.isArray(body.history)
    ? body.history
        .filter(
          (t): t is ChatHistoryTurn =>
            Boolean(t) &&
            (t.role === "user" || t.role === "bot") &&
            typeof t.text === "string"
        )
        .slice(-8)
    : [];

  const cart: CartSummaryInput[] = Array.isArray(body.cart)
    ? body.cart.filter(
        (c): c is CartSummaryInput =>
          Boolean(c) &&
          typeof c.menuItemId === "string" &&
          typeof c.name === "string"
      )
    : [];

  const voiceAlternatives = Array.isArray(body.voiceAlternatives)
    ? body.voiceAlternatives.filter((x): x is string => typeof x === "string").slice(0, 4)
    : [];

  const combinedText = `${message} ${history.slice(-3).map((h) => h.text).join(" ")} ${voiceAlternatives.join(" ")}`;
  const cartIds = new Set(cart.map((c) => c.menuItemId));
  const { catalogText, detailText } = buildCompactMenuContext(
    rawMenu,
    combinedText,
    cartIds
  );
  const systemPrompt = buildSystemPrompt(
    tableCode,
    catalogText,
    detailText,
    cart,
    voiceAlternatives
  );

  const groqMessages: { role: "system" | "user" | "assistant"; content: string }[] = [
    { role: "system", content: systemPrompt },
    ...history.map((turn) => ({
      role: (turn.role === "user" ? "user" : "assistant") as "user" | "assistant",
      content: turn.text.slice(0, 400),
    })),
    { role: "user", content: message.slice(0, 600) },
  ];

  const envModel = process.env.GROQ_CHAT_MODEL?.trim();
  const modelsToTry = Array.from(
    new Set([
      ...(envModel ? [envModel] : []),
      PRIMARY_CHAT_MODEL,
      ...FALLBACK_CHAT_MODELS,
    ])
  );

  for (const model of modelsToTry) {
    try {
      const response = await callGroqChat(apiKey, model, groqMessages);
      if (!response.ok) {
        continue;
      }
      const data = (await response.json()) as {
        choices?: { message?: { content?: string } }[];
      };
      const rawContent = data.choices?.[0]?.message?.content;
      if (!rawContent) continue;

      const parsed = parseJsonPayload(rawContent);
      if (!parsed) {
        continue;
      }

      const menuIds = new Set(rawMenu.map((m) => m.id));
      const availableIds = new Set(rawMenu.filter((m) => m.available).map((m) => m.id));

      const replyText =
        typeof parsed.replyText === "string" && parsed.replyText.trim()
          ? parsed.replyText.trim()
          : "";
      if (!replyText) continue;

      const addItems = Array.isArray(parsed.addItems)
        ? parsed.addItems
            .map((entry) => {
              if (!entry || typeof entry !== "object") return null;
              const rec = entry as { id?: unknown; quantity?: unknown; notes?: unknown };
              if (typeof rec.id !== "string" || !availableIds.has(rec.id)) {
                return null;
              }
              const qtyRaw = typeof rec.quantity === "number" ? rec.quantity : 1;
              const quantity = Math.min(20, Math.max(1, Math.round(qtyRaw)));
              const notes =
                typeof rec.notes === "string" && rec.notes.trim()
                  ? rec.notes.trim().slice(0, 120)
                  : undefined;
              return { id: rec.id, quantity, notes };
            })
            .filter((x): x is { id: string; quantity: number; notes: string | undefined } =>
              Boolean(x)
            )
            .slice(0, 8)
        : [];

      const suggestedIds = Array.isArray(parsed.suggestedIds)
        ? Array.from(
            new Set(
              parsed.suggestedIds.filter(
                (id): id is string => typeof id === "string" && menuIds.has(id)
              )
            )
          ).slice(0, 6)
        : [];

      const quickReplies = Array.isArray(parsed.quickReplies)
        ? parsed.quickReplies
            .filter((q): q is string => typeof q === "string" && q.trim().length > 0)
            .map((q) => q.trim().slice(0, 42))
            .slice(0, 4)
        : [];

      const issueTags = Array.isArray(parsed.issueTags)
        ? parsed.issueTags.filter(
            (tag): tag is string => typeof tag === "string" && VALID_ISSUE_TAGS.has(tag)
          )
        : [];

      const charcoalNote =
        typeof parsed.charcoalNote === "string" && parsed.charcoalNote.trim()
          ? parsed.charcoalNote.trim().slice(0, 120)
          : null;

      return NextResponse.json({
        model,
        replyText,
        addItems,
        suggestedIds,
        quickReplies,
        confirmOrderIntent: Boolean(parsed.confirmOrderIntent),
        issueTags,
        charcoalNote,
      });
    } catch {
      continue;
    }
  }

  return NextResponse.json(
    { fallback: true, reason: "groq_unavailable" },
    { status: 502 }
  );
}
