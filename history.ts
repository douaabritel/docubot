import type { Message } from "./types";

export interface Conversation {
  id: string;
  messages: Message[];
}

export interface ChatHistory {
  activeId: string | null;
  conversations: Conversation[];
}

const storageKey = "docubot.chat-history.v1";

export function readHistory(): ChatHistory {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? "null") as ChatHistory | null;
    if (!saved || !Array.isArray(saved.conversations)) return emptyHistory();
    const conversations = saved.conversations.filter((chat) =>
      typeof chat?.id === "string" && Array.isArray(chat.messages) && chat.messages.length > 0 &&
      chat.messages.every((item) => typeof item?.id === "number" && typeof item.text === "string" &&
        (item.sender === "user" || item.sender === "bot"))
    );
    const activeId = conversations.some((chat) => chat.id === saved.activeId) ? saved.activeId : null;
    return { conversations, activeId };
  } catch {
    return emptyHistory();
  }
}

function emptyHistory(): ChatHistory {
  return { activeId: null, conversations: [] };
}

export function saveHistory(history: ChatHistory) {
  localStorage.setItem(storageKey, JSON.stringify(history));
}
