import { INITIAL_FEEDBACKS } from "@/lib/mock/orders";
import { Feedback, SubmitFeedbackInput } from "@/lib/types";
import {
  fetchSharedSnapshot,
  postSharedSync,
  readStore,
  STORAGE_KEYS,
  writeStore,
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

  const synced = await postSharedSync<{ feedback?: Feedback }>({
    action: "submitFeedback",
    input: { ...input, kind },
  });
  if (synced?.feedback) {
    return synced.feedback;
  }

  const current = readStore<Feedback[]>(
    STORAGE_KEYS.FEEDBACKS,
    INITIAL_FEEDBACKS
  );
  if (kind === "review") {
    const existing = current.find(
      (f) => f.orderId === input.orderId && (f.kind ?? "review") === "review"
    );
    if (existing) {
      return existing;
    }
  }

  const tags = input.tags?.filter(Boolean);
  const hasIssue =
    kind === "report" ||
    (input.rating > 0 && input.rating <= 3) ||
    Boolean(tags?.some((t) => t !== "كل إشي ممتاز وراقي"));

  const feedback: Feedback = {
    id: `fb-${Date.now()}`,
    orderId: input.orderId,
    tableCode: input.tableCode,
    rating: input.rating,
    kind,
    tags: tags && tags.length > 0 ? tags : undefined,
    comment: input.comment?.trim() || undefined,
    resolved: !hasIssue,
    createdAt: new Date().toISOString(),
  };

  writeStore(STORAGE_KEYS.FEEDBACKS, [feedback, ...current]);
  return feedback;
}

export async function submitCustomerReport(input: {
  orderId?: string;
  tableCode: string;
  tags: string[];
  comment: string;
}): Promise<Feedback> {
  return submitFeedback({
    orderId: input.orderId || `table-${input.tableCode}-${Date.now()}`,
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
  const synced = await postSharedSync<{ feedback?: Feedback }>({
    action: "resolveFeedback",
    feedbackId,
    resolved,
  });
  if (synced?.feedback) {
    return synced.feedback;
  }

  const current = readStore<Feedback[]>(
    STORAGE_KEYS.FEEDBACKS,
    INITIAL_FEEDBACKS
  );
  let updated: Feedback | null = null;
  const next = current.map((f) => {
    if (f.id !== feedbackId) return f;
    updated = { ...f, resolved };
    return updated;
  });
  writeStore(STORAGE_KEYS.FEEDBACKS, next);
  return updated;
}
