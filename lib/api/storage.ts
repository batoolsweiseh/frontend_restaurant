import { INITIAL_MENU_ITEMS, resolveMenuItemImage } from "@/lib/mock/menu";
import {
  INITIAL_CHARCOAL_REQUESTS,
  INITIAL_FEEDBACKS,
  INITIAL_ORDERS,
} from "@/lib/mock/orders";
import { INITIAL_TABLES } from "@/lib/mock/tables";
import {
  CharcoalRequest,
  Feedback,
  MenuItem,
  Order,
  TableInfo,
} from "@/lib/types";
import { parseApiJson } from "./http";
import {
  detectStaffScopeFromPath,
  extractCustomerTableCodeFromPath,
} from "./staff-scope";

const STORAGE_KEYS = {
  MENU: "smart_waiter_menu_v2",
  ORDERS: "smart_waiter_orders_v2",
  FEEDBACKS: "smart_waiter_feedbacks_v2",
  TABLES: "smart_waiter_tables_v2",
  CHARCOAL: "smart_waiter_charcoal_v2",
  ORDER_SEQ: "smart_waiter_order_seq_v2",
} as const;

const CHANNEL_NAME = "smart_waiter_sync_channel";
const LOCAL_EVENT_NAME = "smart-waiter-store-updated";

export { STORAGE_KEYS };

export interface SyncStoreSnapshot {
  menu: MenuItem[];
  orders: Order[];
  feedbacks: Feedback[];
  tables: TableInfo[];
  charcoalRequests: CharcoalRequest[];
  orderSeq: number;
}

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

export function readStore<T>(key: string, fallback: T): T {
  if (!isBrowser()) {
    return fallback;
  }
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      window.localStorage.setItem(key, JSON.stringify(fallback));
      return fallback;
    }
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeStore<T>(key: string, value: T): void {
  if (!isBrowser()) {
    return;
  }
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota / private browsing errors
  }
  broadcastStoreChange(key);
}

export function syncSnapshotToLocalStorage(snapshot: SyncStoreSnapshot): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(STORAGE_KEYS.MENU, JSON.stringify(snapshot.menu));
    window.localStorage.setItem(
      STORAGE_KEYS.ORDERS,
      JSON.stringify(snapshot.orders)
    );
    window.localStorage.setItem(
      STORAGE_KEYS.FEEDBACKS,
      JSON.stringify(snapshot.feedbacks)
    );
    window.localStorage.setItem(
      STORAGE_KEYS.TABLES,
      JSON.stringify(snapshot.tables)
    );
    window.localStorage.setItem(
      STORAGE_KEYS.CHARCOAL,
      JSON.stringify(snapshot.charcoalRequests ?? [])
    );
    window.localStorage.setItem(
      STORAGE_KEYS.ORDER_SEQ,
      String(snapshot.orderSeq)
    );
  } catch {
    // Ignore private mode errors
  }
}

const inFlightSnapshots = new Map<string, Promise<SyncStoreSnapshot>>();

export async function fetchSharedSnapshot(): Promise<SyncStoreSnapshot> {
  if (!isBrowser()) {
    return {
      menu: INITIAL_MENU_ITEMS,
      orders: INITIAL_ORDERS,
      feedbacks: INITIAL_FEEDBACKS,
      tables: INITIAL_TABLES,
      charcoalRequests: INITIAL_CHARCOAL_REQUESTS,
      orderSeq: 102,
    };
  }
  const staffScope = detectStaffScopeFromPath(window.location.pathname);
  const tableCode = staffScope
    ? undefined
    : extractCustomerTableCodeFromPath(window.location.pathname);
  const query = staffScope
    ? `?scope=staff&staffScope=${encodeURIComponent(staffScope)}`
    : tableCode
      ? `?scope=customer&tableCode=${encodeURIComponent(tableCode)}`
      : "";

  const existing = inFlightSnapshots.get(query);
  if (existing) {
    return existing;
  }

  const requestPromise = (async () => {
    const res = await fetch(`/api/sync${query}`, { cache: "no-store" });
    const data = await parseApiJson<SyncStoreSnapshot>(
      res,
      "تعذر تحميل بيانات المطعم"
    );
    if (
      !Array.isArray(data.menu) ||
      !Array.isArray(data.orders) ||
      !Array.isArray(data.feedbacks) ||
      !Array.isArray(data.tables)
    ) {
      throw new Error("استجابة باك اند المطعم غير مكتملة");
    }
    data.menu = data.menu.map((item) => ({
      ...item,
      image: resolveMenuItemImage(item.category, item.image, item.id),
    }));
    syncSnapshotToLocalStorage(data);
    return data;
  })().finally(() => {
    inFlightSnapshots.delete(query);
  });

  inFlightSnapshots.set(query, requestPromise);
  return requestPromise;
}

export async function postSharedSync<TRes = unknown>(
  payload: Record<string, unknown>
): Promise<TRes> {
  if (!isBrowser()) {
    throw new Error("Restaurant API actions can only run in the browser");
  }
  const staffScope = detectStaffScopeFromPath(window.location.pathname);
  const query = staffScope
    ? `?staffScope=${encodeURIComponent(staffScope)}`
    : "";
  const res = await fetch(`/api/sync${query}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await parseApiJson<TRes & { store?: SyncStoreSnapshot }>(
    res,
    "تعذر تنفيذ الطلب"
  );
  if (data.store) syncSnapshotToLocalStorage(data.store);
  broadcastStoreChange("sync");
  return data;
}

export function nextOrderNumber(): number {
  if (!isBrowser()) {
    return 103;
  }
  try {
    const currentRaw = window.localStorage.getItem(STORAGE_KEYS.ORDER_SEQ);
    const current = currentRaw ? Number(currentRaw) : 102;
    const next = Number.isFinite(current) ? current + 1 : 103;
    window.localStorage.setItem(STORAGE_KEYS.ORDER_SEQ, String(next));
    return next;
  } catch {
    return Math.floor(103 + (Date.now() % 900));
  }
}

export function broadcastStoreChange(key: string): void {
  if (!isBrowser()) return;

  window.dispatchEvent(new CustomEvent(LOCAL_EVENT_NAME, { detail: { key } }));

  if ("BroadcastChannel" in window) {
    try {
      const channel = new BroadcastChannel(CHANNEL_NAME);
      channel.postMessage({ key, timestamp: Date.now() });
      channel.close();
    } catch {
      // Ignore BroadcastChannel errors in restricted contexts
    }
  }
}

export function subscribeToStoreUpdates(onUpdate: () => void): () => void {
  if (!isBrowser()) {
    return () => {};
  }

  const handleStorage = (event: StorageEvent) => {
    if (!event.key || event.key.startsWith("smart_waiter_")) {
      onUpdate();
    }
  };

  const handleLocal = () => {
    onUpdate();
  };

  window.addEventListener("storage", handleStorage);
  window.addEventListener(LOCAL_EVENT_NAME, handleLocal);

  let channel: BroadcastChannel | null = null;
  if ("BroadcastChannel" in window) {
    try {
      channel = new BroadcastChannel(CHANNEL_NAME);
      channel.onmessage = () => onUpdate();
    } catch {
      channel = null;
    }
  }

  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(LOCAL_EVENT_NAME, handleLocal);
    channel?.close();
  };
}

export function ensureSeedData(): void {
  readStore(STORAGE_KEYS.MENU, INITIAL_MENU_ITEMS);
  readStore(STORAGE_KEYS.ORDERS, INITIAL_ORDERS);
  readStore(STORAGE_KEYS.FEEDBACKS, INITIAL_FEEDBACKS);
  readStore(STORAGE_KEYS.TABLES, INITIAL_TABLES);
  readStore(STORAGE_KEYS.CHARCOAL, INITIAL_CHARCOAL_REQUESTS);
}

export function delay(ms = 140): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
