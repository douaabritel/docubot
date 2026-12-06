import React from "react";
import { Glyph } from "./Workspace";

interface ChatInputProps {
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  value: string;
  onChange: (value: string) => void;
  onSendMessage: (message: string) => void;
  isLoading: boolean;
}

export function ChatInput({ inputRef, value, onChange, onSendMessage, isLoading }: ChatInputProps) {
  function submit() {
    if (isLoading || !value.trim()) return;
    onSendMessage(value);
  }

  return (
    <form className="chat-input" onSubmit={(event) => { event.preventDefault(); submit(); }}>
      <textarea
        ref={inputRef}
        aria-label="Message"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            submit();
          }
        }}
        placeholder="Ask about your documents…"
        maxLength={8000}
        rows={2}
      />
      <button type="submit" aria-label="Send message" disabled={isLoading || !value.trim()}>
        <Glyph name="send" />
      </button>
    </form>
  );
}
