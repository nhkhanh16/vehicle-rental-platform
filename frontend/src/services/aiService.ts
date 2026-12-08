import { apiRequest } from "./apiClient";

export interface AiConversation {
  conversationId: string;
  ttlMinutes: number;
  expiresAt: string;
}

export interface AiChatReply {
  conversationId: string;
  reply: string;
  expiresAt: string;
  refused: boolean;
}

export async function createAiConversation(signal?: AbortSignal): Promise<AiConversation> {
  return apiRequest<AiConversation>("/ai/conversations", {
    method: "POST",
    signal,
  });
}

export async function sendAiMessage(
  conversationId: string,
  message: string,
  signal?: AbortSignal
): Promise<AiChatReply> {
  return apiRequest<AiChatReply>("/ai/chat", {
    method: "POST",
    body: JSON.stringify({ conversationId, message }),
    signal,
  });
}
