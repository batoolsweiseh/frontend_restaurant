import {
  buildPairingFollowUpMessage,
  buildWelcomeMessage,
  generateBotReply,
  getTimeBasedSuggestions,
  pickBestVoiceTranscript,
} from "@/lib/mock/bot";
import {
  ChatCartAction,
  ChatMessage,
  MenuItem,
  OrderItem,
} from "@/lib/types";
import { delay, fetchSharedSnapshot } from "./storage";

export { getTimeBasedSuggestions, pickBestVoiceTranscript };

let groqChatTemporarilyUnavailable = false;

interface ServerChatResponse {
  fallback?: boolean;
  replyText?: string;
  addItems?: { id: string; quantity: number; notes?: string }[];
  suggestedIds?: string[];
  quickReplies?: string[];
  confirmOrderIntent?: boolean;
  issueTags?: string[];
  charcoalNote?: string | null;
}

export async function getInitialChatMessages(
  tableCode: string
): Promise<ChatMessage[]> {
  await delay(100);
  return [buildWelcomeMessage(tableCode)];
}

export async function sendChatMessage(
  tableCode: string,
  message: string,
  history: ChatMessage[] = [],
  currentCart: OrderItem[] = [],
  voiceAlternatives: string[] = []
): Promise<ChatMessage> {
  const snapshot = await fetchSharedSnapshot();

  if (typeof window !== "undefined" && !groqChatTemporarilyUnavailable) {
    try {
      const compactMenu = snapshot.menu.map((item) => ({
        id: item.id,
        name: item.name,
        nameEn: item.nameEn,
        category: item.category,
        itemType: item.itemType,
        price: item.price,
        needsPriceCheck: item.needsPriceCheck,
        available: item.available,
        description: item.description,
        options: item.options,
      }));

      const compactHistory = history.slice(-8).map((msg) => ({
        role: msg.role,
        text: msg.text,
      }));

      const compactCart = currentCart.map((c) => ({
        menuItemId: c.menuItemId,
        name: c.name,
        quantity: c.quantity,
        notes: c.notes,
      }));

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tableCode,
          message,
          history: compactHistory,
          cart: compactCart,
          voiceAlternatives,
          menu: compactMenu,
        }),
      });

      if (res.status === 503) {
        groqChatTemporarilyUnavailable = true;
      } else if (res.ok) {
        const data = (await res.json()) as ServerChatResponse;
        if (!data.fallback && data.replyText) {
          const menuById = new Map(snapshot.menu.map((item) => [item.id, item]));

          const cartActions: ChatCartAction[] = (data.addItems ?? [])
            .map((entry): ChatCartAction | null => {
              const item = menuById.get(entry.id);
              if (!item || !item.available || item.needsPriceCheck) return null;
              return {
                type: "add",
                item,
                quantity: Math.min(20, Math.max(1, entry.quantity || 1)),
                ...(entry.notes ? { notes: entry.notes } : {}),
              };
            })
            .filter((x): x is ChatCartAction => Boolean(x));

          const suggestedItems: MenuItem[] = (data.suggestedIds ?? [])
            .map((id) => menuById.get(id))
            .filter((item): item is MenuItem => Boolean(item));

          const issueTags = data.issueTags ?? [];
          const charcoalNote = data.charcoalNote ?? null;

          return {
            id: `bot-${Date.now()}`,
            role: "bot",
            text: data.replyText,
            timestamp: new Date().toISOString(),
            cartActions: cartActions.length > 0 ? cartActions : undefined,
            suggestedItems: suggestedItems.length > 0 ? suggestedItems : undefined,
            quickReplies:
              data.quickReplies && data.quickReplies.length > 0
                ? data.quickReplies
                : undefined,
            confirmOrderIntent: Boolean(data.confirmOrderIntent),
            issueReport:
              issueTags.length > 0
                ? { tags: issueTags, summary: message }
                : undefined,
            charcoalRequest: charcoalNote
              ? { label: charcoalNote, notes: message }
              : undefined,
          };
        }
      }
    } catch {
      // Network or transient error — fall back cleanly to local engine
    }
  }

  await delay(350);
  return generateBotReply(
    message,
    snapshot.menu,
    tableCode,
    history,
    currentCart,
    snapshot.orders,
    voiceAlternatives
  );
}

export async function getDrinkPairingForAddedItem(
  addedItem: MenuItem,
  currentCart: OrderItem[]
): Promise<ChatMessage | null> {
  await delay(250);
  const snapshot = await fetchSharedSnapshot();
  return buildPairingFollowUpMessage(
    snapshot.menu,
    addedItem,
    currentCart,
    snapshot.orders
  );
}
