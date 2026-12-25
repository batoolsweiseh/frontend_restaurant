import {
  ConfirmOrderInput,
  Order,
  OrderStatus,
  Station,
} from "@/lib/types";
import {
  fetchSharedSnapshot,
  postSharedSync,
} from "./storage";
import { parseApiJson } from "./http";

export async function getOrders(station?: Station): Promise<Order[]> {
  const snapshot = await fetchSharedSnapshot();
  const sorted = [...snapshot.orders].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  if (!station) {
    return sorted.filter((order) => order.approvalStatus !== "pending");
  }
  return sorted.filter((order) =>
    order.approvalStatus !== "pending" &&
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
  const snapshot = await fetchSharedSnapshot();
  const sorted = [...snapshot.orders].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  return sorted.find((o) => o.tableCode === tableCode) ?? null;
}

export async function getCaptainOrders(): Promise<Order[]> {
  const res = await fetch("/api/sync?scope=staff&staffScope=captain", {
    cache: "no-store",
  });
  const data = await parseApiJson<{ orders?: Order[] }>(
    res,
    "تعذر تحميل طلبات الكابتن"
  );
  return data.orders ?? [];
}


export async function confirmOrder(input: ConfirmOrderInput): Promise<Order> {
  if (!input.items.length) {
    throw new Error("لا يمكن تأكيد طلب بسلة فارغة");
  }

  const synced = await postSharedSync<{ order: Order }>({
    action: "confirmOrder",
    input,
  });
  return synced.order;
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus,
  station?: Station
): Promise<Order> {
  const synced = await postSharedSync<{ order: Order }>({
    action: "updateOrderStatus",
    orderId,
    status,
    station,
  });
  return synced.order;
}

export async function approveOrder(orderId: string): Promise<Order> {
  const synced = await postSharedSync<{ order: Order }>({
    action: "approveOrder",
    orderId,
  });
  return synced.order;
}
