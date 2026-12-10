import { AdminSummary } from "@/lib/types";
import { fetchSharedSnapshot } from "./storage";

export async function getAdminSummary(): Promise<AdminSummary> {
  const snapshot = await fetchSharedSnapshot();
  const orders = snapshot.orders;
  const feedbacks = snapshot.feedbacks;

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
  };
}
