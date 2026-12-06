import React, { useId, useRef } from "react";
import type { Message } from "../types";
import { Glyph } from "./Workspace";

export function ChatMessage({ message }: { message: Message }) {
  const isUser = message.sender === "user";
  const id = useId();
  const inspector = useRef<HTMLDetailsElement>(null);
  const passages = isUser ? undefined : message.passages;
  const parts = message.text.split(/(\*\*[^*\n]+\*\*|\*[^\s*][^*\n]*\*|`[^`\n]+`|\[[1-9]\d*\])/g);

  function openPassage(passageId: number) {
    if (inspector.current) inspector.current.open = true;
    const target = document.getElementById(`${id}-passage-${passageId}`);
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "nearest" });
  }

  return (
    <article className={`message ${isUser ? "message-user" : "message-bot"}`}>
      <div className="message-author">{!isUser && <Glyph name="file" />}{isUser ? "You" : "DocuBot"}</div>
      <div className="message-body">{parts.map((part, index) => {
        if (index % 2 === 0) return part;
        if (part.startsWith("**")) return <strong key={index}>{part.slice(2, -2)}</strong>;
        if (part.startsWith("*")) return <em key={index}>{part.slice(1, -1)}</em>;
        if (part.startsWith("`")) return <code key={index}>{part.slice(1, -1)}</code>;
        const passage = passages?.find((candidate) => part === `[${candidate.id}]`);
        return passage ? (
          <button className="citation" key={index} type="button"
            aria-label={`Open passage ${passage.id} from ${passage.source}`}
            onClick={() => openPassage(passage.id)}>{part}</button>
        ) : part;
      })}</div>
      {passages !== undefined && (
        <details ref={inspector} className="retrieval">
          <summary>Retrieved passages ({passages.length})</summary>
          {passages.length ? (
            <ol>
              {passages.map((passage) => (
                <li key={passage.id} id={`${id}-passage-${passage.id}`} tabIndex={-1}>
                  <div className="retrieval-header">
                    <strong>[{passage.id}] {passage.source}</strong>
                    <span>Cosine similarity {passage.score.toFixed(4)}</span>
                  </div>
                  <blockquote>{passage.text}</blockquote>
                </li>
              ))}
            </ol>
          ) : <p>No passages were retrieved for this reply.</p>}
        </details>
      )}
    </article>
  );
}
