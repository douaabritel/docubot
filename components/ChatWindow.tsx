import React, { useEffect, useRef } from "react";
import type { Message } from "../types";
import { ChatMessage } from "./ChatMessage";
import { LoadingIndicator } from "./LoadingIndicator";

interface ChatWindowProps {
  messages: Message[];
  isLoading: boolean;
}

export function ChatWindow({ messages, isLoading }: ChatWindowProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const followLatest = useRef(true);

  useEffect(() => {
    const panel = scrollRef.current;
    if (panel && followLatest.current) panel.scrollTop = panel.scrollHeight;
  }, [messages, isLoading]);

  return (
    <div className="transcript" ref={scrollRef} onScroll={(event) => {
      const panel = event.currentTarget;
      followLatest.current = panel.scrollHeight - panel.clientHeight - panel.scrollTop < 72;
    }}>
      <div className="transcript-inner" aria-label="Conversation">
        {messages.map((message) => <ChatMessage key={message.id} message={message} />)}
        {isLoading && <LoadingIndicator />}
      </div>
    </div>
  );
}
