import type { Message, RetrievedPassage } from "./types";

export type BackendStatus = { model: string; configured: boolean; sources: string[] };

export async function readBackendStatus(signal: AbortSignal): Promise<BackendStatus> {
  const response = await fetch("/api/status", { signal, cache: "no-store" });
  if (!response.ok) throw new Error("FastAPI is unavailable.");
  return response.json();
}

export async function streamAnswer(
  question: string,
  messages: Message[],
  onText: (text: string) => void,
): Promise<{ text: string; passages?: RetrievedPassage[] }> {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      question,
      history: messages.slice(-12).map(({ sender, text }) => ({ sender, text: text.slice(0, 16000) })),
    }),
  });
  if (!response.ok || !response.body) {
    if (response.status === 503) throw new Error("Set GEMINI_API_KEY in backend/.env and restart FastAPI.");
    throw new Error("Couldn’t reach DocuBot’s chat API. Check FastAPI and try again.");
  }

  let answer = "";
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  try {
    let buffer = "";
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      const lines = (buffer + value).split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.trim()) continue;
        const event = JSON.parse(line);
        if (event.error) throw new Error(event.error);
        if (event.done && answer.trim()) return { text: answer, passages: event.passages };
        if (event.text) {
          answer += event.text;
          onText(answer);
        }
      }
    }
    throw new Error("The reply was interrupted. Send your message again to retry.");
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
