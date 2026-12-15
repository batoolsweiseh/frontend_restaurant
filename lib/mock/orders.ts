import { CharcoalRequest, Feedback, Order } from "@/lib/types";

const now = Date.now();

export const INITIAL_ORDERS: Order[] = [
  {
    id: "ord-seed-101",
    orderNumber: 101,
    tableCode: "4",
    items: [
      {
        menuItemId: "menu-39",
        name: "فاهيتا الدجاج",
        price: 30,
        quantity: 1,
        station: "kitchen",
        notes: "بدون بصل",
      },
      {
        menuItemId: "menu-223",
        name: "ليمون ونعنع",
        price: 15,
        quantity: 2,
        station: "bar",
        notes: "سكر خفيف",
      },
    ],
    notes: "الرجاء إحضار صوص إضافي",
    totalPrice: 60,
    status: "new",
    stationStatuses: {
      kitchen: "new",
      bar: "new",
    },
    approvalStatus: "approved",
    createdAt: new Date(now - 3 * 60 * 1000).toISOString(),
    updatedAt: new Date(now - 3 * 60 * 1000).toISOString(),
  },
  {
    id: "ord-seed-102",
    orderNumber: 102,
    tableCode: "2",
    items: [
      {
        menuItemId: "menu-87",
        name: "تبولة سورية",
        price: 18,
        quantity: 1,
        station: "kitchen",
      },
      {
        menuItemId: "menu-44",
        name: "البارون",
        price: 38,
        quantity: 1,
        station: "kitchen",
        notes: "بدون مخلل",
      },
      {
        menuItemId: "menu-203",
        name: "برتقال",
        price: 15,
        quantity: 1,
        station: "bar",
      },
    ],
    totalPrice: 71,
    status: "preparing",
    stationStatuses: {
      kitchen: "preparing",
      bar: "ready",
    },
    approvalStatus: "approved",
    createdAt: new Date(now - 9 * 60 * 1000).toISOString(),
    updatedAt: new Date(now - 5 * 60 * 1000).toISOString(),
  },
];

export const INITIAL_FEEDBACKS: Feedback[] = [
  {
    id: "fb-seed-1",
    orderId: "ord-seed-99",
    tableCode: "3",
    rating: 5,
    kind: "review",
    tags: ["كل إشي ممتاز وراقي"],
    comment: "ساندويش البارون والليمون والنعنع ممتازين والضيافة راقية جداً!",
    resolved: true,
    createdAt: new Date(now - 90 * 60 * 1000).toISOString(),
  },
  {
    id: "fb-seed-2",
    orderId: "ord-seed-100",
    tableCode: "1",
    rating: 4,
    kind: "review",
    tags: ["كل إشي ممتاز وراقي"],
    comment: "الأكل زاكي والمكان فخم وهادئ.",
    resolved: true,
    createdAt: new Date(now - 45 * 60 * 1000).toISOString(),
  },
  {
    id: "fb-seed-3",
    orderId: "ord-seed-98",
    tableCode: "5",
    rating: 2,
    kind: "review",
    tags: ["الطلب طوّل / تأخر", "ناقص إشي بالطلب"],
    comment: "الوجبة أخذت وقت طويل شوي وكان ناقص صوص إضافي عالمائدة.",
    resolved: false,
    createdAt: new Date(now - 20 * 60 * 1000).toISOString(),
  },
];

export const INITIAL_CHARCOAL_REQUESTS: CharcoalRequest[] = [
  {
    id: "coal-seed-1",
    tableCode: "3",
    label: "تبديل فحم للأرجيلة",
    notes: "يرجى تزويد فحم إضافي لطاولة 3",
    status: "new",
    createdAt: new Date(now - 2 * 60 * 1000).toISOString(),
  },
];
