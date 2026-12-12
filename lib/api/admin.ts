import { AdminSummary, ItemType, MenuDemandStat } from "@/lib/types";
import { fetchSharedSnapshot } from "./storage";

function inferItemType(station: string, category: string): ItemType {
  if (station === "bar") return "مشروبات";
  if (station === "shisha") return "أراجيل";
  if (category.includes("حلوي")) return "حلويات";
  return "أكل";
}

export async function getAdminSummary(): Promise<AdminSummary> {
  const snapshot = await fetchSharedSnapshot();
  const orders = snapshot.orders;
  const feedbacks = snapshot.feedbacks;
  const menu = snapshot.menu;

  const totalOrders = orders.length;
  const activeOrders = orders.filter((o) => o.status !== "ready").length;
  const readyOrders = orders.filter((o) => o.status === "ready").length;
  const totalRevenue = orders.reduce((sum, o) => sum + o.totalPrice, 0);

  const ratedFeedbacks = feedbacks.filter((f) => f.rating > 0);
  const feedbackCount = feedbacks.length;
  const averageRating =
    ratedFeedbacks.length > 0
      ? Number(
          (
            ratedFeedbacks.reduce((sum, f) => sum + f.rating, 0) /
            ratedFeedbacks.length
          ).toFixed(1)
        )
      : 0;

  const isIssueFeedback = (f: typeof feedbacks[number]) =>
    f.kind === "report" ||
    (f.rating > 0 && f.rating <= 3) ||
    Boolean(f.tags?.some((t) => t !== "كل إشي ممتاز وراقي"));

  const issueCount = feedbacks.filter(isIssueFeedback).length;
  const unresolvedIssueCount = feedbacks.filter(
    (f) => isIssueFeedback(f) && !f.resolved
  ).length;

  const tagCounts = new Map<string, number>();
  for (const fb of feedbacks) {
    for (const tag of fb.tags ?? []) {
      tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
    }
  }
  const tagBreakdown = Array.from(tagCounts.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count);

  const allFeedbacks = [...feedbacks].sort(
    (a, b) =>
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  const recentFeedbacks = allFeedbacks.slice(0, 5);

  // Demand analytics: most ordered vs never-ordered menu items
  const menuById = new Map(menu.map((m) => [m.id, m]));
  const statsMap = new Map<string, MenuDemandStat>();

  for (const order of orders) {
    const seenInOrder = new Set<string>();
    for (const oi of order.items) {
      const menuItem = menuById.get(oi.menuItemId);
      const existing = statsMap.get(oi.menuItemId);
      const itemType =
        menuItem?.itemType ??
        inferItemType(oi.station, menuItem?.category ?? "");

      if (existing) {
        existing.totalQuantity += oi.quantity;
        existing.revenue += oi.price * oi.quantity;
        if (!seenInOrder.has(oi.menuItemId)) {
          existing.orderCount += 1;
        }
      } else {
        statsMap.set(oi.menuItemId, {
          menuItemId: oi.menuItemId,
          name: menuItem?.name ?? oi.name,
          category: menuItem?.category ?? "أخرى",
          station: menuItem?.station ?? oi.station,
          itemType,
          price: menuItem?.price ?? oi.price,
          available: menuItem?.available ?? true,
          totalQuantity: oi.quantity,
          orderCount: 1,
          revenue: oi.price * oi.quantity,
        });
      }
      seenInOrder.add(oi.menuItemId);
    }
  }

  const topOrderedItems = Array.from(statsMap.values()).sort(
    (a, b) => b.totalQuantity - a.totalQuantity || b.revenue - a.revenue
  );
  const orderedIds = new Set(statsMap.keys());
  const unorderedItems = menu.filter((m) => !orderedIds.has(m.id));

  return {
    totalOrders,
    activeOrders,
    readyOrders,
    totalRevenue,
    averageRating,
    feedbackCount,
    issueCount,
    unresolvedIssueCount,
    tagBreakdown,
    recentFeedbacks,
    allFeedbacks,
    topOrderedItems,
    unorderedItems,
    orderedDishCount: orderedIds.size,
    totalMenuCount: menu.length,
  };
}
