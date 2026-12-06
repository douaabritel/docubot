import React from "react";

const paths = {
  sidebar: "M3 5h18v14H3z M9 5v14",
  file: "M6 3h8l4 4v14H6z M14 3v5h4 M9 12h6 M9 16h6",
  files: "M8 3h9l4 4v12H8z M17 3v5h4 M4 7v15h13",
  chat: "M4 4h16v12H10l-6 4z M8 9h8 M8 12h5",
  plus: "M12 5v14 M5 12h14",
  spark: "M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6z",
  arrow: "M5 19L19 5 M9 5h10v10",
  send: "M12 19V5 M5 12l7-7 7 7",
};

export function Glyph({ name }: { name: keyof typeof paths }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}

function Mascot() {
  return (
    <div className="mascot" aria-hidden="true">
      <span className="spark spark-left">✦</span>
      <span className="spark spark-right">✧</span>
      <span className="mascot-shadow" />
      <div className="mascot-float">
        <div className="mascot-page">
          <span className="paper-fold" />
          <span className="paper-line" />
          <span className="eyes" />
          <span className="cheeks" />
          <span className="smile" />
        </div>
      </div>
    </div>
  );
}

export function Welcome({ sources, onPrompt }: { sources: string[]; onPrompt: (prompt: string) => void }) {
  const [first, second] = sources;
  const prompts = [
    {
      title: "Get the gist",
      detail: "Summarize a document",
      query: first ? `What are the main takeaways from ${first}?` : "What are the main takeaways from the indexed documents?",
      icon: "file",
      color: "yellow",
    },
    {
      title: "Find an answer",
      detail: "Explore a specific topic",
      query: second ? `What topics does ${second} cover?` : "What topics are covered in the indexed documents?",
      icon: "chat",
      color: "pink",
    },
    {
      title: "Check the source",
      detail: "Ask for filenames",
      query: first ? `What is one important point from ${first}? Cite the filename.` : "What is one important point from the indexed documents? Cite the filename.",
      icon: "files",
      color: "orange",
    },
  ] as const;

  return (
    <section className="welcome">
      <Mascot />
      <h2>Let’s talk <em>documents.</em></h2>
      <p>Ask a question and find answers in your indexed files.</p>
      <div className="suggestions" aria-label="Suggested prompts">
        {prompts.map(({ title, detail, query, icon, color }) => (
          <button key={title} className={`suggestion suggestion-${color}`} onClick={() => onPrompt(query)}>
            <span className="suggestion-top"><Glyph name={icon} /><Glyph name="arrow" /></span>
            <strong>{title}</strong>
            <span>{detail}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
