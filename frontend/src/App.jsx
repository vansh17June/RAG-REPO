import { useEffect, useState } from 'react';
import FileUpload from './components/FileUpload.jsx';
import ProviderSelector from './components/ProviderSelector.jsx';
import ChatBox from './components/ChatBox.jsx';
import { listDocuments, deleteDocument } from './api';

export default function App() {
  const [provider, setProvider] = useState('groq');
  const [docs, setDocs] = useState([]);
  const [activeDocId, setActiveDocId] = useState(''); // '' = search across all docs

  async function refreshDocs() {
    try {
      const data = await listDocuments();
      setDocs(data);
    } catch (err) {
      console.error(err);
    }
  }

  useEffect(() => {
    refreshDocs();
  }, []);

  function handleUploaded(data) {
    setActiveDocId(data.docId);
    refreshDocs();
  }

  async function handleDelete(id) {
    await deleteDocument(id);
    if (activeDocId === id) setActiveDocId('');
    refreshDocs();
  }

  return (
    <div className="app">
      <header>
        <h1>📄 PDF RAG Chat</h1>
        <p className="subtitle">Upload a PDF, then ask questions about it — powered by Redis vector search + Groq or Gemini.</p>
      </header>

      <div className="toolbar">
        <FileUpload onUploaded={handleUploaded} />
        <ProviderSelector provider={provider} setProvider={setProvider} />
      </div>

      <div className="docs-list">
        <label>
          Search scope:{' '}
          <select value={activeDocId} onChange={(e) => setActiveDocId(e.target.value)}>
            <option value="">All documents</option>
            {docs.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
        <ul>
          {docs.map((d) => (
            <li key={d.id}>
              {d.name} ({d.chunk_count} chunks)
              <button className="link-btn" onClick={() => handleDelete(d.id)}>
                remove
              </button>
            </li>
          ))}
        </ul>
      </div>

      <ChatBox provider={provider} docId={activeDocId} />
    </div>
  );
}
