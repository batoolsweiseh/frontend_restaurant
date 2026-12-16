"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Mic,
  MicOff,
  Send,
  ShoppingBag,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  confirmOrder,
  getDrinkPairingForAddedItem,
  getFeedbackForOrder,
  getInitialChatMessages,
  getLatestOrderForTable,
  getMenu,
  getOrderById,
  pickBestVoiceTranscript,
  requestCharcoalService,
  sendChatMessage,
  submitCustomerReport,
  subscribeToStoreUpdates,
} from "@/lib/api";
import {
  CURRENCY_LABEL,
  RESTAURANT_FULL_NAME,
  RESTAURANT_SUBTITLE,
} from "@/lib/constants";
import {
  ChatMessage,
  Feedback,
  MenuItem,
  Order,
  OrderItem,
} from "@/lib/types";
import {
  BaronCorners,
  BaronEmblem,
  BaronSectionDivider,
  BrandTitle,
} from "@/components/ui/BrandTitle";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateViews";
import { CartBottomSheet } from "./CartBottomSheet";
import { FeedbackCard } from "./FeedbackCard";
import { MenuItemCard } from "./MenuItemCard";
import { OrderStatusTracker } from "./OrderStatusTracker";

interface CustomerExperienceProps {
  tableCode: string;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
}

interface SpeechRecognitionConstructorLike {
  new (): SpeechRecognitionLike;
}

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructorLike;
    webkitSpeechRecognition?: SpeechRecognitionConstructorLike;
  }
}

const DEFAULT_SUGGESTIONS = [
  "شو عندكم فطور؟",
  "بدي فاهيتا جاج",
  "موجود فلافل؟",
  "بدي مشروب بارد",
];

const STATUS_LABEL: Record<Order["status"], string> = {
  new: "تم الاستلام",
  preparing: "قيد التحضير",
  ready: "جاهز للتقديم",
};

function formatMessageTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString("ar-EG", {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export function CustomerExperience({ tableCode }: CustomerExperienceProps) {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [isBotTyping, setIsBotTyping] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [voiceTip, setVoiceTip] = useState<string | null>(null);
  const [voiceOutputEnabled, setVoiceOutputEnabled] = useState(true);
  const [lastFailedMessage, setLastFailedMessage] = useState<string | null>(
    null
  );

  const [cart, setCart] = useState<OrderItem[]>([]);
  const [orderNotes, setOrderNotes] = useState("");
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("الكل");

  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);

  const [activeOrder, setActiveOrder] = useState<Order | null>(null);
  const [orderFeedback, setOrderFeedback] = useState<Feedback | null>(null);
  const [chatFeedbackByTarget, setChatFeedbackByTarget] = useState<
    Record<string, Feedback>
  >({});
  const [viewMode, setViewMode] = useState<"chat" | "order">("chat");

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const categoryScrollRef = useRef<HTMLDivElement | null>(null);
  const readyNotifiedOrderIdsRef = useRef<Set<string>>(new Set());
  const hasSuggestedDrinkInCartRef = useRef(false);
  const pendingMenuPairingItemRef = useRef<MenuItem | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const chatInputRef = useRef<HTMLInputElement | null>(null);
  const latestInterimVoiceRef = useRef("");
  const voiceSentRef = useRef(false);

  const loadInitialData = useCallback(async () => {
    try {
      const [menuList, initialChat, latestOrder] = await Promise.all([
        getMenu(),
        getInitialChatMessages(tableCode),
        getLatestOrderForTable(tableCode),
      ]);
      setMenu(menuList);
      setMessages(initialChat);
      setLoadError(null);
      if (latestOrder) {
        setActiveOrder(latestOrder);
        const fb = await getFeedbackForOrder(latestOrder.id);
        setOrderFeedback(fb);
      }
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "تعذّر تحميل صفحة الطاولة"
      );
    } finally {
      setLoading(false);
    }
  }, [tableCode]);

  const handleRetryLoad = useCallback(() => {
    setLoading(true);
    setLoadError(null);
    void loadInitialData();
  }, [loadInitialData]);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const [menuList, initialChat, latestOrder] = await Promise.all([
          getMenu(),
          getInitialChatMessages(tableCode),
          getLatestOrderForTable(tableCode),
        ]);
        if (cancelled) return;
        setMenu(menuList);
        setMessages(initialChat);
        setLoadError(null);
        if (latestOrder) {
          setActiveOrder(latestOrder);
          const fb = await getFeedbackForOrder(latestOrder.id);
          if (!cancelled) {
            setOrderFeedback(fb);
            if (latestOrder.status === "ready" && !fb) {
              readyNotifiedOrderIdsRef.current.add(latestOrder.id);
              setMessages((prev) => [
                ...prev,
                {
                  id: `bot-ready-${latestOrder.id}`,
                  role: "bot",
                  text: `صحتين وهناء! طلبكم #${latestOrder.orderNumber} جاهز للتقديم ✦\nمنستنّى تقييمكم للأكل والخدمة في ${RESTAURANT_FULL_NAME} — كم نجمة بتعطونا اليوم؟ ⭐`,
                  timestamp: new Date().toISOString(),
                  requestFeedbackForOrderId: latestOrder.id,
                },
              ]);
            }
          }
        }
      } catch (err) {
        if (cancelled) return;
        setLoadError(
          err instanceof Error ? err.message : "تعذّر تحميل صفحة الطاولة"
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void init();
    return () => {
      cancelled = true;
    };
  }, [tableCode]);

  const activeOrderId = activeOrder?.id;

  const syncLatestState = useCallback(async () => {
    try {
      const latestMenu = await getMenu();
      setMenu(latestMenu);

      if (activeOrderId) {
        const refreshedOrder = await getOrderById(activeOrderId);
        if (refreshedOrder) {
          setActiveOrder(refreshedOrder);
          const fb = await getFeedbackForOrder(refreshedOrder.id);
          setOrderFeedback(fb);
          if (
            refreshedOrder.status === "ready" &&
            !fb &&
            !readyNotifiedOrderIdsRef.current.has(refreshedOrder.id)
          ) {
            readyNotifiedOrderIdsRef.current.add(refreshedOrder.id);
            setMessages((prev) => [
              ...prev,
              {
                id: `bot-ready-${refreshedOrder.id}`,
                role: "bot",
                text: `صحتين وهناء! طلبكم #${refreshedOrder.orderNumber} صار جاهز للتقديم وفي طريقه لطاولتكم ✦\nمنستنّى تقييمكم للأكل والخدمة — كيف كانت تجربتكم معنا؟ ⭐`,
                timestamp: new Date().toISOString(),
                requestFeedbackForOrderId: refreshedOrder.id,
              },
            ]);
          }
        }
      }
    } catch {
      // Silent background sync
    }
  }, [activeOrderId]);

  useEffect(() => {
    const unsubscribe = subscribeToStoreUpdates(() => {
      void syncLatestState();
    });
    const timer = window.setInterval(() => {
      void syncLatestState();
    }, 2000);
    return () => {
      unsubscribe();
      window.clearInterval(timer);
    };
  }, [syncLatestState]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isBotTyping]);

  const menuById = useMemo(() => {
    const map = new Map<string, MenuItem>();
    for (const item of menu) {
      map.set(item.id, item);
    }
    return map;
  }, [menu]);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(menu.map((m) => m.category)));
    return ["الكل", ...unique];
  }, [menu]);

  const filteredMenu = useMemo(() => {
    if (selectedCategory === "الكل") return menu;
    return menu.filter((m) => m.category === selectedCategory);
  }, [menu, selectedCategory]);

  const groupedFilteredMenu = useMemo(() => {
    const groups: { category: string; items: MenuItem[] }[] = [];
    const idxByCat = new Map<string, number>();
    for (const item of filteredMenu) {
      const existing = idxByCat.get(item.category);
      if (existing !== undefined) {
        groups[existing].items.push(item);
      } else {
        idxByCat.set(item.category, groups.length);
        groups.push({ category: item.category, items: [item] });
      }
    }
    return groups;
  }, [filteredMenu]);

  const menuBackdropImage = useMemo(() => {
    if (
      selectedCategory.includes("مشروبات") ||
      selectedCategory.includes("عصائر") ||
      selectedCategory.includes("موهيتو") ||
      selectedCategory.includes("ميلك شيك") ||
      selectedCategory.includes("ماتشا") ||
      selectedCategory.includes("آيس") ||
      selectedCategory.includes("فرابيه") ||
      selectedCategory.includes("كوكتيل") ||
      selectedCategory.includes("أراجيل") ||
      selectedCategory.includes("أرجيلة") ||
      selectedCategory === "Velvet Magic" ||
      selectedCategory === "Healthy Drinks"
    ) {
      return "/brand/bg-terrace.jpg";
    }
    if (
      selectedCategory.includes("سلطات") ||
      selectedCategory.includes("مكس جريل") ||
      selectedCategory.includes("لحوم") ||
      selectedCategory.includes("رئيسية") ||
      selectedCategory.includes("الأسماك")
    ) {
      return "/brand/bg-courtyard.jpg";
    }
    return "/brand/bg-hall.jpg";
  }, [selectedCategory]);

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );
  const cartTotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [cart]
  );

  function getItemQtyInCart(menuItemId: string): number {
    return cart
      .filter((c) => c.menuItemId === menuItemId)
      .reduce((sum, c) => sum + c.quantity, 0);
  }

  function mergeCartItems(
    prev: OrderItem[],
    itemsToAdd: { item: MenuItem; quantity: number; notes?: string }[]
  ): OrderItem[] {
    const next = [...prev];
    for (const entry of itemsToAdd) {
      if (!entry.item.available) continue;
      const cleanNote = entry.notes?.trim() || undefined;
      const idx = next.findIndex(
        (c) =>
          c.menuItemId === entry.item.id && (c.notes || undefined) === cleanNote
      );
      if (idx >= 0) {
        next[idx] = {
          ...next[idx],
          quantity: next[idx].quantity + entry.quantity,
        };
      } else {
        next.push({
          menuItemId: entry.item.id,
          name: entry.item.name,
          price: entry.item.price,
          quantity: entry.quantity,
          station: entry.item.station,
          notes: cleanNote,
        });
      }
    }
    return next;
  }

  async function triggerDrinkPairing(addedItem: MenuItem, nextCart: OrderItem[]) {
    if (
      addedItem.itemType === "مشروبات" ||
      nextCart.some((c) => c.station === "bar")
    ) {
      return;
    }
    try {
      const pairingMsg = await getDrinkPairingForAddedItem(addedItem, nextCart);
      if (pairingMsg) {
        setMessages((prev) => [...prev, pairingMsg]);
      }
    } catch {
      // Non-blocking suggestion
    }
  }

  function closeMenuModal() {
    setIsMenuOpen(false);
    const pendingItem = pendingMenuPairingItemRef.current;
    if (
      pendingItem &&
      !hasSuggestedDrinkInCartRef.current &&
      !cart.some((c) => c.station === "bar")
    ) {
      pendingMenuPairingItemRef.current = null;
      hasSuggestedDrinkInCartRef.current = true;
      void triggerDrinkPairing(pendingItem, cart);
    }
  }

  function handleAddToCart(item: MenuItem) {
    setOrderError(null);
    const nextCart = mergeCartItems(cart, [{ item, quantity: 1 }]);
    setCart(nextCart);

    if (item.station === "bar") {
      pendingMenuPairingItemRef.current = null;
      return;
    }

    if (
      !hasSuggestedDrinkInCartRef.current &&
      !nextCart.some((c) => c.station === "bar")
    ) {
      if (isMenuOpen) {
        pendingMenuPairingItemRef.current = item;
      } else {
        hasSuggestedDrinkInCartRef.current = true;
        void triggerDrinkPairing(item, nextCart);
      }
    }
  }

  function handleUpdateQuantity(index: number, delta: number) {
    setCart((prev) => {
      const next = prev
        .map((item, idx) =>
          idx === index ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0);
      if (next.length === 0) {
        hasSuggestedDrinkInCartRef.current = false;
        pendingMenuPairingItemRef.current = null;
      }
      return next;
    });
  }

  function handleUpdateItemNotes(index: number, notes: string) {
    setCart((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, notes } : item))
    );
  }

  function handleRemoveItem(index: number) {
    setCart((prev) => {
      const next = prev.filter((_, idx) => idx !== index);
      if (next.length === 0) {
        hasSuggestedDrinkInCartRef.current = false;
        pendingMenuPairingItemRef.current = null;
      }
      return next;
    });
  }

  async function submitOrderNow(itemsToSubmit: OrderItem[], notesText: string) {
    if (itemsToSubmit.length === 0 || isSubmittingOrder) return;
    setOrderError(null);
    setIsSubmittingOrder(true);
    try {
      const created = await confirmOrder({
        tableCode,
        items: itemsToSubmit,
        notes: notesText,
      });
      setActiveOrder(created);
      setOrderFeedback(null);
      setCart([]);
      hasSuggestedDrinkInCartRef.current = false;
      pendingMenuPairingItemRef.current = null;
      setOrderNotes("");
      setIsCartOpen(false);
      setViewMode("chat");
      const orderConfirmationText = `تم إرسال طلبكم رقم #${created.orderNumber} لطاولة ${tableCode} إلى الكابتن للموافقة ✓\nلن يصل الطلب للمطبخ أو البار أو الأرجيلة إلا بعد موافقة الكابتن`;
      setMessages((prev) => [
        ...prev,
        {
          id: `bot-order-${created.id}`,
          role: "bot",
          text: orderConfirmationText,
          timestamp: new Date().toISOString(),
          orderId: created.id,
          quickReplies: ["بدي صوص إضافي", "فحم للأرجيلة", "شو المشهور؟"],
        },
      ]);
      speakText(orderConfirmationText);
    } catch (err) {
      setOrderError(
        err instanceof Error ? err.message : "تعذّر تأكيد الطلب، حاول مجدداً"
      );
    } finally {
      setIsSubmittingOrder(false);
    }
  }

  function primeMobileSpeech() {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.getVoices();
      } catch {
        // Ignore TTS warm-up error
      }
    }
  }

  function speakText(text: string) {
    if (!voiceOutputEnabled || typeof window === "undefined") return;
    if (!("speechSynthesis" in window)) return;

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "ar-SA";
      const arabicVoice = window.speechSynthesis
        .getVoices()
        .find((voice) => /^ar(?:-|$)/i.test(voice.lang));
      if (arabicVoice) {
        utterance.voice = arabicVoice;
      }
      utterance.rate = 0.96;
      utterance.pitch = 1;
      window.speechSynthesis.speak(utterance);
    } catch {
      // Non-blocking TTS fallback on restricted mobile WebViews
    }
  }

  function focusKeyboardMicWithTip(tipMessage: string) {
    setVoiceTip(tipMessage);
    window.setTimeout(() => {
      chatInputRef.current?.focus();
    }, 30);
  }

  function startVoiceInput() {
    setVoiceTip(null);
    setChatError(null);
    primeMobileSpeech();

    if (isListening) {
      recognitionRef.current?.stop();
      return;
    }

    if (typeof window === "undefined" || !window.isSecureContext) {
      focusKeyboardMicWithTip(
        "المايك المباشر يعمل على رابط HTTPS — تقدر الآن تضغط رمز المايك 🎙️ الموجود في كيبورد جوالك بالأسفل للتحدث بالعربي!"
      );
      return;
    }

    const Recognition =
      window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!Recognition) {
      focusKeyboardMicWithTip(
        "للتسجيل الصوتي المباشر استخدم Safari على الآيفون أو Chrome على الأندرويد — أو اضغط المايك 🎙️ في كيبورد الجوال الآن!"
      );
      return;
    }

    const ua = navigator.userAgent;
    const isIOS =
      /iPad|iPhone|iPod/i.test(ua) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

    const langChain = isIOS
      ? ["ar-SA", "ar-JO"]
      : ["ar-PS", "ar-JO", "ar-SA"];

    const launchRecognition = (langIdx: number) => {
      try {
        const recognition = new Recognition();
        latestInterimVoiceRef.current = "";
        voiceSentRef.current = false;

        recognition.lang = langChain[langIdx] ?? "ar-JO";
        recognition.continuous = false;
        recognition.interimResults = !isIOS;
        recognition.maxAlternatives = 5;

        recognition.onstart = () => setIsListening(true);

        recognition.onend = () => {
          setIsListening(false);
          const fallbackInterim = latestInterimVoiceRef.current.trim();
          if (!voiceSentRef.current && fallbackInterim) {
            voiceSentRef.current = true;
            latestInterimVoiceRef.current = "";
            setInputValue("");
            void handleSendText(fallbackInterim, true, [fallbackInterim]);
          }
        };

        recognition.onerror = (event) => {
          setIsListening(false);
          if (
            event.error === "language-not-supported" &&
            langIdx + 1 < langChain.length
          ) {
            launchRecognition(langIdx + 1);
            return;
          }
          if (event.error === "not-allowed" || event.error === "service-not-allowed") {
            focusKeyboardMicWithTip(
              isIOS
                ? "فعّل المايك والإملاء الصوتي للـ Safari في الآيفون — أو استخدم المايك 🎙️ في كيبورد الآيفون مباشرة!"
                : "يرجى السماح للمايكروفون أو استخدام رمز المايك 🎙️ في كيبورد الجوال بالأسفل."
            );
          } else if (event.error === "network") {
            focusKeyboardMicWithTip(
              "خدمة الصوت الشبكية مشغولة مؤقتاً — يمكنك استخدام المايك 🎙️ في كيبورد الجوال أو الكتابة."
            );
          } else if (event.error === "audio-capture") {
            setVoiceTip("تعذّر فتح المايكروفون — تأكد أنه غير مستخدم بتطبيق آخر.");
          } else if (event.error === "no-speech") {
            setVoiceTip("لم يصل أي صوت — اضغط زر المايك وتحدث قرب الجوال.");
          } else if (event.error === "nomatch") {
            setVoiceTip("لم يلتقط الصوت بوضوح — جرّب مرة أخرى أو استخدم المايك في كيبورد الجوال.");
          } else if (event.error !== "aborted") {
            focusKeyboardMicWithTip(
              "يمكنك التحدث مباشرة عبر رمز المايك 🎙️ في كيبورد جوالك أو الكتابة هنا."
            );
          }
        };

        recognition.onresult = (event) => {
          let interimTranscript = "";
          let finalTranscript = "";
          const finalAlternatives: string[] = [];

          for (let i = event.resultIndex; i < event.results.length; i++) {
            const result = event.results[i];
            const primary = result[0]?.transcript?.trim() ?? "";
            if (result.isFinal) {
              for (let k = 0; k < result.length; k++) {
                const alt = result[k]?.transcript?.trim();
                if (alt) finalAlternatives.push(alt);
              }
              finalTranscript += (finalTranscript ? " " : "") + primary;
            } else {
              interimTranscript += (interimTranscript ? " " : "") + primary;
            }
          }

          if (interimTranscript) {
            latestInterimVoiceRef.current = interimTranscript;
            setInputValue(interimTranscript);
          }

          if (finalTranscript) {
            voiceSentRef.current = true;
            latestInterimVoiceRef.current = "";
            const candidates = Array.from(
              new Set([finalTranscript.trim(), ...finalAlternatives])
            );
            const bestSpoken = pickBestVoiceTranscript(candidates, menu);
            setInputValue("");
            void handleSendText(bestSpoken || finalTranscript.trim(), true, candidates);
            if (!isIOS) {
              recognition.stop();
            }
          }
        };

        recognitionRef.current = recognition;
        recognition.start();
      } catch {
        setIsListening(false);
        focusKeyboardMicWithTip(
          "اضغط على المربع وتحدث عبر رمز المايك 🎙️ في كيبورد جوالك مباشرة!"
        );
      }
    };

    launchRecognition(0);
  }

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  async function handleSendText(
    textToSend: string,
    appendUserBubble = true,
    voiceAlternatives: string[] = []
  ) {
    const trimmed = textToSend.trim();
    if (!trimmed || isBotTyping) return;

    setChatError(null);
    setVoiceTip(null);
    setLastFailedMessage(null);
    primeMobileSpeech();

    let nextHistory = messages;
    if (appendUserBubble) {
      const userMsg: ChatMessage = {
        id: `user-${Date.now()}`,
        role: "user",
        text: trimmed,
        timestamp: new Date().toISOString(),
      };
      nextHistory = [...messages, userMsg];
      setMessages(nextHistory);
      setInputValue("");
    }

    setIsBotTyping(true);
    try {
      const reply = await sendChatMessage(
        tableCode,
        trimmed,
        nextHistory,
        cart,
        voiceAlternatives
      );

      const actionsPayload =
        reply.cartActions?.map((a) => ({
          item: a.item,
          quantity: a.quantity,
          notes: a.notes,
        })) ?? [];

      const updatedCart =
        actionsPayload.length > 0
          ? mergeCartItems(cart, actionsPayload)
          : cart;

      if (actionsPayload.length > 0) {
        setOrderError(null);
        setCart(updatedCart);
        if (reply.suggestedItems?.some((s) => s.itemType === "مشروبات")) {
          hasSuggestedDrinkInCartRef.current = true;
        }
      }

      if (reply.issueReport) {
        void submitCustomerReport({
          orderId: activeOrder?.id,
          tableCode,
          tags: reply.issueReport.tags,
          comment: trimmed,
        }).catch(() => {
          // Non-blocking background sync
        });
      }

      if (reply.charcoalRequest) {
        void requestCharcoalService({
          tableCode,
          label: reply.charcoalRequest.label,
          notes: reply.charcoalRequest.notes,
        }).catch(() => {
          // Non-blocking background sync
        });
      }

      if (reply.confirmOrderIntent) {
        if (updatedCart.length === 0) {
          const emptyCartText =
            "سلتكم لا تزال فارغة — تفضلوا باختيار طبقكم المفضل أولاً (مثلاً: فاهيتا أو ليمون ونعنع) ✦";
          setMessages((prev) => [
            ...prev,
            {
              id: `bot-empty-${Date.now()}`,
              role: "bot",
              text: emptyCartText,
              timestamp: new Date().toISOString(),
              quickReplies: DEFAULT_SUGGESTIONS,
            },
          ]);
          speakText(emptyCartText);
        } else {
          await submitOrderNow(updatedCart, orderNotes);
        }
      } else {
        setMessages((prev) => [...prev, reply]);
        speakText(reply.text);
      }
    } catch (err) {
      setChatError(
        err instanceof Error ? err.message : "تعذّر الوصول للنادل الذكي الآن"
      );
      setLastFailedMessage(trimmed);
    } finally {
      setIsBotTyping(false);
    }
  }

  const latestQuickReplies = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === "bot" && messages[i].quickReplies?.length) {
        return messages[i].quickReplies!;
      }
    }
    return DEFAULT_SUGGESTIONS;
  }, [messages]);

  if (loading) {
    return (
      <div className="mx-auto flex min-h-[100dvh] w-full max-w-md items-center justify-center p-4">
        <LoadingState message={`أهلاً بكم في ${RESTAURANT_FULL_NAME}...`} />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="mx-auto flex min-h-[100dvh] w-full max-w-md items-center justify-center p-4">
        <ErrorState
          title="تعذّر فتح قائمة الطاولة"
          description={loadError}
          onRetry={handleRetryLoad}
        />
      </div>
    );
  }

  return (
    <div className="relative min-h-[100dvh] bg-[#14100b] sm:flex sm:items-center sm:justify-center sm:px-4 sm:py-5">
      {/* Clean Text-Free Baron Palace Lounge Backdrop on Desktop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 hidden bg-cover bg-center opacity-40 sm:block"
        style={{ backgroundImage: "url('/brand/bg-hall.jpg')" }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 hidden bg-gradient-to-b from-[#17120c]/75 via-[#130f0a]/80 to-[#0e0b08]/90 sm:block"
      />

      {/* Unified Royal Espresso-Gold & Silk-Ivory Concierge Frame */}
      <div className="fixed inset-0 z-10 flex w-full flex-col overflow-hidden bg-[#faf6ee] sm:relative sm:h-[88dvh] sm:min-h-[640px] sm:max-w-[460px] sm:rounded-[30px] sm:border-2 sm:border-[#c8a055]/75 sm:shadow-[0_28px_80px_rgba(0,0,0,0.55)]">
        {/* Royal Espresso & Champagne-Gold Header */}
        <header className="relative z-10 shrink-0 border-b border-[#c8a055]/55 bg-gradient-to-l from-[#1c1610] via-[#17120c] to-[#120e09] px-3 pb-3 pt-3 text-[#faf3e6] shadow-[0_8px_24px_rgba(14,10,6,0.28)] sm:px-4 sm:pb-3.5 sm:pt-3.5">
          <div className="flex items-center justify-between gap-1.5">
            <button
              type="button"
              onClick={() => setViewMode("chat")}
              className="min-w-0 text-right transition hover:opacity-90"
            >
              <BrandTitle compact dark />
              <p className="mt-0.5 hidden text-[11px] text-[#d5c6a8] sm:block">
                {RESTAURANT_SUBTITLE}
              </p>
            </button>

            <div className="flex shrink-0 items-center gap-1.5">
              <span className="rounded-pill border border-[#c8a055]/65 bg-[#2a2117] px-2.5 py-1.5 text-xs font-bold text-[#f2d48e] sm:px-3">
                طاولة {tableCode}
              </span>

              <button
                type="button"
                data-active={isMenuOpen}
                onClick={() => setIsMenuOpen(true)}
                aria-label="عرض المنيو"
                className="btn-luxury inline-flex min-h-[44px] items-center gap-1.5 rounded-[14px] px-2.5 py-2 text-xs font-bold sm:px-3"
              >
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                <span>المنيو</span>
              </button>

              <button
                type="button"
                data-active={isCartOpen}
                onClick={() => setIsCartOpen(true)}
                aria-label={`فتح السلة (${cartCount} أصناف)`}
                className="btn-luxury relative inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-[14px] px-3 py-2 text-xs font-bold"
              >
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                {cartCount > 0 ? (
                  <span
                    className={`inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[11px] font-bold ${
                      isCartOpen
                        ? "bg-white text-brand-dark"
                        : "bg-brand-dark text-white"
                    }`}
                  >
                    {cartCount}
                  </span>
                ) : null}
              </button>
            </div>
          </div>

          {activeOrder && viewMode === "chat" ? (
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setViewMode("order")}
                className="flex min-h-[42px] flex-1 items-center justify-between rounded-[14px] border border-[#c8a055]/60 bg-[#261e15]/95 px-3.5 py-2 text-xs font-bold text-[#f7e7c0] transition hover:bg-[#31261a]"
              >
                <span className="flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-[#e6c378]" aria-hidden="true" />
                  طلبكم #{activeOrder.orderNumber} · {STATUS_LABEL[activeOrder.status]}
                </span>
                <span className="text-[#e6c378] underline">متابعة الحالة ←</span>
              </button>
              {activeOrder.items.some((item) => item.station === "shisha") ? (
                <button
                  type="button"
                  disabled={isBotTyping}
                  onClick={() => void handleSendText("فحم للأرجيلة")}
                  className="btn-luxury inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-[14px] px-3 py-2 text-xs font-bold"
                >
                  <span>🔥 طلب فحم</span>
                </button>
              ) : null}
            </div>
          ) : null}
        </header>

        {/* Main Body: Soft Silk-Ivory & Champagne Palace Canvas */}
        <div className="relative min-h-0 flex-1 overflow-hidden bg-gradient-to-b from-[#fcf9f3] via-[#f8f2e6] to-[#f1e7d5]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-[0.06]"
            style={{ backgroundImage: "url('/brand/bg-courtyard.jpg')" }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(200,160,85,0.12),transparent_48%),radial-gradient(circle_at_bottom_left,rgba(185,147,76,0.10),transparent_45%)]"
          />

          {viewMode === "order" && activeOrder ? (
            <main className="relative z-10 h-full overflow-y-auto px-4 py-5">
              <OrderStatusTracker
                order={activeOrder}
                feedback={orderFeedback}
                onFeedbackSubmitted={(fb) => setOrderFeedback(fb)}
                onBackToChat={() => setViewMode("chat")}
              />
            </main>
          ) : (
            <main className="relative z-10 h-full space-y-3.5 overflow-y-auto px-3.5 py-4 sm:px-4">
              {/* Compact Luxury Welcome Strip */}
              <section
                aria-label="ترحيب قصر البارون"
                className="relative overflow-hidden rounded-[20px] border border-[#c8a055]/50 bg-white/90 px-4 py-3 shadow-[0_6px_22px_rgba(120,90,40,0.08)] backdrop-blur-sm"
              >
                <BaronCorners gold />
                <div className="relative z-10 flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/brand/baron-crest.jpg"
                    alt="شعار قصر البارون"
                    className="h-12 w-12 shrink-0 rounded-[12px] border border-[#c8a055]/75 object-cover shadow-sm"
                  />
                  <div className="min-w-0 flex-1 text-right">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <p className="luxury-italic text-sm font-bold text-brand-dark">
                        {RESTAURANT_FULL_NAME}
                      </p>
                      <span className="inline-flex items-center gap-1 rounded-pill bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        متصل
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs font-medium text-brand-sage">
                      {RESTAURANT_SUBTITLE} · طاولة {tableCode}
                    </p>
                  </div>
                </div>
              </section>

              <div
                role="log"
                aria-live="polite"
                aria-label="محادثة النادل الذكي"
                className="space-y-3.5 pb-2"
              >
                {messages.map((msg) => {
                  const isUser = msg.role === "user";
                  return (
                    <div
                      key={msg.id}
                      className={`chat-msg-enter flex flex-col ${
                        isUser ? "items-start" : "items-end"
                      }`}
                    >
                      <div
                        className={`max-w-[90%] px-4 py-3.5 text-sm leading-[1.8] text-brand-dark ${
                          isUser
                            ? "rounded-[20px] rounded-tr-[6px] border border-[#c8a055]/65 bg-gradient-to-br from-[#f2e4c8] to-[#e7d4b0] shadow-[0_6px_18px_rgba(140,104,45,0.12)]"
                            : "rounded-[20px] rounded-tl-[6px] border border-[#dfd2b8] bg-white/95 shadow-[0_6px_20px_rgba(20,16,10,0.06)]"
                        }`}
                      >
                        <div className="mb-1.5 flex items-center justify-between gap-3">
                          <span className="flex items-center gap-1.5 text-[11px] font-bold text-[#7c5e25]">
                            {isUser ? (
                              <>
                                <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#1a140e] text-[9px] text-[#f2d48e]">
                                  {tableCode}
                                </span>
                                <span>طاولة {tableCode}</span>
                              </>
                            ) : (
                              <>
                                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[#c8a055]/65 bg-[#faf1dd]">
                                  <Sparkles
                                    className="h-3 w-3 text-[#9a752e]"
                                    aria-hidden="true"
                                  />
                                </span>
                                <span>النادل الخاص · قصر البارون</span>
                              </>
                            )}
                          </span>
                          <span className="text-[10px] font-medium text-brand-sage/80">
                            {formatMessageTime(msg.timestamp)}
                          </span>
                        </div>

                        <p className="whitespace-pre-line text-[13.5px] leading-[1.85] text-brand-dark sm:text-sm">
                          {msg.text}
                        </p>

                        {msg.cartActions && msg.cartActions.length > 0 ? (
                          <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-[#c8a055]/25 pt-2.5">
                            {msg.cartActions.map((act, idx) => (
                              <span
                                key={`${act.item.id}-${idx}`}
                                className="inline-flex items-center gap-1.5 rounded-pill border border-[#c8a055]/55 bg-[#fbf3e1] px-3 py-1 text-[11px] font-bold text-brand-dark"
                              >
                                <Check
                                  className="h-3.5 w-3.5 text-emerald-700"
                                  aria-hidden="true"
                                />
                                أُضيف للسلة: {act.item.name}
                                {act.notes ? ` (${act.notes})` : ""}
                              </span>
                            ))}
                          </div>
                        ) : null}

                        {msg.serviceTag ? (
                          <div className="mt-2.5 rounded-[12px] border border-[#c8a055]/50 bg-[#fbf3e1] px-3 py-2 text-[11px] font-bold text-brand-dark">
                            ✦ {msg.serviceTag}
                          </div>
                        ) : null}

                        {msg.orderId && activeOrder?.id === msg.orderId ? (
                          <button
                            type="button"
                            onClick={() => setViewMode("order")}
                            className="btn-luxury mt-3 flex min-h-[44px] w-full items-center justify-between rounded-[14px] px-3.5 py-2 text-xs font-bold"
                          >
                            <span>
                              حالة الطلب الآن: {STATUS_LABEL[activeOrder.status]}
                            </span>
                            <span className="underline">التفاصيل ←</span>
                          </button>
                        ) : null}
                      </div>

                      {msg.requestFeedbackForOrderId ? (
                        <div className="mt-2.5 w-full">
                          <FeedbackCard
                            orderId={msg.requestFeedbackForOrderId}
                            tableCode={tableCode}
                            existingFeedback={
                              activeOrder?.id === msg.requestFeedbackForOrderId
                                ? orderFeedback
                                : chatFeedbackByTarget[
                                    msg.requestFeedbackForOrderId
                                  ] ?? null
                            }
                            onSubmitted={(fb) => {
                              if (
                                activeOrder?.id ===
                                msg.requestFeedbackForOrderId
                              ) {
                                setOrderFeedback(fb);
                              } else if (msg.requestFeedbackForOrderId) {
                                const targetKey = msg.requestFeedbackForOrderId;
                                setChatFeedbackByTarget((prev) => ({
                                  ...prev,
                                  [targetKey]: fb,
                                }));
                              }
                            }}
                          />
                        </div>
                      ) : null}

                      {msg.suggestedItems && msg.suggestedItems.length > 0 ? (
                        <div className="mt-2.5 w-full space-y-2">
                          <p className="px-1 text-[11px] font-bold text-[#7c5e25]">
                            ✦ اختر وأضف بضغطة واحدة
                          </p>
                          {msg.suggestedItems.map((suggested) => {
                            const freshItem =
                              menuById.get(suggested.id) ?? suggested;
                            return (
                              <MenuItemCard
                                key={freshItem.id}
                                item={freshItem}
                                onAdd={handleAddToCart}
                                quantityInCart={getItemQtyInCart(freshItem.id)}
                                compact
                              />
                            );
                          })}
                        </div>
                      ) : null}
                    </div>
                  );
                })}

                {isBotTyping ? (
                  <div className="chat-msg-enter flex items-end justify-end">
                    <div
                      aria-label="النادل الخاص يكتب الآن"
                      className="flex items-center gap-2.5 rounded-[20px] rounded-tl-[6px] border border-[#dfd2b8] bg-white/95 px-4 py-3 shadow-[0_6px_18px_rgba(20,16,10,0.06)]"
                    >
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[#c8a055]/60 bg-[#faf1dd]">
                        <Sparkles
                          className="h-3 w-3 text-[#9a752e]"
                          aria-hidden="true"
                        />
                      </span>
                      <span className="text-xs font-bold text-brand-dark">
                        النادل الخاص يجهز الرد
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="typing-dot-1 h-1.5 w-1.5 rounded-full bg-[#b9934c]" />
                        <span className="typing-dot-2 h-1.5 w-1.5 rounded-full bg-[#b9934c]" />
                        <span className="typing-dot-3 h-1.5 w-1.5 rounded-full bg-[#b9934c]" />
                      </span>
                    </div>
                  </div>
                ) : null}

                {chatError ? (
                  <ErrorState
                    title="تعذّر إرسال الرسالة"
                    description={chatError}
                    onRetry={
                      lastFailedMessage
                        ? () => handleSendText(lastFailedMessage, false)
                        : undefined
                    }
                  />
                ) : null}

                <div ref={messagesEndRef} />
              </div>
            </main>
          )}
        </div>

        {/* Soft Floating Champagne-Pearl Bottom Composer Dock */}
        {viewMode === "chat" ? (
          <div className="z-20 shrink-0 border-t border-[#c8a055]/40 bg-[#fcf8f0]/96 px-3 pb-[max(12px,env(safe-area-inset-bottom))] pt-2.5 shadow-[0_-8px_24px_rgba(120,90,40,0.08)] backdrop-blur-md">
              {cartCount > 0 ? (
                <div className="mb-2.5 flex items-center justify-between gap-2 rounded-[16px] border border-[#c8a055]/65 bg-gradient-to-l from-[#1c1610] to-[#261e15] px-3.5 py-2 text-[#faf3e6] shadow-sm">
                  <button
                    type="button"
                    onClick={() => setIsCartOpen(true)}
                    className="min-h-[42px] flex-1 text-right text-xs font-bold text-[#f2d48e]"
                  >
                    <span className="ml-1.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#e6c378] px-1.5 text-[11px] font-bold text-[#141414]">
                      {cartCount}
                    </span>
                    طلبكم بالسلة · {cartTotal} {CURRENCY_LABEL}
                  </button>
                  <button
                    type="button"
                    disabled={isSubmittingOrder}
                    onClick={() => void submitOrderNow(cart, orderNotes)}
                    className="btn-luxury min-h-[42px] shrink-0 rounded-[12px] px-4 py-2 text-xs font-bold disabled:opacity-60"
                  >
                    إرسال الطلب للكابتن ✓
                  </button>
                </div>
              ) : null}

              {isListening ? (
                <div
                  role="status"
                  aria-live="polite"
                  className="mb-2 flex items-center justify-between gap-2 rounded-pill border border-red-200 bg-red-50/95 px-3.5 py-1.5 text-xs font-bold text-red-800"
                >
                  <span className="flex items-center gap-2">
                    <span className="h-2 w-2 shrink-0 animate-ping rounded-full bg-red-600" />
                    <span>جاري الاستماع باللهجة الفلسطينية... تحدث بطلبك</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => recognitionRef.current?.stop()}
                    className="rounded-pill bg-red-600 px-2.5 py-0.5 text-[11px] font-bold text-white"
                  >
                    إيقاف وإرسال
                  </button>
                </div>
              ) : voiceTip ? (
                <div
                  role="status"
                  aria-live="polite"
                  className="mb-2 flex items-center justify-between gap-2 rounded-[14px] border border-[#b9934c]/60 bg-brand-gold-soft/95 px-3 py-2 text-[11px] font-bold text-brand-dark"
                >
                  <span>🎙️ {voiceTip}</span>
                  <button
                    type="button"
                    aria-label="إغلاق التنبيه"
                    onClick={() => setVoiceTip(null)}
                    className="shrink-0 rounded-full p-1 hover:bg-black/5"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <div
                  className="no-scrollbar mb-2 flex gap-1.5 overflow-x-auto pb-0.5"
                  aria-label="اقتراحات سريعة"
                >
                  {latestQuickReplies.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      disabled={isBotTyping}
                      onClick={() => handleSendText(suggestion)}
                      className="btn-luxury min-h-[40px] shrink-0 rounded-pill px-3.5 py-1.5 text-xs font-bold disabled:opacity-50"
                    >
                      <span className="ml-1 text-[#b9934c]" aria-hidden="true">
                        ✦
                      </span>
                      {suggestion}
                    </button>
                  ))}
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSendText(inputValue);
                }}
                className="flex items-center gap-1.5 rounded-[22px] border border-[#c8a055]/60 bg-white p-1.5 shadow-[0_4px_14px_rgba(120,90,40,0.08)] transition focus-within:border-[#8f6d2e] focus-within:ring-2 focus-within:ring-[#c8a055]/25"
              >
                <label htmlFor="chat-input" className="sr-only">
                  اكتب طلبك أو سؤالك للنادل الذكي
                </label>
                <button
                  type="button"
                  onClick={startVoiceInput}
                  disabled={isBotTyping}
                  data-active={isListening}
                  aria-label={isListening ? "إيقاف التسجيل الصوتي" : "التحدث للنادل الذكي"}
                  aria-pressed={isListening}
                  className={`inline-flex min-h-[44px] w-[44px] shrink-0 items-center justify-center rounded-full transition disabled:opacity-50 ${
                    isListening
                      ? "border border-red-600 bg-red-600 text-white shadow-sm"
                      : "btn-luxury"
                  }`}
                >
                  {isListening ? (
                    <MicOff className="h-5 w-5 animate-pulse" aria-hidden="true" />
                  ) : (
                    <Mic className="h-5 w-5" aria-hidden="true" />
                  )}
                </button>
                <input
                  ref={chatInputRef}
                  id="chat-input"
                  type="text"
                  enterKeyHint="send"
                  autoComplete="off"
                  value={inputValue}
                  onChange={(e) => {
                    setInputValue(e.target.value);
                    if (voiceTip) setVoiceTip(null);
                  }}
                  placeholder="اطلب ما تشتهي أو اسأل النادل..."
                  className="min-h-[44px] min-w-0 flex-1 bg-transparent px-2 text-base text-brand-dark placeholder:text-brand-sage/85 focus:outline-none sm:text-sm"
                />
                <button
                  type="button"
                  onClick={() => {
                    setVoiceOutputEnabled((enabled) => {
                      const next = !enabled;
                      if (!next && typeof window !== "undefined" && "speechSynthesis" in window) {
                        window.speechSynthesis.cancel();
                      }
                      return next;
                    });
                  }}
                  aria-label={voiceOutputEnabled ? "كتم صوت ردود النادل" : "تشغيل صوت ردود النادل"}
                  aria-pressed={voiceOutputEnabled}
                  className="btn-luxury inline-flex min-h-[44px] w-[44px] shrink-0 items-center justify-center rounded-full"
                  title={voiceOutputEnabled ? "الصوت مفعل (اضغط للكتم)" : "الصوت مكتوم (اضغط للتشغيل)"}
                >
                  {voiceOutputEnabled ? (
                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <VolumeX className="h-4 w-4 opacity-55" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="submit"
                  disabled={!inputValue.trim() || isBotTyping}
                  aria-label="إرسال الرسالة"
                  className="btn-luxury inline-flex min-h-[44px] min-w-[64px] shrink-0 items-center justify-center gap-1.5 rounded-full px-4 text-xs font-bold shadow-sm disabled:opacity-45"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  <span>إرسال</span>
                </button>
              </form>
            </div>
        ) : null}
      </div>

      {/* Full Printed-Style Baron Palace Menu Modal */}
      {isMenuOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-2 pb-[max(12px,env(safe-area-inset-bottom))] backdrop-blur-[4px] sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="منيو قصر البارون الكامل"
        >
          <div
            className="fixed inset-0"
            onClick={closeMenuModal}
            aria-hidden="true"
          />
          <div className="relative z-10 flex max-h-[84dvh] w-full max-w-lg flex-col overflow-hidden rounded-[24px] border-2 border-[#c8a055]/85 bg-[#15110c] text-[#faf3e6] shadow-[0_24px_70px_rgba(0,0,0,0.55)]">
            {/* Clean Text-Free Baron Palace Atmospheric Background */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-55"
              style={{ backgroundImage: `url('${menuBackdropImage}')` }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#140f0a]/65 via-[#120e09]/74 to-[#0d0a06]/84"
            />
            <BaronCorners gold />

            {/* Printed Menu Header */}
            <div className="relative z-10 flex shrink-0 items-center justify-between border-b border-[#c8a055]/40 px-4 py-3.5 sm:px-5 sm:py-4">
              <div className="flex items-center gap-3">
                <BaronEmblem className="h-11 w-11" />
                <div>
                  <p className="luxury-italic text-sm font-bold text-[#e6c378]">
                    {RESTAURANT_FULL_NAME}
                  </p>
                  <p
                    dir="ltr"
                    className="text-[11px] font-bold tracking-[0.22em] text-[#d5c6a8]"
                  >
                    ✦ MENU ✦
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeMenuModal}
                aria-label="إغلاق المنيو"
                className="btn-luxury inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-box"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {/* Category Tabs (Horizontal Scroll Left/Right) */}
            <div className="relative z-10 flex shrink-0 items-center gap-1.5 border-b border-[#c8a055]/30 bg-black/35 px-2.5 py-2.5">
              <button
                type="button"
                aria-label="تمرير التصنيفات لليمين"
                onClick={() =>
                  categoryScrollRef.current?.scrollBy({
                    left: 160,
                    behavior: "smooth",
                  })
                }
                className="btn-luxury hidden min-h-[40px] min-w-[36px] shrink-0 items-center justify-center rounded-full sm:inline-flex"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <div
                ref={categoryScrollRef}
                onWheel={(e) => {
                  if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                    e.currentTarget.scrollLeft += e.deltaY;
                  }
                }}
                className="no-scrollbar flex flex-1 flex-nowrap items-center gap-2 overflow-x-auto scroll-smooth py-0.5"
              >
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    data-active={selectedCategory === cat}
                    onClick={() => setSelectedCategory(cat)}
                    className="btn-luxury min-h-[44px] shrink-0 whitespace-nowrap rounded-pill px-4 py-2 text-xs font-bold"
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <button
                type="button"
                aria-label="تمرير التصنيفات لليسار"
                onClick={() =>
                  categoryScrollRef.current?.scrollBy({
                    left: -160,
                    behavior: "smooth",
                  })
                }
                className="btn-luxury hidden min-h-[40px] min-w-[36px] shrink-0 items-center justify-center rounded-full sm:inline-flex"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Printed Menu Items List */}
            <div className="relative z-10 min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4 pb-6">
              {groupedFilteredMenu.length === 0 ? (
                <EmptyState
                  title="لا توجد أصناف في هذا التصنيف"
                  description="جرّب اختيار تصنيف آخر من القائمة."
                />
              ) : (
                groupedFilteredMenu.map((group) => (
                  <section key={group.category} aria-label={group.category}>
                    <BaronSectionDivider title={group.category} dark />
                    <div className="mt-1">
                      {group.items.map((item) => (
                        <MenuItemCard
                          key={item.id}
                          item={item}
                          variant="printed"
                          onAdd={handleAddToCart}
                          quantityInCart={getItemQtyInCart(item.id)}
                        />
                      ))}
                    </div>
                  </section>
                ))
              )}
            </div>

            {cartCount > 0 ? (
              <div className="relative z-10 flex shrink-0 items-center justify-between gap-2 border-t border-[#c8a055]/45 bg-[#120e09]/95 px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3">
                <span className="text-xs font-bold text-[#e6c378]">
                  طلبكم: {cartCount} أصناف · {cartTotal} {CURRENCY_LABEL}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    closeMenuModal();
                    setIsCartOpen(true);
                  }}
                  className="btn-luxury min-h-[44px] rounded-[12px] px-4 py-2 text-xs font-bold"
                >
                  مراجعة السلة ←
                </button>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Cart Bottom Sheet */}
      <CartBottomSheet
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        items={cart}
        orderNotes={orderNotes}
        onOrderNotesChange={setOrderNotes}
        onUpdateQuantity={handleUpdateQuantity}
        onUpdateItemNotes={handleUpdateItemNotes}
        onRemoveItem={handleRemoveItem}
        onConfirm={() => void submitOrderNow(cart, orderNotes)}
        isSubmitting={isSubmittingOrder}
        error={orderError}
      />
    </div>
  );
}
