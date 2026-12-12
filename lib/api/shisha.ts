import { CharcoalRequest } from "@/lib/types";
import {
  fetchSharedSnapshot,
  postSharedSync,
} from "./storage";

export async function getCharcoalRequests(): Promise<CharcoalRequest[]> {
  const snapshot = await fetchSharedSnapshot();
  return [...(snapshot.charcoalRequests ?? [])].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export async function requestCharcoalService(input: {
  tableCode: string;
  label: string;
  notes?: string;
}): Promise<CharcoalRequest> {
  const synced = await postSharedSync<{ request: CharcoalRequest }>({
    action: "requestCharcoal",
    tableCode: input.tableCode,
    label: input.label,
    notes: input.notes,
  });
  return synced.request;
}

export async function completeCharcoalRequest(
  requestId: string
): Promise<CharcoalRequest> {
  const synced = await postSharedSync<{ request: CharcoalRequest }>({
    action: "completeCharcoal",
    requestId,
  });
  return synced.request;
}
