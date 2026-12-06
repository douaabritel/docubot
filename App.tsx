import React, { useState, useRef, useEffect } from "react";
import type { Message } from "./types";
import { ChatWindow } from "./components/ChatWindow";
import { ChatInput } from "./components/ChatInput";
import { Glyph, Welcome } from "./components/Workspace";
import { readBackendStatus, streamAnswer, type BackendStatus } from "./chatApi";
import { readHistory, saveHistory } from "./history";

const App: React.FC = () => {
  const [history, setHistory] = useState(readHistory);
  const [pending, setPending] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [storageError, setStorageError] = useState(false);
  const [backend, setBackend] = useState<BackendStatus | null>(null);
  const [view, setView] = useState<"chat" | "documents">("chat");
  const [draft, setDraft] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(() => window.matchMedia("(min-width: 721px)").matches);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const sendingRef = useRef(false);
  const savedMessages = history.conversations.find((chat) => chat.id === history.activeId)?.messages ?? [];
  const messages = [...savedMessages, ...pending];
  const sources = backend?.sources ?? [];

  useEffect(() => {
    const controller = new AbortController();
    let retry: ReturnType<typeof setTimeout>;
    async function connect() {
      try {
        const status = await readBackendStatus(controller.signal);
        setBackend(status);
        if (!status.configured && !controller.signal.aborted) retry = setTimeout(connect, 3000);
      } catch {
        if (!controller.signal.aborted) retry = setTimeout(connect, 3000);
      }
    }
    void connect();
    return () => {
      controller.abort();
      clearTimeout(retry);
    };
  }, []);

  useEffect(() => {
    try {
      saveHistory(history);
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }, [history]);

  function openChat(id: string | null) {
    if (sendingRef.current) return;
    setHistory((current) => ({ ...current, activeId: id }));
    setDraft("");
    setError(null);
    setView("chat");
  }

  function startNewChat() {
    openChat(null);
  }

  function applyPrompt(prompt: string) {
    setDraft(prompt);
    inputRef.current?.focus();
  }

  async function handleSendMessage(inputText: string) {
    if (!inputText.trim() || sendingRef.current || !backend?.configured) return;
    if (inputText.length > 8000) {
      setError("Keep your message under 8,000 characters.");
      return;
    }

    sendingRef.current = true;
    const id = history.activeId ?? crypto.randomUUID();
    const messageId = Math.max(Date.now(), (savedMessages.at(-1)?.id ?? 0) + 1);
    const user: Message = { id: messageId, text: inputText, sender: "user" };
    const answer = (text: string): Message => ({ id: messageId + 1, text, sender: "bot" });
    setPending([user]);
    setIsLoading(true);
    setError(null);
    setDraft("");

    try {
      const result = await streamAnswer(inputText, savedMessages, (partial) => setPending([user, answer(partial)]));
      setHistory((current) => ({
        activeId: id,
        conversations: [
          { id, messages: [...savedMessages, user, { ...answer(result.text), passages: result.passages }] },
          ...current.conversations.filter((chat) => chat.id !== id),
        ],
      }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Chat request failed.");
      setDraft((current) => current || inputText);
    } finally {
      setPending([]);
      sendingRef.current = false;
      setIsLoading(false);
    }
  }

  return (
    <div className="workspace" data-sidebar-open={sidebarOpen} data-welcome={view === "chat" && messages.length === 0}>
      <aside className="sidebar" id="workspace-sidebar" aria-label="DocuBot sidebar" inert={!sidebarOpen}>
        <div className="wordmark"><span className="brand-mark"><Glyph name="file" /></span> DocuBot<span className="brand-period">.</span></div>
        <button className="new-chat" onClick={startNewChat} disabled={isLoading}>
          <Glyph name="plus" /> <span>New chat</span>
        </button>
        <nav aria-label="Workspace">
          <button className="nav-item" aria-current={view === "chat" ? "page" : undefined} onClick={() => setView("chat")}>
            <Glyph name="chat" /> Chat
          </button>
          <button className="nav-item" aria-current={view === "documents" ? "page" : undefined} onClick={() => setView("documents")}>
            <Glyph name="files" /> Documents
          </button>
        </nav>
        {history.conversations.length > 0 && (
          <details className="history-panel" open>
            <summary>Recent chats</summary>
            <div className="history-list">
              {history.conversations.map((chat) => (
                <button key={chat.id} className="history-item" disabled={isLoading}
                  aria-current={view === "chat" && chat.id === history.activeId ? "true" : undefined}
                  onClick={() => openChat(chat.id)} title={chat.messages[0].text}>
                  {chat.messages[0].text}
                </button>
              ))}
            </div>
          </details>
        )}
        <div className="sidebar-status">
          <span className="status-dot" />
          {!backend ? "Connecting to FastAPI" : sources.length ? `${sources.length} indexed source${sources.length === 1 ? "" : "s"}` : "No indexed sources"}
        </div>
      </aside>

      <main className="main-panel">
        <header className="topbar">
          <div className="topbar-heading">
            <button type="button" className="sidebar-toggle"
              aria-label={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
              title={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
              aria-expanded={sidebarOpen} aria-controls="workspace-sidebar"
              onClick={() => setSidebarOpen((open) => !open)}>
              <Glyph name="sidebar" />
            </button>
            <h1>{view === "chat" ? "Document chat" : "Documents"}</h1>
          </div>
          <span className="model-label"><Glyph name="spark" /> {backend?.model === "gemini-3.5-flash-lite" ? "Gemini 3.5 Flash-Lite" : backend?.model ?? "Gemini"}</span>
        </header>

        {view === "documents" ? (
          <section className="document-view">
            <h2>Indexed documents</h2>
            <p>These files are available to DocuBot’s retrieval pipeline.</p>
            {sources.length ? (
              <ul className="document-list">
                {sources.map((source) => <li key={source}><Glyph name="file" /> {source}</li>)}
              </ul>
            ) : <p role="status">{!backend ? "Start FastAPI to see indexed documents." : "No documents found in the current index."}</p>}
          </section>
        ) : (
          <>
            {messages.length ? <ChatWindow messages={messages} isLoading={isLoading} /> :
              <div className="welcome-scroll"><Welcome sources={sources} onPrompt={applyPrompt} /></div>}
            <footer className="composer">
              <ChatInput
                inputRef={inputRef}
                value={draft}
                onChange={setDraft}
                onSendMessage={handleSendMessage}
                isLoading={isLoading || !backend?.configured}
              />
              {error ? <p className="error" role="alert">{error}</p> :
                !backend ? <p className="setup-note">Start FastAPI on port 8000.</p> :
                !backend.configured ? <p className="setup-note">Set <code>GEMINI_API_KEY</code> in <code>backend/.env</code> and restart FastAPI.</p> :
                <p className="composer-hint">Enter to send · Shift + Enter for a new line</p>}
              {storageError && <p className="error" role="status">This browser couldn’t save your chat history.</p>}
            </footer>
          </>
        )}
      </main>
    </div>
  );
};

export default App;
