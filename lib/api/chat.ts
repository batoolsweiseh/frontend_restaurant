import {
  buildPairingFollowUpMessage,
  buildWelcomeMessage,
  generateBotReply,
  getTimeBasedSuggestions,
  pickBestVoiceTranscript,
} from "@/lib/mock/bot";

export { getTimeBasedSuggestions, pickBestVoiceTranscript };
import { ChatMessage, MenuItem, OrderItem } from "@/lib/types";
import { delay, fetchSharedSnapshot } from "./storage";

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
  await delay(450);
  const snapshot = await fetchSharedSnapshot();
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
