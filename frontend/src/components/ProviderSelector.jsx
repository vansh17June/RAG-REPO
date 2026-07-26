export default function ProviderSelector({ provider, setProvider }) {
  return (
    <div className="provider-selector">
      <span>Answer using:</span>
      <label>
        <input
          type="radio"
          name="provider"
          value="groq"
          checked={provider === 'groq'}
          onChange={() => setProvider('groq')}
        />
        Groq (Llama 3.3)
      </label>
      <label>
        <input
          type="radio"
          name="provider"
          value="gemini"
          checked={provider === 'gemini'}
          onChange={() => setProvider('gemini')}
        />
        Gemini (2.0 Flash)
      </label>
    </div>
  );
}
