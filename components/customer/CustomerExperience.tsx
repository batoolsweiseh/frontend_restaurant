"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Mic,
  MicOff,
  Minus,
  Plus,
  Search,
  Send,
  ShoppingBag,
  Trash2,
  UtensilsCrossed,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  checkServerTranscriptionAvailable,
  confirmOrder,
  fetchTtsAudioUrl,
  getDrinkPairingForAddedItem,
  getFeedbackForOrder,
  getInitialChatMessages,
  getLatestOrderForTable,
  getMenu,
  getOrderById,
  getTimeBasedSuggestions,
  pickBestVoiceTranscript,
  requestCharcoalService,
  sendChatMessage,
  submitCustomerReport,
  subscribeToStoreUpdates,
  transcribeVoiceAudio,
} from "@/lib/api";
import {
  CURRENCY_LABEL,
  RESTAURANT_FULL_NAME,
  RESTAURANT_NAME,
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
  AbuSalimAvatar,
  BaronSectionDivider,
  BrandTitle,
} from "@/components/ui/BrandTitle";
import { ItemVisual } from "@/components/ui/ItemVisual";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateViews";
import { FeedbackCard } from "./FeedbackCard";
import { MenuItemCard } from "./MenuItemCard";

function createClientChatMessage(
  role: ChatMessage["role"],
  text: string,
  prefix: string
): ChatMessage {
  return {
    id: `${prefix}-${Date.now()}`,
    role,
    text,
    timestamp: new Date().toISOString(),
  };
}
import { OrderStatusTracker } from "./OrderStatusTracker";

interface CustomerExperienceProps {
  tableCode: string;
}

type ActiveTab = "menu" | "waiter" | "cart" | "orders";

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
  new: "استلمنا طلبك",
  preparing: "قيد التحضير",
  ready: "جاهز",
};

function getOrderBadgeText(order: Order): string {
  if (order.approvalStatus === "pending") {
    return "بانتظار الكابتن";
  }
  return STATUS_LABEL[order.status];
}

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

  const [activeTab, setActiveTab] = useState<ActiveTab>("menu");
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState("الكل");
  const [menuSearch, setMenuSearch] = useState("");

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [isBotTyping, setIsBotTyping] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [voiceTip, setVoiceTip] = useState<string | null>(null);
  const [voiceOutputEnabled, setVoiceOutputEnabled] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(
    null
  );
  const [lastFailedMessage, setLastFailedMessage] = useState<string | null>(
    null
  );

  const [timeContext, setTimeContext] = useState<{
    periodLabel: string;
    suggestions: string[];
    featuredItemId: string;
  }>({
    periodLabel: "أطايب قصر البارون اليوم",
    suggestions: DEFAULT_SUGGESTIONS,
    featuredItemId: "menu-101",
  });

  const [cart, setCart] = useState<OrderItem[]>([]);
  const [orderNotes, setOrderNotes] = useState("");
  const [cartPopTick, setCartPopTick] = useState(0);
  const [addedToast, setAddedToast] = useState<string | null>(null);

  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);

  const [activeOrder, setActiveOrder] = useState<Order | null>(null);
  const [orderFeedback, setOrderFeedback] = useState<Feedback | null>(null);
  const [chatFeedbackByTarget, setChatFeedbackByTarget] = useState<
    Record<string, Feedback>
  >({});

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const categoryScrollRef = useRef<HTMLDivElement | null>(null);
  const readyNotifiedOrderIdsRef = useRef<Set<string>>(new Set());
  const hasSuggestedDrinkInCartRef = useRef(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const chatInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const latestInterimVoiceRef = useRef("");
  const voiceSentRef = useRef(false);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const speechSeqRef = useRef(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const voiceStopTimerRef = useRef<number | null>(null);
  const silencePollTimerRef = useRef<number | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const recorderCancelledRef = useRef(false);
  const serverTranscribeReadyRef = useRef(false);

  const showAddedFeedback = useCallback((itemName: string) => {
    setCartPopTick((t) => t + 1);
    setAddedToast(`✓ أُضيف «${itemName}» إلى سلتك`);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setAddedToast(null);
    }, 2200);
  }, []);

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
      if (latestOrder && latestOrder.status !== "ready") {
        setActiveOrder(latestOrder);
        const fb = await getFeedbackForOrder(latestOrder.id);
        setOrderFeedback(fb);
      } else {
        setActiveOrder(null);
        setOrderFeedback(null);
      }
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "تعذّر تحميل قائمة الطاولة"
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
    const hourTimer = window.setTimeout(() => {
      setTimeContext(getTimeBasedSuggestions(new Date().getHours()));
    }, 0);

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
        if (latestOrder && latestOrder.status !== "ready") {
          setActiveOrder(latestOrder);
          const fb = await getFeedbackForOrder(latestOrder.id);
          if (!cancelled) {
            setOrderFeedback(fb);
          }
        } else {
          setActiveOrder(null);
          setOrderFeedback(null);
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
      window.clearTimeout(hourTimer);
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
            refreshedOrder.approvalStatus !== "pending" &&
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
                text: `صحتين وعافية! طلبكم #${refreshedOrder.orderNumber} صار جاهز وفي طريقه لطاولتكم ✦\nسعدنا جداً بخدمتكم — خبرونا رأيكم وتقييمكم للأكل والضيافة ⭐`,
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
    if (activeTab === "waiter") {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isBotTyping, activeTab]);

  const menuById = useMemo(() => {
    const map = new Map<string, MenuItem>();
    for (const item of menu) {
      map.set(item.id, item);
    }
    return map;
  }, [menu]);

  const featuredTodayItem = useMemo(() => {
    const found = menuById.get(timeContext.featuredItemId);
    if (found && found.available) return found;
    return menuById.get("menu-39") ?? menu.find((m) => m.available) ?? null;
  }, [menuById, menu, timeContext.featuredItemId]);

  const popularPhotoDishes = useMemo(() => {
    const entries: { id: string; tag: string; fallbackImg: string }[] = [
      { id: "menu-39", tag: "الأكثر طلباً", fallbackImg: "/dishes/menu-39.jpg" },
      { id: "menu-150", tag: "مشاوي طازجة", fallbackImg: "/dishes/menu-150.jpg" },
      { id: "menu-101", tag: "طبق الشيف", fallbackImg: "/dishes/menu-101.jpg" },
      { id: "menu-1", tag: "فطور الصباح", fallbackImg: "/dishes/menu-1.jpg" },
      { id: "menu-223", tag: "مشروب منعش", fallbackImg: "/dishes/menu-223.jpg" },
    ];
    return entries
      .filter((entry) => entry.id !== featuredTodayItem?.id)
      .map((entry) => {
        const found = menuById.get(entry.id);
        if (!found || !found.available) return null;
        return {
          item: found,
          tag: entry.tag,
          photo: found.image.startsWith("/") ? found.image : entry.fallbackImg,
        };
      })
      .filter((x): x is { item: MenuItem; tag: string; photo: string } => Boolean(x));
  }, [menuById, featuredTodayItem?.id]);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(menu.map((m) => m.category)));
    return ["الكل", ...unique];
  }, [menu]);

  const filteredMenu = useMemo(() => {
    const search = menuSearch.trim().toLowerCase();
    return menu.filter((m) => {
      if (!search && selectedCategory !== "الكل" && m.category !== selectedCategory) {
        return false;
      }
      if (search) {
        return (
          m.name.toLowerCase().includes(search) ||
          (m.nameEn?.toLowerCase().includes(search) ?? false) ||
          m.description.toLowerCase().includes(search) ||
          m.category.toLowerCase().includes(search)
        );
      }
      return true;
    });
  }, [menu, selectedCategory, menuSearch]);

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

  function handleAddToCart(item: MenuItem) {
    setOrderError(null);
    const nextCart = mergeCartItems(cart, [{ item, quantity: 1 }]);
    setCart(nextCart);
    showAddedFeedback(item.name);

    if (item.station === "bar") {
      return;
    }

    if (
      activeTab === "waiter" &&
      !hasSuggestedDrinkInCartRef.current &&
      !nextCart.some((c) => c.station === "bar")
    ) {
      hasSuggestedDrinkInCartRef.current = true;
      void triggerDrinkPairing(item, nextCart);
    }
  }

  function handleDecreaseFromMenuCard(item: MenuItem) {
    setCart((prev) => {
      const revIdx = [...prev]
        .reverse()
        .findIndex((c) => c.menuItemId === item.id);
      if (revIdx < 0) return prev;
      const targetIdx = prev.length - 1 - revIdx;
      const next = prev
        .map((c, idx) =>
          idx === targetIdx ? { ...c, quantity: c.quantity - 1 } : c
        )
        .filter((c) => c.quantity > 0);
      if (next.length === 0) {
        hasSuggestedDrinkInCartRef.current = false;
      }
      return next;
    });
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
      setOrderNotes("");
      setActiveTab("orders");
      const orderConfirmationText = `شكراً لاختياركم ${RESTAURANT_NAME} ✦\nأرسلت طلبكم رقم #${created.orderNumber} لطاولة ${tableCode} للكابتن، وبمجرد اعتماده رح تشوفوا المراحل خطوة بخطوة: استلمنا طلبك ← قيد التحضير ← جاهز.`;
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

  function stopVoicePlayback() {
    speechSeqRef.current += 1;
    setSpeakingMessageId(null);

    if (audioPlayerRef.current) {
      try {
        audioPlayerRef.current.pause();
        audioPlayerRef.current.currentTime = 0;
      } catch {
        // Ignore audio element reset errors
      }
    }

    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore speechSynthesis cancel errors
      }
    }
  }

  function primeMobileSpeech() {
    if (typeof window === "undefined") return;

    if (!audioPlayerRef.current && typeof Audio !== "undefined") {
      try {
        const audio = new Audio();
        audio.preload = "auto";
        audioPlayerRef.current = audio;
      } catch {
        // Ignore Audio element warm-up errors
      }
    }

    if ("speechSynthesis" in window) {
      try {
        window.speechSynthesis.getVoices();
      } catch {
        // Ignore TTS warm-up error
      }
    }
  }

  async function speakText(
    text: string,
    options?: { force?: boolean; messageId?: string }
  ) {
    if (typeof window === "undefined") return;
    if (!options?.force && !voiceOutputEnabled) return;

    stopVoicePlayback();
    const seq = speechSeqRef.current;

    const speakWithBrowserFallback = () => {
      if (speechSeqRef.current !== seq || !("speechSynthesis" in window)) {
        setSpeakingMessageId(null);
        return;
      }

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
        utterance.onend = () => {
          if (speechSeqRef.current === seq) {
            setSpeakingMessageId(null);
          }
        };
        utterance.onerror = () => {
          if (speechSeqRef.current === seq) {
            setSpeakingMessageId(null);
          }
        };
        setSpeakingMessageId(options?.messageId ?? "__auto__");
        window.speechSynthesis.speak(utterance);
      } catch {
        if (speechSeqRef.current === seq) {
          setSpeakingMessageId(null);
        }
      }
    };

    const audioUrl = await fetchTtsAudioUrl(text);
    if (speechSeqRef.current !== seq) return;

    if (audioUrl && typeof Audio !== "undefined") {
      try {
        const player = audioPlayerRef.current ?? new Audio();
        audioPlayerRef.current = player;
        player.src = audioUrl;
        player.currentTime = 0;
        player.onended = () => {
          if (speechSeqRef.current === seq) {
            setSpeakingMessageId(null);
          }
        };
        player.onerror = () => {
          if (speechSeqRef.current === seq) {
            speakWithBrowserFallback();
          }
        };
        setSpeakingMessageId(options?.messageId ?? "__auto__");
        await player.play();
        return;
      } catch {
        // Autoplay or codec restriction on client — fall back to Web Speech
      }
    }

    speakWithBrowserFallback();
  }

  function focusKeyboardMicWithTip(tipMessage: string) {
    setVoiceTip(tipMessage);
    window.setTimeout(() => {
      chatInputRef.current?.focus();
    }, 30);
  }

  function stopMediaTracks() {
    if (silencePollTimerRef.current !== null) {
      window.clearInterval(silencePollTimerRef.current);
      silencePollTimerRef.current = null;
    }
    if (voiceStopTimerRef.current !== null) {
      window.clearTimeout(voiceStopTimerRef.current);
      voiceStopTimerRef.current = null;
    }
    if (audioContextRef.current) {
      void audioContextRef.current.close().catch(() => {
        // Ignore AudioContext close errors
      });
      audioContextRef.current = null;
    }
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }
  }

  function startBrowserSpeechRecognition(isIOS: boolean) {
    const Recognition =
      window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!Recognition) {
      focusKeyboardMicWithTip(
        "للتسجيل الصوتي المباشر استخدم Safari على الآيفون أو Chrome على الأندرويد — أو اضغط المايك 🎙️ في كيبورد الجوال الآن!"
      );
      return;
    }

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
          if (
            (event.error === "service-not-allowed" ||
              event.error === "language-not-supported" ||
              event.error === "network") &&
            serverTranscribeReadyRef.current
          ) {
            void startGroqMediaRecording(isIOS);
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
              "خدمة الصوت مشغولة مؤقتاً — يمكنك استخدام المايك 🎙️ في كيبورد الجوال أو الكتابة."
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

  async function startGroqMediaRecording(isIOS: boolean): Promise<"started" | "fallback" | "denied"> {
    if (
      typeof MediaRecorder === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      return "fallback";
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];
      recorderCancelledRef.current = false;

      const mimeCandidates = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/mp4",
        "audio/ogg;codecs=opus",
      ];
      const chosenMime =
        typeof MediaRecorder.isTypeSupported === "function"
          ? mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? ""
          : "";

      const recorder = chosenMime
        ? new MediaRecorder(stream, { mimeType: chosenMime })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        setIsListening(false);
        stopMediaTracks();
        mediaRecorderRef.current = null;

        if (recorderCancelledRef.current) {
          audioChunksRef.current = [];
          return;
        }

        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || chosenMime || "audio/webm",
        });
        audioChunksRef.current = [];

        if (blob.size < 250) {
          setVoiceTip("التسجيل قصير جداً — اضغط المايك واحكِ طلبك ثم اضغط إيقاف.");
          return;
        }

        setIsTranscribing(true);
        setVoiceTip("جاري سماع كلامك وتحويله...");
        void transcribeVoiceAudio(blob)
          .then(({ text, rawText, unavailable }) => {
            setIsTranscribing(false);
            if (unavailable) {
              setVoiceTip(null);
              startBrowserSpeechRecognition(isIOS);
              return;
            }
            if (!text) {
              setVoiceTip("لم يصل أي صوت واضح — جرّب التحدث قرب المايك.");
              return;
            }
            setVoiceTip(null);
            const alternatives =
              rawText && rawText !== text ? [text, rawText] : [];
            void handleSendText(text, true, alternatives);
          })
          .catch(() => {
            setIsTranscribing(false);
            setVoiceTip("تعذّر إرسال التسجيل الصوتي — يمكنك المحاولة مجدداً أو الكتابة.");
          });
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsListening(true);
      setVoiceTip("تحدّث الآن... سأفهم طلبك تلقائياً عند التوقف أو بضغط المايك");

      // Monitor speech RMS energy with adaptive noise floor so end syllables aren't clipped
      try {
        const AudioCtx =
          window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          if (ctx.state === "suspended") {
            void ctx.resume().catch(() => {
              // Ignore AudioContext resume errors
            });
          }
          audioContextRef.current = ctx;
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 512;
          source.connect(analyser);
          const samples = new Uint8Array(analyser.fftSize);
          let heardSpeech = false;
          let elapsedMs = 0;
          let silentMs = 0;
          let noiseSum = 0;
          let noiseSamples = 0;
          let stopScheduled = false;

          silencePollTimerRef.current = window.setInterval(() => {
            if (
              stopScheduled ||
              !mediaRecorderRef.current ||
              mediaRecorderRef.current.state !== "recording"
            ) {
              return;
            }
            elapsedMs += 150;
            analyser.getByteTimeDomainData(samples);
            let sumSq = 0;
            for (let i = 0; i < samples.length; i++) {
              const centered = (samples[i] - 128) / 128;
              sumSq += centered * centered;
            }
            const rms = Math.sqrt(sumSq / samples.length);

            if (elapsedMs <= 300) {
              noiseSum += rms;
              noiseSamples += 1;
            }
            const noiseFloor = noiseSamples > 0 ? noiseSum / noiseSamples : 0.005;
            const speechThreshold = Math.max(0.0085, Math.min(0.024, noiseFloor * 2.1));

            if (rms > speechThreshold) {
              heardSpeech = true;
              silentMs = 0;
            } else {
              silentMs += 150;
            }

            if (
              (heardSpeech && silentMs >= 2300 && elapsedMs >= 1500) ||
              (!heardSpeech && elapsedMs >= 8500)
            ) {
              stopScheduled = true;
              if (silencePollTimerRef.current !== null) {
                window.clearInterval(silencePollTimerRef.current);
                silencePollTimerRef.current = null;
              }
              window.setTimeout(() => {
                if (
                  mediaRecorderRef.current &&
                  mediaRecorderRef.current.state === "recording"
                ) {
                  mediaRecorderRef.current.stop();
                }
              }, 220);
            }
          }, 150);
        }
      } catch {
        // Silence detector is optional; manual stop + max timeout still work
      }

      voiceStopTimerRef.current = window.setTimeout(() => {
        if (
          mediaRecorderRef.current &&
          mediaRecorderRef.current.state !== "inactive"
        ) {
          mediaRecorderRef.current.stop();
        }
      }, 22000);

      return "started";
    } catch (err) {
      stopMediaTracks();
      const name = err instanceof DOMException ? err.name : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        focusKeyboardMicWithTip(
          isIOS
            ? "يرجى السماح بالمايكروفون لـ Safari أو استخدام المايك 🎙️ في كيبورد الآيفون."
            : "يرجى السماح بالمايكروفون من المتصفح أو استخدام رمز المايك 🎙️ في الكيبورد."
        );
        return "denied";
      }
      return "fallback";
    }
  }

  async function startVoiceInput() {
    if (isTranscribing) return;
    setChatError(null);
    primeMobileSpeech();

    if (isListening) {
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== "inactive"
      ) {
        mediaRecorderRef.current.stop();
        return;
      }
      recognitionRef.current?.stop();
      return;
    }

    setVoiceTip(null);

    if (typeof window === "undefined" || !window.isSecureContext) {
      focusKeyboardMicWithTip(
        "المايك المباشر يعمل على رابط HTTPS — تقدر الآن تضغط رمز المايك 🎙️ في كيبورد جوالك بالأسفل للتحدث بالعربي!"
      );
      return;
    }

    const ua = navigator.userAgent;
    const isIOS =
      /iPad|iPhone|iPod/i.test(ua) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

    // Prefer native browser SpeechRecognition first (supports ar-PS live dialect + 5 alternatives)
    // and fall back automatically to Groq Whisper MediaRecorder when unavailable or blocked.
    if (window.SpeechRecognition ?? window.webkitSpeechRecognition) {
      startBrowserSpeechRecognition(isIOS);
      return;
    }

    const hasGroqWhisper =
      serverTranscribeReadyRef.current ||
      (await checkServerTranscriptionAvailable());
    if (hasGroqWhisper) {
      await startGroqMediaRecording(isIOS);
      return;
    }

    startBrowserSpeechRecognition(isIOS);
  }

  useEffect(() => {
    void checkServerTranscriptionAvailable().then((ready) => {
      serverTranscribeReadyRef.current = ready;
    });
    const seqRef = speechSeqRef;
    const playerRef = audioPlayerRef;
    return () => {
      seqRef.current += 1;
      recorderCancelledRef.current = true;
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== "inactive"
      ) {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore recorder stop errors on unmount
        }
      }
      stopMediaTracks();
      recognitionRef.current?.abort();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (playerRef.current) {
        playerRef.current.pause();
        playerRef.current.removeAttribute("src");
      }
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

    setActiveTab("waiter");
    setChatError(null);
    setVoiceTip(null);
    setLastFailedMessage(null);
    primeMobileSpeech();

    let nextHistory = messages;
    if (appendUserBubble) {
      const userMsg = createClientChatMessage("user", trimmed, "user");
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
        showAddedFeedback(actionsPayload[0].item.name);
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
            "سلتكم لا تزال فارغة — تفضلوا باختيار طبقكم المفضل من المنيو أو بالضغط على الأصناف تحت ✦";
          setMessages((prev) => [
            ...prev,
            {
              id: `bot-empty-${Date.now()}`,
              role: "bot",
              text: emptyCartText,
              timestamp: new Date().toISOString(),
              quickReplies: timeContext.suggestions,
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
        err instanceof Error ? err.message : "تعذّر التواصل مع أبو سليم الآن"
      );
      setLastFailedMessage(trimmed);
    } finally {
      setIsBotTyping(false);
    }
  }

  const latestQuickReplies = useMemo(() => {
    if (messages.length <= 1) {
      return timeContext.suggestions;
    }
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === "bot" && messages[i].quickReplies?.length) {
        return messages[i].quickReplies!;
      }
    }
    return timeContext.suggestions;
  }, [messages, timeContext.suggestions]);

  if (loading) {
    return (
      <div className="mx-auto flex min-h-[100dvh] w-full max-w-md items-center justify-center bg-brand-cream p-4">
        <LoadingState message={`أهلاً بكم في ${RESTAURANT_FULL_NAME}...`} />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="mx-auto flex min-h-[100dvh] w-full max-w-md items-center justify-center bg-brand-cream p-4">
        <ErrorState
          title="تعذّر فتح قائمة الطاولة"
          description={loadError}
          onRetry={handleRetryLoad}
        />
      </div>
    );
  }

  return (
    <div className="relative min-h-[100dvh] bg-[#f7f2e7] sm:flex sm:items-center sm:justify-center sm:px-4 sm:py-4">
      {/* Soft Warm Cream Restaurant Shell */}
      <div className="fixed inset-0 z-10 flex w-full flex-col overflow-hidden bg-brand-cream sm:relative sm:h-[90dvh] sm:min-h-[660px] sm:max-w-[480px] sm:rounded-[28px] sm:border sm:border-[#dfd3ba] sm:shadow-[0_22px_55px_rgba(90,70,35,0.12)]">
        {/* Light Warm Header (No heavy dark blocks) */}
        <header className="relative z-20 shrink-0 border-b border-[#e8dfc8] bg-brand-surface px-4 py-3 text-brand-dark">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("menu")}
              className="min-w-0 text-right transition hover:opacity-85"
            >
              <BrandTitle compact />
            </button>

            <div className="flex shrink-0 items-center gap-2">
              <span className="rounded-pill border border-[#d9c7a1] bg-brand-gold-soft px-3 py-1.5 text-sm font-bold text-brand-dark">
                طاولة {tableCode}
              </span>

              <button
                type="button"
                onClick={() => setActiveTab("waiter")}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-pill border border-[#dfd3ba] bg-[#fdf9ef] pl-3 pr-1.5 py-1 text-xs font-bold text-brand-dark transition hover:border-[#b9934c]"
                aria-label="التحدث مع نادلكم أبو سليم"
              >
                <AbuSalimAvatar className="h-8 w-8" />
                <span className="flex items-center gap-1.5">
                  <span>أبو سليم</span>
                  <span
                    className="inline-block h-2 w-2 rounded-full bg-emerald-500"
                    title="متاح الآن لخدمتكم"
                  />
                </span>
              </button>
            </div>
          </div>

          {/* Live Order Ribbon (When an order is in progress) */}
          {activeOrder && activeTab !== "orders" ? (
            <button
              type="button"
              onClick={() => setActiveTab("orders")}
              className="mt-2.5 flex min-h-[44px] w-full items-center justify-between rounded-[14px] border border-[#c8a055]/50 bg-brand-gold-soft/80 px-3.5 py-2 text-sm font-bold text-brand-dark transition hover:bg-brand-gold-soft"
            >
              <span className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-[#8c6823]" aria-hidden="true" />
                طلبكم #{activeOrder.orderNumber} · {getOrderBadgeText(activeOrder)}
              </span>
              <span className="text-xs underline">تتبع الطلب ←</span>
            </button>
          ) : null}
        </header>

        {/* Gentle Add-to-Cart Toast */}
        {addedToast ? (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed left-1/2 top-20 z-50 -translate-x-1/2 whitespace-nowrap rounded-pill border border-[#b9934c] bg-brand-dark px-4 py-2 text-sm font-bold text-white shadow-soft"
          >
            {addedToast}
          </div>
        ) : null}

        {/* Main Creamy Scrollable Body */}
        <div className="relative min-h-0 flex-1 overflow-hidden bg-gradient-to-b from-[#faf7f0] to-[#f4ecdc]">
          {/* TAB 1: MENU (FOOD IS THE HERO!) */}
          {activeTab === "menu" ? (
            <main className="h-full space-y-5 overflow-y-auto px-4 py-4 pb-8">
              {/* Hero Dish Spotlight ("اقتراح اليوم" with real food photo) */}
              {featuredTodayItem ? (
                <section
                  aria-label="اقتراح اليوم"
                  className="overflow-hidden rounded-[22px] border border-[#dfd2b8] bg-white shadow-[0_10px_28px_rgba(90,70,35,0.08)]"
                >
                  <div className="relative h-48 w-full overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={
                        featuredTodayItem.image.startsWith("/") ||
                        featuredTodayItem.image.startsWith("http")
                          ? featuredTodayItem.image
                          : "/brand/dish-baron.jpg"
                      }
                      alt={featuredTodayItem.name}
                      className="h-full w-full object-cover"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent"
                    />
                    <span className="absolute right-3 top-3 rounded-pill bg-brand-cream/95 px-3 py-1 text-xs font-bold text-brand-dark shadow-sm">
                      ✦ {timeContext.periodLabel}
                    </span>
                    <div className="absolute bottom-3 right-3.5 left-3.5 flex items-end justify-between gap-2 text-white">
                      <div>
                        <p className="text-xs font-medium text-[#f5dfb0]">
                          اقتراح الشيف لكم اليوم
                        </p>
                        <h2 className="text-xl font-bold leading-tight">
                          {featuredTodayItem.name}
                        </h2>
                      </div>
                      <span className="shrink-0 rounded-pill bg-white px-3.5 py-1 text-sm font-bold text-brand-dark shadow-sm">
                        {featuredTodayItem.price} {CURRENCY_LABEL}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <p className="min-w-[180px] flex-1 text-sm leading-relaxed text-brand-sage">
                      {featuredTodayItem.description}
                    </p>
                    {getItemQtyInCart(featuredTodayItem.id) > 0 ? (
                      <div className="flex items-center gap-1.5 rounded-[14px] border border-[#b9934c]/55 bg-brand-cream p-1">
                        <button
                          type="button"
                          onClick={() => handleDecreaseFromMenuCard(featuredTodayItem)}
                          aria-label={`إنقاص كمية ${featuredTodayItem.name}`}
                          className="btn-luxury inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px]"
                        >
                          <Minus className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <span className="min-w-[28px] text-center text-base font-bold text-brand-dark">
                          {getItemQtyInCart(featuredTodayItem.id)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleAddToCart(featuredTodayItem)}
                          aria-label={`زيادة كمية ${featuredTodayItem.name}`}
                          className="btn-luxury inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px]"
                        >
                          <Plus className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleAddToCart(featuredTodayItem)}
                        className="btn-luxury inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[14px] px-5 py-2.5 text-sm font-bold"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        <span>أضف للسلة</span>
                      </button>
                    )}
                  </div>
                </section>
              ) : null}

              {/* Horizontal Photo Strip: "الأكثر طلباً" */}
              {popularPhotoDishes.length > 0 ? (
                <section aria-label="الأكثر طلباً">
                  <div className="mb-2.5 flex items-center justify-between">
                    <h2 className="text-lg font-bold text-brand-dark">
                      الأكثر طلباً في {RESTAURANT_NAME}
                    </h2>
                    <span className="text-xs font-bold text-brand-sage">
                      اسحب يميناً ويساراً
                    </span>
                  </div>

                  <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
                    {popularPhotoDishes.map(({ item, tag, photo }) => {
                      const qty = getItemQtyInCart(item.id);
                      return (
                        <article
                          key={item.id}
                          className="flex w-[196px] shrink-0 flex-col overflow-hidden rounded-[20px] border border-[#e3d7be] bg-white shadow-[0_6px_18px_rgba(90,70,35,0.06)]"
                        >
                          <div className="relative h-28 w-full overflow-hidden">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={photo}
                              alt={item.name}
                              className="h-full w-full object-cover"
                            />
                            <span className="absolute right-2.5 top-2.5 rounded-pill bg-white/95 px-2.5 py-0.5 text-[11px] font-bold text-brand-dark shadow-sm">
                              {tag}
                            </span>
                          </div>

                          <div className="flex flex-1 flex-col justify-between p-3">
                            <div>
                              <h3 className="text-base font-bold leading-snug text-brand-dark">
                                {item.name}
                              </h3>
                              <p className="mt-1 text-sm font-bold text-[#8c6823]">
                                {item.price} {CURRENCY_LABEL}
                              </p>
                            </div>

                            {qty > 0 ? (
                              <div className="mt-3 flex items-center justify-between rounded-[12px] border border-[#b9934c]/55 bg-brand-cream p-1">
                                <button
                                  type="button"
                                  onClick={() => handleDecreaseFromMenuCard(item)}
                                  aria-label={`إنقاص كمية ${item.name}`}
                                  className="btn-luxury inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px]"
                                >
                                  <Minus className="h-4 w-4" aria-hidden="true" />
                                </button>
                                <span className="text-base font-bold text-brand-dark">
                                  {qty}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleAddToCart(item)}
                                  aria-label={`زيادة كمية ${item.name}`}
                                  className="btn-luxury inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px]"
                                >
                                  <Plus className="h-4 w-4" aria-hidden="true" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleAddToCart(item)}
                                className="btn-luxury mt-3 inline-flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-[12px] px-3 py-2 text-sm font-bold"
                              >
                                <Plus className="h-4 w-4" aria-hidden="true" />
                                <span>أضف للسلة</span>
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              ) : null}

              {/* Warm Abu Salim Personal Host Card */}
              <section
                aria-label="أبو سليم نادلكم اليوم"
                className="flex items-center justify-between gap-3 rounded-[20px] border border-[#e3d7be] bg-white p-3.5 shadow-card"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <AbuSalimAvatar className="h-12 w-12" />
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 text-sm font-bold text-brand-dark">
                      <span>أهلاً فيكم، أنا أبو سليم نادلكم اليوم</span>
                      <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
                    </p>
                    <p className="mt-0.5 text-xs text-brand-sage">
                      محتارين شو تطلبوا؟ اسألوني أو خبروني عن ذوقكم
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab("waiter")}
                  className="btn-luxury min-h-[48px] shrink-0 rounded-[14px] px-3.5 py-2 text-xs font-bold"
                >
                  اسأل أبو سليم
                </button>
              </section>

              {/* Full Browsable Tap-to-Order Menu */}
              <section aria-label="قائمة الطعام الكاملة" className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold text-brand-dark">
                    قائمة الطعام كاملة
                  </h2>
                  <span className="text-xs font-bold text-brand-sage">
                    {filteredMenu.length} صنف
                  </span>
                </div>

                {/* Search Input */}
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-sage"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={menuSearch}
                    onChange={(e) => setMenuSearch(e.target.value)}
                    placeholder="ابحث عن أي طبق، مشروب، أو حلى..."
                    className="min-h-[48px] w-full rounded-[16px] border border-[#dfd3ba] bg-white pl-4 pr-10 text-base text-brand-dark placeholder:text-brand-sage focus:border-brand-dark focus:outline-none"
                  />
                </div>

                {/* Category Horizontal Scroll Pills */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="تمرير التصنيفات لليمين"
                    onClick={() =>
                      categoryScrollRef.current?.scrollBy({
                        left: 160,
                        behavior: "smooth",
                      })
                    }
                    className="btn-luxury hidden min-h-[44px] min-w-[40px] shrink-0 items-center justify-center rounded-full sm:inline-flex"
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
                        data-active={selectedCategory === cat && !menuSearch}
                        onClick={() => {
                          setMenuSearch("");
                          setSelectedCategory(cat);
                        }}
                        className="btn-luxury min-h-[48px] shrink-0 whitespace-nowrap rounded-pill px-4 py-2 text-sm font-bold"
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
                    className="btn-luxury hidden min-h-[44px] min-w-[40px] shrink-0 items-center justify-center rounded-full sm:inline-flex"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                {/* Dish Cards */}
                {groupedFilteredMenu.length === 0 ? (
                  <EmptyState
                    title="لم نجد صنفاً بهذا الاسم"
                    description="جرّب كلمة أخرى أو اسأل أبو سليم ليساعدك."
                    action={
                      <button
                        type="button"
                        onClick={() => {
                          setMenuSearch("");
                          setSelectedCategory("الكل");
                        }}
                        className="btn-luxury min-h-[48px] rounded-[14px] px-5 py-2.5 text-sm font-bold"
                      >
                        عرض كل الأصناف
                      </button>
                    }
                  />
                ) : (
                  <div className="space-y-5">
                    {groupedFilteredMenu.map((group) => (
                      <section key={group.category} aria-label={group.category}>
                        <BaronSectionDivider title={group.category} />
                        <div className="mt-2 space-y-3">
                          {group.items.map((item) => (
                            <MenuItemCard
                              key={item.id}
                              item={item}
                              onAdd={handleAddToCart}
                              onDecrease={handleDecreaseFromMenuCard}
                              quantityInCart={getItemQtyInCart(item.id)}
                            />
                          ))}
                        </div>
                      </section>
                    ))}
                  </div>
                )}
              </section>
            </main>
          ) : null}

          {/* TAB 2: WAITER ABU SALIM (CONVERSATION + TAP-TO-ADD CARDS) */}
          {activeTab === "waiter" ? (
            <div className="flex h-full flex-col">
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#e8dfc8] bg-white/80 px-4 py-2.5">
                <div className="flex items-center gap-2.5">
                  <AbuSalimAvatar className="h-10 w-10" />
                  <div>
                    <p className="flex items-center gap-1.5 text-sm font-bold text-brand-dark">
                      <span>أبو سليم · نادلكم الخاص</span>
                      <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
                    </p>
                    <p className="text-xs text-brand-sage">
                      {RESTAURANT_SUBTITLE} · طاولة {tableCode}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab("menu")}
                  className="btn-luxury min-h-[44px] rounded-[12px] px-3 py-1.5 text-xs font-bold"
                >
                  تصفّح المنيو
                </button>
              </div>

              <main className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
                <div
                  role="log"
                  aria-live="polite"
                  aria-label="محادثة أبو سليم"
                  className="space-y-4 pb-2"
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
                          className={`max-w-[92%] px-4 py-3.5 text-brand-dark ${
                            isUser
                              ? "rounded-[20px] rounded-tr-[6px] border border-[#d6c298] bg-[#f4e8cf] shadow-sm"
                              : "rounded-[20px] rounded-tl-[6px] border border-[#e3d7be] bg-white shadow-card"
                          }`}
                        >
                          <div className="mb-1.5 flex items-center justify-between gap-3">
                            <span className="flex items-center gap-2 text-xs font-bold text-[#7c5e25]">
                              {isUser ? (
                                <span>طاولة {tableCode}</span>
                              ) : (
                                <>
                                  <AbuSalimAvatar className="h-6 w-6" />
                                  <span>أبو سليم · قصر البارون</span>
                                </>
                              )}
                            </span>
                            <div className="flex items-center gap-2">
                              {!isUser ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (speakingMessageId === msg.id) {
                                      stopVoicePlayback();
                                      return;
                                    }
                                    primeMobileSpeech();
                                    void speakText(msg.text, {
                                      force: true,
                                      messageId: msg.id,
                                    });
                                  }}
                                  aria-label={
                                    speakingMessageId === msg.id
                                      ? "إيقاف صوت رسالة أبو سليم"
                                      : "استمع لرسالة أبو سليم"
                                  }
                                  aria-pressed={speakingMessageId === msg.id}
                                  className="btn-luxury inline-flex min-h-[30px] items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold"
                                >
                                  {speakingMessageId === msg.id ? (
                                    <>
                                      <VolumeX
                                        className="h-3.5 w-3.5"
                                        aria-hidden="true"
                                      />
                                      <span>إيقاف</span>
                                    </>
                                  ) : (
                                    <>
                                      <Volume2
                                        className="h-3.5 w-3.5"
                                        aria-hidden="true"
                                      />
                                      <span>استمع</span>
                                    </>
                                  )}
                                </button>
                              ) : null}
                              <span className="text-[11px] font-medium text-brand-sage">
                                {formatMessageTime(msg.timestamp)}
                              </span>
                            </div>
                          </div>

                          <p className="whitespace-pre-line text-[15px] leading-[1.85] text-brand-dark">
                            {msg.text}
                          </p>

                          {msg.cartActions && msg.cartActions.length > 0 ? (
                            <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-[#e8dfc8] pt-2.5">
                              {msg.cartActions.map((act, idx) => (
                                <span
                                  key={`${act.item.id}-${idx}`}
                                  className="inline-flex items-center gap-1.5 rounded-pill border border-[#c8a055]/55 bg-brand-gold-soft px-3 py-1 text-xs font-bold text-brand-dark"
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
                            <div className="mt-2.5 rounded-[12px] border border-[#c8a055]/50 bg-brand-gold-soft px-3 py-2 text-xs font-bold text-brand-dark">
                              ✓ {msg.serviceTag}
                            </div>
                          ) : null}

                          {msg.orderId && activeOrder?.id === msg.orderId ? (
                            <button
                              type="button"
                              onClick={() => setActiveTab("orders")}
                              className="btn-luxury mt-3 flex min-h-[48px] w-full items-center justify-between rounded-[14px] px-4 py-2 text-sm font-bold"
                            >
                              <span>
                                حالة الطلب الآن: {getOrderBadgeText(activeOrder)}
                              </span>
                              <span className="underline">تتبع الطلب ←</span>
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
                          <div className="mt-3 w-full space-y-2.5">
                            <p className="px-1 text-xs font-bold text-[#7c5e25]">
                              اضغط «أضف للسلة» مباشرة بدون كتابة:
                            </p>
                            {msg.suggestedItems.map((suggested) => {
                              const freshItem =
                                menuById.get(suggested.id) ?? suggested;
                              return (
                                <MenuItemCard
                                  key={freshItem.id}
                                  item={freshItem}
                                  onAdd={handleAddToCart}
                                  onDecrease={handleDecreaseFromMenuCard}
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
                        aria-label="أبو سليم يكتب الآن"
                        className="flex items-center gap-2.5 rounded-[20px] rounded-tl-[6px] border border-[#e3d7be] bg-white px-4 py-3 shadow-card"
                      >
                        <AbuSalimAvatar className="h-6 w-6" />
                        <span className="text-sm font-bold text-brand-dark">
                          أبو سليم يرد عليك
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

              {/* Time-based Suggestions & Voice/Text Composer */}
              <div className="shrink-0 border-t border-[#e8dfc8] bg-brand-surface px-3 py-2.5">
                {isListening ? (
                  <div
                    role="status"
                    aria-live="polite"
                    className="mb-2 flex items-center justify-between gap-2 rounded-pill border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-bold text-red-800"
                  >
                    <span className="flex items-center gap-2">
                      <span className="h-2 w-2 shrink-0 animate-ping rounded-full bg-red-600" />
                      <span>أبو سليم يسمعك الآن... احكي طلبك</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => recognitionRef.current?.stop()}
                      className="min-h-[36px] rounded-pill bg-red-600 px-3 py-1 text-xs font-bold text-white"
                    >
                      إيقاف وإرسال
                    </button>
                  </div>
                ) : voiceTip ? (
                  <div
                    role="status"
                    aria-live="polite"
                    className="mb-2 flex items-center justify-between gap-2 rounded-[14px] border border-[#b9934c]/60 bg-brand-gold-soft px-3 py-2 text-xs font-bold text-brand-dark"
                  >
                    <span>🎙️ {voiceTip}</span>
                    <button
                      type="button"
                      aria-label="إغلاق التنبيه"
                      onClick={() => setVoiceTip(null)}
                      className="shrink-0 rounded-full p-1 hover:bg-black/5"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <div
                    className="no-scrollbar mb-2 flex gap-1.5 overflow-x-auto pb-0.5"
                    aria-label="اقتراحات حسب الوقت"
                  >
                    {latestQuickReplies.map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        disabled={isBotTyping}
                        onClick={() => handleSendText(suggestion)}
                        className="btn-luxury min-h-[44px] shrink-0 rounded-pill px-4 py-2 text-sm font-bold disabled:opacity-50"
                      >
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
                  className="flex items-center gap-1.5 rounded-[20px] border border-[#d6c9ae] bg-white p-1.5 shadow-sm focus-within:border-brand-dark"
                >
                  <label htmlFor="chat-input" className="sr-only">
                    اكتب طلبك أو سؤالك لأبو سليم
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      void startVoiceInput();
                    }}
                    disabled={isBotTyping || isTranscribing}
                    data-active={isListening}
                    aria-label={
                      isTranscribing
                        ? "جاري معالجة الصوت"
                        : isListening
                          ? "إيقاف التسجيل الصوتي وإرسال الطلب"
                          : "التحدث مع أبو سليم"
                    }
                    aria-pressed={isListening}
                    className={`inline-flex min-h-[48px] w-[48px] shrink-0 items-center justify-center rounded-[14px] transition disabled:opacity-50 ${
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
                    placeholder={
                      isTranscribing
                        ? "جاري تحويل الصوت لأبو سليم..."
                        : isListening
                          ? "جاري الاستماع... اضغط المايك للإرسال"
                          : "احكي أو اكتب لأبو سليم..."
                    }
                    className="min-h-[48px] min-w-0 flex-1 bg-transparent px-2 text-base text-brand-dark placeholder:text-brand-sage focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = !voiceOutputEnabled;
                      setVoiceOutputEnabled(next);
                      if (next) {
                        primeMobileSpeech();
                      } else {
                        stopVoicePlayback();
                      }
                    }}
                    aria-label={
                      voiceOutputEnabled
                        ? "كتم صوت قراءة الردود"
                        : "تشغيل صوت قراءة الردود"
                    }
                    aria-pressed={voiceOutputEnabled}
                    className="btn-luxury inline-flex min-h-[48px] w-[48px] shrink-0 items-center justify-center rounded-[14px]"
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
                    className="btn-luxury inline-flex min-h-[48px] min-w-[68px] shrink-0 items-center justify-center gap-1.5 rounded-[14px] px-4 text-sm font-bold disabled:opacity-45"
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    <span>إرسال</span>
                  </button>
                </form>
              </div>
            </div>
          ) : null}

          {/* TAB 3: CART ("السلة") */}
          {activeTab === "cart" ? (
            <main className="flex h-full flex-col justify-between overflow-y-auto px-4 py-4">
              <div className="space-y-3 pb-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold text-brand-dark">
                    سلة طلبك · طاولة {tableCode}
                  </h2>
                  {cartCount > 0 ? (
                    <span className="rounded-pill bg-brand-gold-soft px-3 py-1 text-xs font-bold text-brand-dark">
                      {cartCount} أصناف
                    </span>
                  ) : null}
                </div>

                {cart.length === 0 ? (
                  <EmptyState
                    title="سلتك لا تزال فارغة"
                    description="اختر أطباقك بالصوَر من المنيو أو اطلب من أبو سليم ترشيح أطيب الأصناف."
                    icon={<ShoppingBag className="h-6 w-6" aria-hidden="true" />}
                    action={
                      <div className="flex flex-wrap justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveTab("menu")}
                          className="btn-luxury min-h-[48px] rounded-[14px] px-5 py-2.5 text-sm font-bold"
                        >
                          تصفّح المنيو
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveTab("waiter")}
                          className="btn-luxury min-h-[48px] rounded-[14px] px-5 py-2.5 text-sm font-bold"
                        >
                          اسأل أبو سليم
                        </button>
                      </div>
                    }
                  />
                ) : (
                  <>
                    {cart.map((item, idx) => {
                      const menuItem = menuById.get(item.menuItemId);
                      return (
                        <div
                          key={`${item.menuItemId}-${idx}`}
                          className="rounded-[20px] border border-[#e3d7be] bg-white p-4 shadow-card"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3">
                              {menuItem ? (
                                <ItemVisual
                                  image={menuItem.image}
                                  alt={item.name}
                                  size="sm"
                                />
                              ) : null}
                              <div>
                                <h3 className="text-base font-bold text-brand-dark">
                                  {item.name}
                                </h3>
                                <p className="mt-0.5 text-sm text-brand-sage">
                                  {item.price} {CURRENCY_LABEL} × {item.quantity} ={" "}
                                  <strong className="text-[#8c6823]">
                                    {item.price * item.quantity} {CURRENCY_LABEL}
                                  </strong>
                                </p>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleRemoveItem(idx)}
                              aria-label={`حذف ${item.name}`}
                              className="btn-luxury inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-[12px]"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>

                          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-2 rounded-[14px] border border-[#d9c7a1] bg-brand-cream p-1">
                              <button
                                type="button"
                                onClick={() => handleUpdateQuantity(idx, -1)}
                                aria-label={`إنقاص كمية ${item.name}`}
                                className="btn-luxury inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px]"
                              >
                                <Minus className="h-4 w-4" aria-hidden="true" />
                              </button>
                              <span className="min-w-[28px] text-center text-base font-bold text-brand-dark">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleUpdateQuantity(idx, 1)}
                                aria-label={`زيادة كمية ${item.name}`}
                                className="btn-luxury inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px]"
                              >
                                <Plus className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </div>

                            <input
                              type="text"
                              value={item.notes ?? ""}
                              onChange={(e) =>
                                handleUpdateItemNotes(idx, e.target.value)
                              }
                              placeholder="توصية خاصة (مثلاً: بدون بصل)"
                              className="min-h-[48px] min-w-[180px] flex-1 rounded-[14px] border border-[#dfd3ba] bg-brand-cream/70 px-3.5 text-sm text-brand-dark placeholder:text-brand-sage focus:border-brand-dark focus:outline-none"
                            />
                          </div>
                        </div>
                      );
                    })}

                    <div className="rounded-[20px] border border-[#e3d7be] bg-white p-4 shadow-card">
                      <label
                        htmlFor="cart-general-notes"
                        className="block text-sm font-bold text-brand-dark"
                      >
                        ملاحظات عامة للمائدة (اختياري)
                      </label>
                      <textarea
                        id="cart-general-notes"
                        rows={2}
                        value={orderNotes}
                        onChange={(e) => setOrderNotes(e.target.value)}
                        placeholder="مثلاً: تقديم المشروبات مع الأكل أو صوص إضافي"
                        className="mt-2 w-full rounded-[14px] border border-[#dfd3ba] bg-brand-cream/70 p-3 text-base text-brand-dark placeholder:text-brand-sage focus:border-brand-dark focus:outline-none sm:text-sm"
                      />
                    </div>
                  </>
                )}
              </div>

              {cart.length > 0 ? (
                <div className="sticky bottom-0 rounded-[20px] border border-[#c8a055]/60 bg-white p-4 shadow-[0_-6px_20px_rgba(90,70,35,0.08)]">
                  {orderError ? (
                    <p
                      role="alert"
                      className="mb-3 rounded-[12px] bg-red-50 px-3 py-2 text-sm font-bold text-red-800"
                    >
                      {orderError}
                    </p>
                  ) : null}
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-base font-bold text-brand-sage">
                      الإجمالي المستحق
                    </span>
                    <span className="text-xl font-bold text-brand-dark">
                      {cartTotal} {CURRENCY_LABEL}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={isSubmittingOrder}
                    onClick={() => void submitOrderNow(cart, orderNotes)}
                    className="btn-luxury inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-[16px] px-5 py-3 text-base font-bold disabled:opacity-60"
                  >
                    {isSubmittingOrder
                      ? "جاري إرسال طلبكم للكابتن..."
                      : "أرسل الطلب للكابتن ✓"}
                  </button>
                </div>
              ) : null}
            </main>
          ) : null}

          {/* TAB 4: ORDERS ("طلباتي" - 3-step live tracker + feedback) */}
          {activeTab === "orders" ? (
            <main className="h-full space-y-4 overflow-y-auto px-4 py-4">
              {activeOrder ? (
                <>
                  {activeOrder.items.some((i) => i.station === "shisha") ? (
                    <div className="flex items-center justify-between gap-2 rounded-[16px] border border-[#dfd2b8] bg-white px-4 py-3 shadow-card">
                      <span className="text-sm font-bold text-brand-dark">
                        تحتاج فحم أو تبديل راس للأرجيلة؟
                      </span>
                      <button
                        type="button"
                        disabled={isBotTyping}
                        onClick={() => void handleSendText("فحم للأرجيلة")}
                        className="btn-luxury min-h-[44px] shrink-0 rounded-[12px] px-3.5 py-2 text-xs font-bold"
                      >
                        🔥 طلب فحم
                      </button>
                    </div>
                  ) : null}

                  <OrderStatusTracker
                    order={activeOrder}
                    feedback={orderFeedback}
                    onFeedbackSubmitted={(fb) => setOrderFeedback(fb)}
                    onBackToChat={() => setActiveTab("menu")}
                  />
                </>
              ) : (
                <EmptyState
                  title="ما في طلبات قيد التنفيذ حالياً"
                  description="عند إرسال طلبك من السلة رح تقدر تتابع مراحله هون: استلمنا طلبك ← قيد التحضير ← جاهز."
                  icon={<ClipboardCheck className="h-6 w-6" aria-hidden="true" />}
                  action={
                    <div className="flex flex-wrap justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveTab("menu")}
                        className="btn-luxury min-h-[48px] rounded-[14px] px-5 py-2.5 text-sm font-bold"
                      >
                        تصفّح المنيو
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab("waiter")}
                        className="btn-luxury min-h-[48px] rounded-[14px] px-5 py-2.5 text-sm font-bold"
                      >
                        اسأل أبو سليم
                      </button>
                    </div>
                  }
                />
              )}
            </main>
          ) : null}
        </div>

        {/* Fixed 4-Button Bottom Navigation Bar: المنيو / أبو سليم / السلة / طلباتي */}
        <nav
          aria-label="التنقل الرئيسي للزبون"
          className="z-30 grid shrink-0 grid-cols-4 gap-1.5 border-t border-[#e8dfc8] bg-brand-surface px-2.5 pb-[max(10px,env(safe-area-inset-bottom))] pt-2 shadow-[0_-6px_20px_rgba(90,70,35,0.06)]"
        >
          <button
            type="button"
            data-active={activeTab === "menu"}
            onClick={() => setActiveTab("menu")}
            className="btn-luxury flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-[14px] px-1 py-1.5 text-xs font-bold"
          >
            <UtensilsCrossed className="h-5 w-5" aria-hidden="true" />
            <span>المنيو</span>
          </button>

          <button
            type="button"
            data-active={activeTab === "waiter"}
            onClick={() => setActiveTab("waiter")}
            className="btn-luxury relative flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-[14px] px-1 py-1.5 text-xs font-bold"
          >
            <AbuSalimAvatar className="h-6 w-6" />
            <span>أبو سليم</span>
          </button>

          <button
            type="button"
            data-active={activeTab === "cart"}
            onClick={() => setActiveTab("cart")}
            className="btn-luxury relative flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-[14px] px-1 py-1.5 text-xs font-bold"
          >
            <ShoppingBag className="h-5 w-5" aria-hidden="true" />
            <span>السلة</span>
            {cartCount > 0 ? (
              <span
                key={cartPopTick}
                className={`cart-pop absolute left-2 top-1.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1 text-[11px] font-bold ${
                  activeTab === "cart"
                    ? "bg-white text-brand-dark"
                    : "bg-brand-dark text-white"
                }`}
              >
                {cartCount}
              </span>
            ) : null}
          </button>

          <button
            type="button"
            data-active={activeTab === "orders"}
            onClick={() => setActiveTab("orders")}
            className="btn-luxury relative flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-[14px] px-1 py-1.5 text-xs font-bold"
          >
            <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
            <span>طلباتي</span>
            {activeOrder ? (
              <span
                aria-hidden="true"
                className="absolute left-2.5 top-2 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white"
              />
            ) : null}
          </button>
        </nav>
      </div>
    </div>
  );
}
