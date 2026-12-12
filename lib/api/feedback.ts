import { Feedback, SubmitFeedbackInput } from "@/lib/types";
import {
  fetchSharedSnapshot,
  postSharedSync,
} from "./storage";

export async function getFeedbacks(): Promise<Feedback[]> {
  const snapshot = await fetchSharedSnapshot();
  return [...snapshot.feedbacks].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export async function getFeedbackForOrder(
  orderId: string
): Promise<Feedback | null> {
  const snapshot = await fetchSharedSnapshot();
  return (
    snapshot.feedbacks.find(
      (f) => f.orderId === orderId && (f.kind ?? "review") === "review"
    ) ?? null
  );
}

export async function submitFeedback(
  input: SubmitFeedbackInput
): Promise<Feedback> {
  const kind = input.kind ?? "review";
  if (kind === "review" && (input.rating < 1 || input.rating > 5)) {
    throw new Error("الرجاء اختيار تقييم من 1 إلى 5 نجوم");
  }

  const synced = await postSharedSync<{ feedback: Feedback }>({
    action: "submitFeedback",
    input: { ...input, kind },
  });
  return synced.feedback;
}

export async function submitCustomerReport(input: {
  orderId?: string;
  tableCode: string;
  tags: string[];
  comment: string;
}): Promise<Feedback> {
  return submitFeedback({
    orderId: input.orderId,
    tableCode: input.tableCode,
    rating: 0,
    kind: "report",
    tags: input.tags,
    comment: input.comment,
  });
}

export async function toggleFeedbackResolved(
  feedbackId: string,
  resolved: boolean
): Promise<Feedback | null> {
  const synced = await postSharedSync<{ feedback: Feedback }>({
    action: "resolveFeedback",
    feedbackId,
    resolved,
  });
  return synced.feedback;
}
