"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  BellOff,
  CheckCircle2,
  ChefHat,
  Clock,
  Coffee,
  Flame,
  Loader2,
  RefreshCw,
} from "lucide-react";
import {
  completeCharcoalRequest,
  getCharcoalRequests,
  getOrders,
  subscribeToStoreUpdates,
  updateOrderStatus,
} from "@/lib/api";
import { CharcoalRequest, Order, OrderStatus, Station } from "@/lib/types";
import { BrandTitle } from "@/components/ui/BrandTitle";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateViews";

interface StationBoardProps {
  station: Station;
}

const COLUMNS: {
  status: OrderStatus;
  title: string;
  badgeClass: string;
  emptyText: string;
}[] = [
  {
    status: "new",
    title: "جديد",
    badgeClass: "bg-brand-dark text-brand-surface",
    emptyText: "ما في طلبات جديدة حالياً",
  },
  {
    status: "preparing",
    title: "قيد التحضير",
    badgeClass: "bg-amber-200 text-amber-950",
    emptyText: "ما في طلبات قيد التحضير",
  },
  {
    status: "ready",
    title: "جاهز",
    badgeClass: "bg-brand-light-soft text-brand-dark",
    emptyText: "ما في طلبات جاهزة بعد",
  },
];

function formatElapsed(isoDate: string, nowMs: number | null): string {
  if (nowMs === null) return "الآن";
  const diffSec = Math.max(
    0,
    Math.floor((nowMs - new Date(isoDate).getTime()) / 1000)
  );
  if (diffSec < 60) return "الآن";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `منذ ${mins} د`;
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins > 0 ? `منذ ${hours} س و ${remMins} د` : `منذ ${hours} س`;
}

async function playSoftChime(
  audioCtxRef: React.MutableRefObject<AudioContext | null>
): Promise<boolean> {
  if (typeof window === "undefined") return false;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return false;

    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === "suspended") {
      await ctx.resume();
    }
    if (ctx.state !== "running") {
      return false;
    }

    const now = ctx.currentTime;
    const notes = [587.33, 783.99, 987.77, 1174.66]; // Clear service bell chime
    const bursts = [0, 0.65];
    bursts.forEach((burstOffset) => {
      notes.forEach((freq, idx) => {
        const start = now + burstOffset + idx * 0.11;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.28, start + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.42);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.45);
      });
    });
    return true;
  } catch {
    return false;
  }
}

export function StationBoard({ station }: StationBoardProps) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [charcoalRequests, setCharcoalRequests] = useState<CharcoalRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [completingCharcoalId, setCompletingCharcoalId] = useState<string | null>(
    null
  );
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [mobileFilter, setMobileFilter] = useState<OrderStatus | "all">("all");
  const [nowMs, setNowMs] = useState<number | null>(null);
  const [newOrderAlert, setNewOrderAlert] = useState<{
    title: string;
    tabTitle: string;
  } | null>(null);
  const [audioNeedsUnlock, setAudioNeedsUnlock] = useState(false);

  const knownNewOrderIdsRef = useRef<Set<string> | null>(null);
  const knownNewCharcoalIdsRef = useRef<Set<string> | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const pendingChimeOnUnlockRef = useRef(false);
  const soundEnabledRef = useRef(soundEnabled);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const stationTitle =
    station === "kitchen"
      ? "شاشة المطبخ"
      : station === "bar"
        ? "شاشة البار"
        : "شاشة الأرجيلة والفحم";
  const StationIcon =
    station === "kitchen" ? ChefHat : station === "bar" ? Coffee : Flame;
  const stationBackdrop =
    station === "kitchen"
      ? "/brand/bg-hall.jpg"
      : station === "bar"
        ? "/brand/bg-terrace.jpg"
        : "/brand/bg-courtyard.jpg";

  const getStationStatus = useCallback(
    (order: Order): OrderStatus => {
      return order.stationStatuses[station] ?? order.status;
    },
    [station]
  );

  const fetchOrders = useCallback(async () => {
    try {
      const [list, coalList] = await Promise.all([
        getOrders(station),
        station === "shisha" ? getCharcoalRequests() : Promise.resolve([]),
      ]);
      const currentNewIds = new Set(
        list
          .filter((o) => (o.stationStatuses[station] ?? o.status) === "new")
          .map((o) => o.id)
      );
      const currentNewCoalIds = new Set(
        coalList.filter((c) => c.status === "new").map((c) => c.id)
      );

      let newestOrder: Order | null = null;
      if (knownNewOrderIdsRef.current !== null) {
        for (const order of list) {
          const st = order.stationStatuses[station] ?? order.status;
          if (st === "new" && !knownNewOrderIdsRef.current.has(order.id)) {
            newestOrder = order;
            break;
          }
        }
      }

      let newestCoal: CharcoalRequest | null = null;
      if (station === "shisha" && knownNewCharcoalIdsRef.current !== null) {
        for (const coal of coalList) {
          if (
            coal.status === "new" &&
            !knownNewCharcoalIdsRef.current.has(coal.id)
          ) {
            newestCoal = coal;
            break;
          }
        }
      }

      if (newestOrder || newestCoal) {
        if (newestCoal && !newestOrder) {
          setNewOrderAlert({
            title: `🔥 طلب فحم جديد من طاولة ${newestCoal.tableCode} (${newestCoal.label})!`,
            tabTitle: `🔥 طلب فحم (طاولة ${newestCoal.tableCode})`,
          });
        } else if (newestOrder) {
          setNewOrderAlert({
            title: `🔔 وصلت طلبية جديدة من طاولة ${newestOrder.tableCode} (طلب #${newestOrder.orderNumber}) إلى ${stationTitle}!`,
            tabTitle: `🔔 طلبية جديدة (طاولة ${newestOrder.tableCode})`,
          });
        }
        if (soundEnabledRef.current) {
          void playSoftChime(audioCtxRef).then((played) => {
            if (!played) {
              pendingChimeOnUnlockRef.current = true;
              setAudioNeedsUnlock(true);
            }
          });
        }
      }

      knownNewOrderIdsRef.current = currentNewIds;
      knownNewCharcoalIdsRef.current = currentNewCoalIds;
      setOrders(list);
      if (station === "shisha") {
        setCharcoalRequests(coalList);
      }
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "تعذّر تحميل الطلبات الحالية"
      );
    } finally {
      setLoading(false);
    }
  }, [station, stationTitle]);

  const handleRetryFetch = useCallback(() => {
    setLoading(true);
    setError(null);
    void fetchOrders();
  }, [fetchOrders]);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const [list, coalList] = await Promise.all([
          getOrders(station),
          station === "shisha" ? getCharcoalRequests() : Promise.resolve([]),
        ]);
        if (cancelled) return;
        knownNewOrderIdsRef.current = new Set(
          list
            .filter((o) => (o.stationStatuses[station] ?? o.status) === "new")
            .map((o) => o.id)
        );
        knownNewCharcoalIdsRef.current = new Set(
          coalList.filter((c) => c.status === "new").map((c) => c.id)
        );
        setOrders(list);
        if (station === "shisha") {
          setCharcoalRequests(coalList);
        }
        setError(null);
      } catch (err) {
        if (cancelled) return;
        setError(
          err instanceof Error ? err.message : "تعذّر تحميل الطلبات الحالية"
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void init();
    return () => {
      cancelled = true;
    };
  }, [station]);

  useEffect(() => {
    const initialTick = window.setTimeout(() => {
      setNowMs(Date.now());
    }, 0);
    const unsubscribe = subscribeToStoreUpdates(() => {
      void fetchOrders();
    });
    const syncTimer = window.setInterval(() => {
      void fetchOrders();
    }, 2000);
    const clockTimer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 20000);

    const unlockAudio = () => {
      if (typeof window === "undefined") return;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      if (audioCtxRef.current.state === "suspended") {
        void audioCtxRef.current.resume().then(() => {
          if (audioCtxRef.current?.state === "running") {
            setAudioNeedsUnlock(false);
            if (pendingChimeOnUnlockRef.current) {
              pendingChimeOnUnlockRef.current = false;
              void playSoftChime(audioCtxRef);
            }
          }
        });
      } else if (audioCtxRef.current.state === "running") {
        setAudioNeedsUnlock(false);
        if (pendingChimeOnUnlockRef.current) {
          pendingChimeOnUnlockRef.current = false;
          void playSoftChime(audioCtxRef);
        }
      }
    };

    // Check browser autoplay lock immediately on mount so staff know one click is needed
    const initAudioCheckTimer = window.setTimeout(() => {
      if (typeof window === "undefined") return;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      if (audioCtxRef.current.state === "suspended") {
        setAudioNeedsUnlock(true);
      }
    }, 50);

    window.addEventListener("pointerdown", unlockAudio);
    window.addEventListener("touchstart", unlockAudio);
    window.addEventListener("click", unlockAudio);
    window.addEventListener("keydown", unlockAudio);

    return () => {
      window.clearTimeout(initialTick);
      window.clearTimeout(initAudioCheckTimer);
      unsubscribe();
      window.clearInterval(syncTimer);
      window.clearInterval(clockTimer);
      window.removeEventListener("pointerdown", unlockAudio);
      window.removeEventListener("touchstart", unlockAudio);
      window.removeEventListener("click", unlockAudio);
      window.removeEventListener("keydown", unlockAudio);
    };
  }, [fetchOrders]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    if (newOrderAlert) {
      document.title = `${newOrderAlert.tabTitle} — ${stationTitle}`;
    } else {
      document.title = `${stationTitle} · قصر البارون`;
    }
  }, [newOrderAlert, stationTitle]);

  async function handleCompleteCharcoal(requestId: string) {
    setNewOrderAlert(null);
    setCompletingCharcoalId(requestId);
    try {
      await completeCharcoalRequest(requestId);
      await fetchOrders();
    } finally {
      setCompletingCharcoalId(null);
    }
  }

  const activeCharcoalRequests = useMemo(
    () => charcoalRequests.filter((c) => c.status === "new"),
    [charcoalRequests]
  );

  async function handleTransition(orderId: string, nextStatus: OrderStatus) {
    setNewOrderAlert(null);
    setUpdatingId(orderId);
    setError(null);
    try {
      await updateOrderStatus(orderId, nextStatus, station);
      await fetchOrders();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "تعذّر تحديث حالة الطلب"
      );
    } finally {
      setUpdatingId(null);
    }
  }

  const groupedOrders = useMemo(() => {
    const map: Record<OrderStatus, Order[]> = {
      new: [],
      preparing: [],
      ready: [],
    };
    for (const order of orders) {
      const st = getStationStatus(order);
      map[st].push(order);
    }
    return map;
  }, [orders, getStationStatus]);

  return (
    <div className="relative min-h-screen bg-[#15110c]">
      {/* Baron Palace Menu Architectural Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-cover bg-center"
        style={{ backgroundImage: `url('${stationBackdrop}')` }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#16110c]/55 via-[#14100b]/50 to-[#100c08]/68"
      />

      <header dir="rtl" className="sticky top-0 z-20 border-b border-[#b9934c]/55 bg-brand-surface/95 px-4 py-3.5 text-brand-dark shadow-card backdrop-blur-[3px]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="order-1 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-box border border-[#b9934c]/50 bg-brand-gold-soft text-brand-dark">
              <StationIcon className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <div className="order-2 flex w-full flex-wrap items-center justify-start gap-2 sm:w-auto">
                <BrandTitle />
                <span className="rounded-pill border border-[#b9934c]/55 bg-brand-gold-soft px-3 py-0.5 text-xs font-bold text-brand-dark">
                  {stationTitle}
                </span>
              </div>
              <p className="text-xs text-brand-sage">
                تحديث لحظي لطلبات{" "}
                {station === "kitchen"
                  ? "المطبخ"
                  : station === "bar"
                    ? "البار"
                    : "الأرجيلة والفحم"}{" "}
                حسب رقم الطاولة ({orders.length})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (soundEnabled && audioNeedsUnlock) {
                  setAudioNeedsUnlock(false);
                  pendingChimeOnUnlockRef.current = false;
                  void playSoftChime(audioCtxRef);
                  return;
                }
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) {
                  setAudioNeedsUnlock(false);
                  pendingChimeOnUnlockRef.current = false;
                  void playSoftChime(audioCtxRef);
                }
              }}
              aria-pressed={soundEnabled && !audioNeedsUnlock}
              data-active={soundEnabled && !audioNeedsUnlock}
              className="btn-luxury inline-flex min-h-[44px] items-center gap-1.5 rounded-box px-3.5 py-2 text-xs font-bold"
            >
              {!soundEnabled ? (
                <>
                  <BellOff className="h-4 w-4" aria-hidden="true" />
                  <span>التنبيه مكتوم</span>
                </>
              ) : audioNeedsUnlock ? (
                <>
                  <Bell className="h-4 w-4 animate-bounce text-amber-700" aria-hidden="true" />
                  <span>اضغط لتفعيل الرنّة</span>
                </>
              ) : (
                <>
                  <Bell className="h-4 w-4" aria-hidden="true" />
                  <span>التنبيه الصوتي مفعل</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => void fetchOrders()}
              className="btn-luxury inline-flex min-h-[44px] items-center gap-1.5 rounded-box px-3.5 py-2 text-xs font-bold"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>تحديث</span>
            </button>
          </div>
        </div>

        {/* Mobile Column Filter */}
        <div className="no-scrollbar mx-auto mt-3 flex max-w-7xl gap-2 overflow-x-auto pb-1 lg:hidden">
          <button
            type="button"
            data-active={mobileFilter === "all"}
            onClick={() => setMobileFilter("all")}
            className="btn-luxury min-h-[44px] shrink-0 rounded-pill px-4 py-2 text-xs font-bold"
          >
            الكل ({orders.length})
          </button>
          {COLUMNS.map((col) => (
            <button
              key={col.status}
              type="button"
              data-active={mobileFilter === col.status}
              onClick={() => setMobileFilter(col.status)}
              className="btn-luxury min-h-[44px] shrink-0 rounded-pill px-4 py-2 text-xs font-bold"
            >
              {col.title} ({groupedOrders[col.status].length})
            </button>
          ))}
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-7xl px-4 py-5">
        {audioNeedsUnlock && soundEnabled ? (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-card border border-[#b9934c]/70 bg-brand-gold-soft/95 px-4 py-3 text-sm font-bold text-brand-dark shadow-soft">
            <span>
              🔔 المتصفح يمنع الصوت قبل أول نقرة — اضغط هنا أو بأي مكان لتفعيل رنّة الطلبيات
            </span>
            <button
              type="button"
              onClick={() => {
                setAudioNeedsUnlock(false);
                pendingChimeOnUnlockRef.current = false;
                void playSoftChime(audioCtxRef);
              }}
              className="btn-luxury min-h-[44px] rounded-box px-4 py-1.5 text-xs font-bold"
            >
              تفعيل الرنّة الآن 🔔
            </button>
          </div>
        ) : null}

        {newOrderAlert ? (
          <div
            role="status"
            aria-live="polite"
            className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-card border-2 border-[#b9934c] bg-emerald-50 px-4 py-3 text-sm font-bold text-brand-dark shadow-soft"
          >
            <span>{newOrderAlert.title}</span>
            <button
              type="button"
              onClick={() => setNewOrderAlert(null)}
              className="btn-luxury min-h-[38px] rounded-box px-3 py-1 text-xs font-bold"
            >
              تم الاستلام ✓
            </button>
          </div>
        ) : null}

        {station === "shisha" ? (
          <section
            aria-label="طلبات الفحم والخدمة السريعة"
            className="mb-5 rounded-[22px] border-2 border-[#b9934c]/70 bg-brand-surface/95 p-4 shadow-soft backdrop-blur-[2px]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-border pb-3">
              <div className="flex items-center gap-2">
                <Flame className="h-5 w-5 text-amber-600" aria-hidden="true" />
                <h2 className="text-base font-bold text-brand-dark">
                  طلبات الفحم وتبديل الراس
                </h2>
              </div>
              <span className="rounded-pill bg-amber-200 px-3 py-1 text-xs font-bold text-amber-950">
                {activeCharcoalRequests.length} طلب معلّق
              </span>
            </div>

            {activeCharcoalRequests.length === 0 ? (
              <p className="mt-3 text-xs font-medium text-brand-sage">
                لا توجد طلبات فحم معلّقة حالياً — عند طلب أي طاولة للفحم من المحادثة أو زر طلب فحم سيظهر هنا مع رنّة التنبيه فوراً.
              </p>
            ) : (
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {activeCharcoalRequests.map((req) => (
                  <article
                    key={req.id}
                    className="flex flex-col justify-between gap-3 rounded-card border border-amber-300 bg-amber-50/75 p-3.5 shadow-card"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-box bg-brand-dark px-2.5 py-1 text-sm font-bold text-white">
                          طاولة {req.tableCode}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-pill bg-brand-surface px-2.5 py-1 text-xs font-bold text-brand-dark">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          {formatElapsed(req.createdAt, nowMs)}
                        </span>
                      </div>
                      <p className="mt-2.5 text-sm font-bold text-brand-dark">
                        🔥 {req.label}
                      </p>
                      {req.notes ? (
                        <p className="mt-1 text-xs font-medium text-brand-sage">
                          “{req.notes}”
                        </p>
                      ) : null}
                    </div>

                    <button
                      type="button"
                      disabled={completingCharcoalId === req.id}
                      onClick={() => void handleCompleteCharcoal(req.id)}
                      className="btn-luxury inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-box px-4 py-2 text-xs font-bold disabled:opacity-60"
                    >
                      {completingCharcoalId === req.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span>تم التوصيل ✓</span>
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>
        ) : null}

        {error ? (
          <div className="mb-4">
            <ErrorState
              title="حدث خطأ في تحميل الطلبات"
              description={error}
              onRetry={handleRetryFetch}
            />
          </div>
        ) : null}

        {loading ? (
          <LoadingState message={`جاري تحميل طلبات ${stationTitle}...`} />
        ) : orders.length === 0 ? (
          <EmptyState
            title="ما في طلبات حالياً"
            description={`أي طلب يحتوي على أصناف ${
              station === "kitchen"
                ? "المطبخ"
                : station === "bar"
                  ? "البار"
                  : "الأراجيل"
            } سيظهر هنا تلقائياً فور تأكيده من الزبون.`}
            icon={<StationIcon className="h-6 w-6" aria-hidden="true" />}
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            {COLUMNS.map((col) => {
              const colOrders = groupedOrders[col.status];
              const hideOnMobile =
                mobileFilter !== "all" && mobileFilter !== col.status;

              return (
                <section
                  key={col.status}
                  aria-label={`عمود ${col.title}`}
                  className={`${
                    hideOnMobile ? "hidden lg:flex" : "flex"
                  } flex-col gap-3 rounded-[22px] border border-[#b9934c]/55 bg-brand-cream/92 p-4 shadow-soft backdrop-blur-[2px]`}
                >
                  <div className="flex items-center justify-between border-b border-brand-border pb-3">
                    <h2 className="text-base font-bold text-brand-dark">
                      {col.title}
                    </h2>
                    <span
                      className={`rounded-pill px-3 py-1 text-xs font-bold ${col.badgeClass}`}
                    >
                      {colOrders.length}
                    </span>
                  </div>

                  {colOrders.length === 0 ? (
                    <div className="rounded-card border border-dashed border-brand-border bg-brand-surface/70 p-6 text-center text-sm text-brand-sage">
                      {col.emptyText}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {colOrders.map((order) => {
                        const stationItems = order.items.filter(
                          (item) => item.station === station
                        );
                        const isUpdating = updatingId === order.id;

                        return (
                          <article
                            key={order.id}
                            className="rounded-card border border-brand-border bg-brand-surface p-4 shadow-card"
                          >
                            <div className="flex items-start justify-between gap-2 border-b border-brand-border/70 pb-3">
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="rounded-box bg-brand-dark px-2.5 py-1 text-sm font-bold text-brand-surface">
                                    طاولة {order.tableCode}
                                  </span>
                                  <span className="text-xs font-bold text-brand-sage">
                                    طلب #{order.orderNumber}
                                  </span>
                                </div>
                              </div>
                              <span className="inline-flex items-center gap-1 rounded-pill bg-brand-cream px-2.5 py-1 text-xs font-bold text-brand-dark">
                                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                                {formatElapsed(order.createdAt, nowMs)}
                              </span>
                            </div>

                            <ul className="mt-3 space-y-2.5">
                              {stationItems.map((item, idx) => (
                                <li
                                  key={`${item.menuItemId}-${idx}`}
                                  className="rounded-box bg-brand-cream/70 p-2.5"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-sm font-bold text-brand-dark">
                                      {item.quantity}× {item.name}
                                    </span>
                                  </div>
                                  {item.notes ? (
                                    <p className="mt-1.5 rounded-box border border-amber-300 bg-amber-100 px-2.5 py-1.5 text-sm font-bold text-amber-950">
                                      ⚠️ ملاحظة: {item.notes}
                                    </p>
                                  ) : null}
                                </li>
                              ))}
                            </ul>

                            {order.notes ? (
                              <div className="mt-3 rounded-box border border-brand-dark/25 bg-brand-light-soft/75 px-3 py-2 text-sm font-bold text-brand-dark">
                                📝 ملاحظة الطلب: {order.notes}
                              </div>
                            ) : null}

                            <div className="mt-4 flex flex-wrap gap-2">
                              {col.status === "new" ? (
                                <button
                                  type="button"
                                  disabled={isUpdating}
                                  onClick={() =>
                                    void handleTransition(order.id, "preparing")
                                  }
                                  className="btn-luxury inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-box px-4 py-2.5 text-sm font-bold disabled:opacity-60"
                                >
                                  {isUpdating ? (
                                    <Loader2
                                      className="h-4 w-4 animate-spin"
                                      aria-hidden="true"
                                    />
                                  ) : null}
                                  ابدأ التحضير ←
                                </button>
                              ) : null}

                              {col.status === "preparing" ? (
                                <button
                                  type="button"
                                  disabled={isUpdating}
                                  onClick={() =>
                                    void handleTransition(order.id, "ready")
                                  }
                                  className="btn-luxury inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-box px-4 py-2.5 text-sm font-bold disabled:opacity-60"
                                >
                                  {isUpdating ? (
                                    <Loader2
                                      className="h-4 w-4 animate-spin"
                                      aria-hidden="true"
                                    />
                                  ) : (
                                    <CheckCircle2
                                      className="h-4 w-4"
                                      aria-hidden="true"
                                    />
                                  )}
                                  جاهز للتقديم ✓
                                </button>
                              ) : null}

                              {col.status === "ready" ? (
                                <div className="flex w-full items-center justify-between gap-2 rounded-box bg-brand-light-soft/60 px-3 py-2 text-xs font-bold text-brand-dark">
                                  <span className="flex items-center gap-1.5">
                                    <CheckCircle2
                                      className="h-4 w-4"
                                      aria-hidden="true"
                                    />
                                    تم التجهيز
                                  </span>
                                  <button
                                    type="button"
                                    disabled={isUpdating}
                                    onClick={() =>
                                      void handleTransition(
                                        order.id,
                                        "preparing"
                                      )
                                    }
                                    className="min-h-[44px] px-2 text-xs underline hover:opacity-80"
                                  >
                                    إرجاع للتحضير
                                  </button>
                                </div>
                              ) : null}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
