import { INITIAL_ORDERS } from "@/lib/mock/orders";
import {
  ConfirmOrderInput,
  Order,
  OrderStatus,
  Station,
} from "@/lib/types";
import {
  fetchSharedSnapshot,
  nextOrderNumber,
  postSharedSync,
  readStore,
  STORAGE_KEYS,
  writeStore,
} from "./storage";

function deriveOverallStatus(
  stationStatuses: Partial<Record<Station, OrderStatus>>
): OrderStatus {
  const values = Object.values(stationStatuses).filter(Boolean) as OrderStatus[];
  if (values.length === 0) return "new";
  if (values.every((s) => s === "ready")) return "ready";
  if (values.some((s) => s === "preparing" || s === "ready")) return "preparing";
  return "new";
}

export async function getOrders(station?: Station): Promise<Order[]> {
  const snapshot = await fetchSharedSnapshot();
  const sorted = [...snapshot.orders].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  if (!station) {
    return sorted;
  }
  return sorted.filter((order) =>
    order.items.some((item) => item.station === station)
  );
}

export async function getOrderById(orderId: string): Promise<Order | null> {
  const snapshot = await fetchSharedSnapshot();
  return snapshot.orders.find((o) => o.id === orderId) ?? null;
}

export async function getLatestOrderForTable(
  tableCode: string
): Promise<Order | null> {
  const orders = await getOrders();
  return orders.find((o) => o.tableCode === tableCode) ?? null;
}

export async function confirmOrder(input: ConfirmOrderInput): Promise<Order> {
  if (!input.items.length) {
    throw new Error("لا يمكن تأكيد طلب بسلة فارغة");
  }

  const synced = await postSharedSync<{ order?: Order }>({
    action: "confirmOrder",
    input,
  });
  if (synced?.order) {
    return synced.order;
  }

  // Fallback to localStorage only
  const hasKitchen = input.items.some((i) => i.station === "kitchen");
  const hasBar = input.items.some((i) => i.station === "bar");
  const hasShisha = input.items.some((i) => i.station === "shisha");
  const stationStatuses: Partial<Record<Station, OrderStatus>> = {};
  if (hasKitchen) stationStatuses.kitchen = "new";
  if (hasBar) stationStatuses.bar = "new";
  if (hasShisha) stationStatuses.shisha = "new";

  const totalPrice = input.items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );
  const now = new Date().toISOString();

  const newOrder: Order = {
    id: `ord-${Date.now()}`,
    orderNumber: nextOrderNumber(),
    tableCode: input.tableCode,
    items: input.items,
    notes: input.notes?.trim() || undefined,
    totalPrice,
    status: "new",
    stationStatuses,
    createdAt: now,
    updatedAt: now,
  };

  const current = readStore<Order[]>(STORAGE_KEYS.ORDERS, INITIAL_ORDERS);
  writeStore(STORAGE_KEYS.ORDERS, [newOrder, ...current]);
  return newOrder;
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus,
  station?: Station
): Promise<Order> {
  const synced = await postSharedSync<{ order?: Order }>({
    action: "updateOrderStatus",
    orderId,
    status,
    station,
  });
  if (synced?.order) {
    return synced.order;
  }

  // Fallback to localStorage only
  const current = readStore<Order[]>(STORAGE_KEYS.ORDERS, INITIAL_ORDERS);
  let updated: Order | null = null;

  const next = current.map((order) => {
    if (order.id !== orderId) return order;

    const nextStationStatuses: Partial<Record<Station, OrderStatus>> = {
      ...order.stationStatuses,
    };

    if (station) {
      nextStationStatuses[station] = status;
    } else {
      if (order.items.some((i) => i.station === "kitchen")) {
        nextStationStatuses.kitchen = status;
      }
      if (order.items.some((i) => i.station === "bar")) {
        nextStationStatuses.bar = status;
      }
      if (order.items.some((i) => i.station === "shisha")) {
        nextStationStatuses.shisha = status;
      }
    }

    const overallStatus = station
      ? deriveOverallStatus(nextStationStatuses)
      : status;

    updated = {
      ...order,
      stationStatuses: nextStationStatuses,
      status: overallStatus,
      updatedAt: new Date().toISOString(),
    };
    return updated;
  });

  if (!updated) {
    throw new Error("الطلب غير موجود");
  }

  writeStore(STORAGE_KEYS.ORDERS, next);
  return updated;
}
