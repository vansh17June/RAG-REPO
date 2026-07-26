const GEMINI_GENERATE_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent';
  

export async function askGemini({ question, context, history = [] }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not set on the server.');
  }

  const instructions =
    'You are a helpful assistant that answers questions strictly using the provided document context. ' +
    'If the answer is not contained in the context, say you could not find it in the document. ' +
    'You also have access to the earlier turns of this conversation — use them to resolve references ' +
    'like "my last question" or follow-ups, even though document context is only attached to this turn.\n\n';

  const historyContents = history.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.text }],
  }));

  const finalPrompt = `Context from the document:\n"""\n${context}\n"""\n\nQuestion: ${question}`;

  const res = await fetch(`${GEMINI_GENERATE_URL}?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: instructions }] },
      contents: [...historyContents, { role: 'user', parts: [{ text: finalPrompt }] }],
      generationConfig: { temperature: 0.2 },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini request failed: ${res.status} ${errText}`);
  }

  const data = await res.json();
  return data.candidates[0].content.parts[0].text;
}
