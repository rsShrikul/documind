import { useState, useRef, useEffect } from "react";
import "./App.css";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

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

  return (
    <div className="app">
      <header>
        <h1>DocuMind</h1>
        <label className="upload-btn">
          {uploading ? "Processing..." : doc ? "Upload another PDF" : "Upload PDF"}
          <input
            type="file"
            accept="application/pdf"
            onChange={handleUpload}
            disabled={uploading}
            hidden
          />
        </label>
      </header>

      {doc && (
        <div className="doc-bar">
          {doc.filename} · {doc.chunks_created} chunks
        </div>
      )}

      {error && <div className="error">{error}</div>}

      <main className="messages">
        {!doc && (
          <p className="hint">Upload a PDF to start asking questions about it.</p>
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

        {asking && <div className="msg ai">Thinking...</div>}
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