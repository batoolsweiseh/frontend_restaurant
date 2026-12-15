export type Station = "kitchen" | "bar" | "shisha";

export type OrderStatus = "new" | "preparing" | "ready";

export type StaffRole = "admin" | "captain" | "kitchen" | "bar" | "shisha";
export type ApprovalStatus = "pending" | "approved";

export type ItemType = "أكل" | "حلويات" | "مشروبات" | "أراجيل";

export interface MenuItem {
  id: string;
  name: string;
  nameEn?: string;
  description: string;
  price: number;
  needsPriceCheck?: boolean;
  category: string;
  itemType?: ItemType;
  station: Station;
  options?: string;
  image: string;
  available: boolean;
  popular?: boolean;
  healthy?: boolean;
  ingredients?: string[];
  note?: string;
}

export interface MenuItemInput {
  name: string;
  nameEn?: string;
  description: string;
  price: number;
  needsPriceCheck?: boolean;
  category: string;
  itemType?: ItemType;
  station: Station;
  image: string;
  available: boolean;
  popular?: boolean;
  healthy?: boolean;
  options?: string;
}

export interface OrderItem {
  menuItemId: string;
  name: string;
  price: number;
  quantity: number;
  station: Station;
  notes?: string;
}

export interface Order {
  id: string;
  orderNumber: number;
  tableCode: string;
  items: OrderItem[];
  notes?: string;
  totalPrice: number;
  status: OrderStatus;
  stationStatuses: Partial<Record<Station, OrderStatus>>;
  approvalStatus: ApprovalStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ConfirmOrderInput {
  tableCode: string;
  items: OrderItem[];
  notes?: string;
}

export interface ChatCartAction {
  type: "add";
  item: MenuItem;
  quantity: number;
  notes?: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "bot";
  text: string;
  timestamp: string;
  suggestedItems?: MenuItem[];
  quickReplies?: string[];
  serviceTag?: string;
  cartActions?: ChatCartAction[];
  confirmOrderIntent?: boolean;
  orderId?: string;
  requestFeedbackForOrderId?: string;
  issueReport?: {
    tags: string[];
    summary: string;
  };
  charcoalRequest?: {
    label: string;
    notes?: string;
  };
}

export interface CharcoalRequest {
  id: string;
  tableCode: string;
  label: string;
  notes?: string;
  status: "new" | "done";
  createdAt: string;
}

export type FeedbackKind = "review" | "report";

export interface Feedback {
  id: string;
  orderId: string;
  tableCode: string;
  rating: number;
  kind?: FeedbackKind;
  tags?: string[];
  comment?: string;
  resolved?: boolean;
  createdAt: string;
}

export interface SubmitFeedbackInput {
  orderId?: string;
  tableCode: string;
  rating: number;
  kind?: FeedbackKind;
  tags?: string[];
  comment?: string;
}

export interface TableInfo {
  code: string;
  label: string;
  seats: number;
  active: boolean;
}

export interface MenuDemandStat {
  menuItemId: string;
  name: string;
  category: string;
  station: Station;
  itemType: ItemType;
  price: number;
  available: boolean;
  totalQuantity: number;
  orderCount: number;
  revenue: number;
}

export interface AdminSummary {
  totalOrders: number;
  activeOrders: number;
  readyOrders: number;
  totalRevenue: number;
  averageRating: number;
  feedbackCount: number;
  issueCount: number;
  unresolvedIssueCount: number;
  tagBreakdown: { tag: string; count: number }[];
  recentFeedbacks: Feedback[];
  allFeedbacks: Feedback[];
  topOrderedItems: MenuDemandStat[];
  unorderedItems: MenuItem[];
  orderedDishCount: number;
  totalMenuCount: number;
}
