const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';

export async function askGroq({ question, context, history = [] }) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error('GROQ_API_KEY is not set on the server.');
  }

  const historyMessages = history.map((m) => ({
    role: m.role === 'assistant' ? 'assistant' : 'user',
    content: m.text,
  }));

  const res = await fetch(GROQ_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      temperature: 0.2,
      messages: [
        {
          role: 'system',
          content:
            'You are a helpful assistant that answers questions strictly using the provided document context. ' +
            'If the answer is not contained in the context, say you could not find it in the document. ' +
            'You also have access to the earlier turns of this conversation — use them to resolve references ' +
            'like "my last question" or follow-ups, even though document context is only attached to this turn.',
        },
        ...historyMessages,
        {
          role: 'user',
          content: `Context from the document:\n"""\n${context}\n"""\n\nQuestion: ${question}`,
        },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Groq request failed: ${res.status} ${errText}`);
  }

  const data = await res.json();
  return data.choices[0].message.content;
}
