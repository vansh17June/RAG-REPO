import { useState } from 'react';
import { askQuestion } from '../api';

export default function ChatBox({ provider, docId }) {
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);

  async function handleAsk(e) {
    e.preventDefault();
    if (!question.trim()) return;

    const userMsg = { role: 'user', text: question };
    setMessages((prev) => [...prev, userMsg]);
    setQuestion('');
    setLoading(true);

    try {
      // Send prior turns as history so the model can resolve follow-ups
      // like "what was my last question" — strip sources/provider, the
      // LLM only needs role + text.
      const history = messages.map((m) => ({ role: m.role, text: m.text }));
      const data = await askQuestion({ question: userMsg.text, provider, docId, history });
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: data.answer, sources: data.sources, provider: data.provider },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: `Error: ${err.response?.data?.error || err.message}` },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="chat-box">
      <div className="messages">
        {messages.map((m, i) => (
          <div key={i} className={`message ${m.role}`}>
            <div className="bubble">
              <p>{m.text}</p>
              {m.sources && m.sources.length > 0 && (
                <details>
                  <summary>{m.sources.length} source chunk(s) · via {m.provider}</summary>
                  {m.sources.map((s, j) => (
                    <p key={j} className="source">
                      <strong>{s.docName} (#{s.chunkIndex}):</strong> {s.text}
                    </p>
                  ))}
                </details>
              )}
            </div>
          </div>
        ))}
        {loading && (
          <div className="message assistant">
            <div className="bubble typing">
              <span></span><span></span><span></span>
            </div>
          </div>
        )}
      </div>

      <form onSubmit={handleAsk} className="ask-form">
        <input
          type="text"
          placeholder="Ask a question about your PDF…"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
        />
        <button className="btn" type="submit" disabled={loading}>
          Send
        </button>
      </form>
    </div>
  );
}
