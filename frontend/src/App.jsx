import { useState, useRef, useEffect } from "react";
import "./App.css";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

const STEPS = [
  { title: "Upload", text: "Choose any PDF: a report, paper, contract or notes." },
  { title: "Ask", text: "Type your question in plain English." },
  { title: "Get answers", text: "Read the answer along with the passages it came from." },
];

const REASONS = [
  {
    title: "Skip the scrolling",
    text: "Stop searching through long PDFs by hand. Ask and get to the point.",
  },
  {
    title: "Answers from your document",
    text: "Replies are based on the text of your PDF, not on guesses from the internet.",
  },
  {
    title: "Check the source",
    text: "Every answer comes with the exact passages it used, so you can verify it.",
  },
  {
    title: "Honest when it doesn't know",
    text: "If the answer isn't in the document, DocuMind is built to say so.",
  },
];

export default function App() {
  const [doc, setDoc] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [uploading, setUploading] = useState(false);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, asking]);

  function errorText(data, fallback) {
    return typeof data?.detail === "string" ? data.detail : fallback;
  }

  async function handleUpload(e) {
    const file = e.target.files[0];
    if (!file) return;

    setError("");
    setUploading(true);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch(`${API_URL}/upload`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(errorText(data, "Upload failed"));

      setDoc(data);
      setMessages([]);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleSend(e) {
    e.preventDefault();
    const question = input.trim();
    if (!question || !doc || asking) return;

    setError("");
    setInput("");
    setMessages((prev) => [...prev, { role: "user", text: question }]);
    setAsking(true);

    try {
      const res = await fetch(`${API_URL}/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          document_id: doc.document_id,
          question,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(errorText(data, "Request failed"));

      setMessages((prev) => [
        ...prev,
        { role: "ai", text: data.answer, sources: data.sources },
      ]);
    } catch (err) {
      setError(err.message);
    } finally {
      setAsking(false);
    }
  }

  const uploadInput = (
    <input
      type="file"
      accept="application/pdf"
      onChange={handleUpload}
      disabled={uploading}
      hidden
    />
  );

  return (
    <div className="app">
      <header>
        <h1>DocuMind</h1>
        {doc && (
          <label className="upload-btn">
            {uploading && <span className="spinner" />}
            {uploading ? "Processing..." : "Upload another PDF"}
            {uploadInput}
          </label>
        )}
      </header>

      {doc && (
        <div className="doc-bar">
          {doc.filename} · {doc.chunks_created} chunks
        </div>
      )}

      {error && <div className="error">{error}</div>}

      <main className="messages">
        {!doc && (
          <section className="landing">
            <h2>Ask your PDF anything.</h2>
            <p className="lead">
              DocuMind is an AI assistant that reads your document and answers
              your questions about it, with the sources shown.
            </p>

            <label className="upload-btn big">
              {uploading && <span className="spinner" />}
              {uploading ? "Processing..." : "Upload a PDF to start"}
              {uploadInput}
            </label>

            <h3>How it works</h3>
            <div className="grid steps">
              {STEPS.map((s, i) => (
                <div key={s.title} className="card" style={{ "--i": i }}>
                  <span className="num">{i + 1}</span>
                  <strong>{s.title}</strong>
                  <p>{s.text}</p>
                </div>
              ))}
            </div>

            <h3>Why use it</h3>
            <div className="grid">
              {REASONS.map((r, i) => (
                <div
                  key={r.title}
                  className="card"
                  style={{ "--i": i + STEPS.length }}
                >
                  <strong>{r.title}</strong>
                  <p>{r.text}</p>
                </div>
              ))}
            </div>

            <p className="fine">
              Works with text-based PDFs. Scanned documents (images only) aren't
              supported yet.
            </p>
          </section>
        )}

        {doc && messages.length === 0 && (
          <p className="hint">Ask anything about {doc.filename}.</p>
        )}

        {messages.map((m, i) => (
          <div key={i} className={`msg ${m.role}`}>
            <p>{m.text}</p>
            {m.sources && (
              <details>
                <summary>Sources</summary>
                {m.sources.map((s, j) => (
                  <blockquote key={j}>{s}…</blockquote>
                ))}
              </details>
            )}
          </div>
        ))}

        {asking && (
          <div className="msg ai typing">
            <span />
            <span />
            <span />
          </div>
        )}
        <div ref={bottomRef} />
      </main>

      <form className="composer" onSubmit={handleSend}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={doc ? "Ask a question..." : "Upload a PDF first"}
          disabled={!doc || asking}
        />
        <button type="submit" disabled={!doc || asking || !input.trim()}>
          Send
        </button>
      </form>
    </div>
  );
}