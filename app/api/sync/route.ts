import { NextResponse } from "next/server";
import { INITIAL_MENU_ITEMS } from "@/lib/mock/menu";
import { INITIAL_FEEDBACKS, INITIAL_ORDERS } from "@/lib/mock/orders";
import { INITIAL_TABLES } from "@/lib/mock/tables";
import {
  ConfirmOrderInput,
  Feedback,
  MenuItem,
  Order,
  OrderStatus,
  Station,
  SubmitFeedbackInput,
  TableInfo,
} from "@/lib/types";

export interface SharedDevStore {
  menu: MenuItem[];
  orders: Order[];
  feedbacks: Feedback[];
  tables: TableInfo[];
  orderSeq: number;
  updatedAt: number;
}

const globalForStore = globalThis as typeof globalThis & {
  __smartWaiterSharedStoreV2?: SharedDevStore;
};

function getStore(): SharedDevStore {
  if (!globalForStore.__smartWaiterSharedStoreV2) {
    globalForStore.__smartWaiterSharedStoreV2 = {
      menu: [...INITIAL_MENU_ITEMS],
      orders: [...INITIAL_ORDERS],
      feedbacks: [...INITIAL_FEEDBACKS],
      tables: [...INITIAL_TABLES],
      orderSeq: 102,
      updatedAt: Date.now(),
    };
  }
  return globalForStore.__smartWaiterSharedStoreV2;
}

function deriveOverallStatus(
  stationStatuses: Partial<Record<Station, OrderStatus>>
): OrderStatus {
  const values = Object.values(stationStatuses).filter(Boolean) as OrderStatus[];
  if (values.length === 0) return "new";
  if (values.every((s) => s === "ready")) return "ready";
  if (values.some((s) => s === "preparing" || s === "ready")) return "preparing";
  return "new";
}

export async function GET() {
  const store = getStore();
  return NextResponse.json(store, {
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}

type SyncBody =
  | { action: "setMenu"; menu: MenuItem[] }
  | { action: "setTables"; tables: TableInfo[] }
  | { action: "confirmOrder"; input: ConfirmOrderInput }
  | {
      action: "updateOrderStatus";
      orderId: string;
      status: OrderStatus;
      station?: Station;
    }
  | { action: "submitFeedback"; input: SubmitFeedbackInput }
  | { action: "resolveFeedback"; feedbackId: string; resolved: boolean };

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as SyncBody;
    const store = getStore();

    if (body.action === "setMenu") {
      store.menu = body.menu;
      store.updatedAt = Date.now();
      return NextResponse.json({ store });
    }

    if (body.action === "setTables") {
      store.tables = body.tables;
      store.updatedAt = Date.now();
      return NextResponse.json({ store });
    }

    if (body.action === "confirmOrder") {
      const { input } = body;
      const hasKitchen = input.items.some((i) => i.station === "kitchen");
      const hasBar = input.items.some((i) => i.station === "bar");
      const hasShisha = input.items.some((i) => i.station === "shisha");
      const stationStatuses: Partial<Record<Station, OrderStatus>> = {};
      if (hasKitchen) stationStatuses.kitchen = "new";
      if (hasBar) stationStatuses.bar = "new";
      if (hasShisha) stationStatuses.shisha = "new";

      store.orderSeq += 1;
      const now = new Date().toISOString();
      const totalPrice = input.items.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0
      );

      const newOrder: Order = {
        id: `ord-${Date.now()}`,
        orderNumber: store.orderSeq,
        tableCode: input.tableCode,
        items: input.items,
        notes: input.notes?.trim() || undefined,
        totalPrice,
        status: "new",
        stationStatuses,
        createdAt: now,
        updatedAt: now,
      };

      store.orders = [newOrder, ...store.orders];
      store.updatedAt = Date.now();
      return NextResponse.json({ order: newOrder, store });
    }

    if (body.action === "updateOrderStatus") {
      let updatedOrder: Order | null = null;
      store.orders = store.orders.map((order) => {
        if (order.id !== body.orderId) return order;
        const nextStationStatuses: Partial<Record<Station, OrderStatus>> = {
          ...order.stationStatuses,
        };

        if (body.station) {
          nextStationStatuses[body.station] = body.status;
        } else {
          if (order.items.some((i) => i.station === "kitchen")) {
            nextStationStatuses.kitchen = body.status;
          }
          if (order.items.some((i) => i.station === "bar")) {
            nextStationStatuses.bar = body.status;
          }
          if (order.items.some((i) => i.station === "shisha")) {
            nextStationStatuses.shisha = body.status;
          }
        }

        const overallStatus = body.station
          ? deriveOverallStatus(nextStationStatuses)
          : body.status;

        updatedOrder = {
          ...order,
          stationStatuses: nextStationStatuses,
          status: overallStatus,
          updatedAt: new Date().toISOString(),
        };
        return updatedOrder;
      });

      if (!updatedOrder) {
        return NextResponse.json({ error: "الطلب غير موجود" }, { status: 404 });
      }
      store.updatedAt = Date.now();
      return NextResponse.json({ order: updatedOrder, store });
    }

    if (body.action === "submitFeedback") {
      const kind = body.input.kind ?? "review";
      if (kind === "review") {
        const existing = store.feedbacks.find(
          (f) => f.orderId === body.input.orderId && (f.kind ?? "review") === "review"
        );
        if (existing) {
          return NextResponse.json({ feedback: existing, store });
        }
      }
      const tags = body.input.tags?.filter(Boolean);
      const hasIssue =
        kind === "report" ||
        (body.input.rating > 0 && body.input.rating <= 3) ||
        Boolean(tags?.some((t) => t !== "كل إشي ممتاز وراقي"));
      const feedback: Feedback = {
        id: `fb-${Date.now()}`,
        orderId: body.input.orderId,
        tableCode: body.input.tableCode,
        rating: body.input.rating,
        kind,
        tags: tags && tags.length > 0 ? tags : undefined,
        comment: body.input.comment?.trim() || undefined,
        resolved: !hasIssue,
        createdAt: new Date().toISOString(),
      };
      store.feedbacks = [feedback, ...store.feedbacks];
      store.updatedAt = Date.now();
      return NextResponse.json({ feedback, store });
    }

    if (body.action === "resolveFeedback") {
      let updated: Feedback | null = null;
      store.feedbacks = store.feedbacks.map((f) => {
        if (f.id !== body.feedbackId) return f;
        updated = { ...f, resolved: body.resolved };
        return updated;
      });
      if (!updated) {
        return NextResponse.json({ error: "التقرير غير موجود" }, { status: 404 });
      }
      store.updatedAt = Date.now();
      return NextResponse.json({ feedback: updated, store });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
}
