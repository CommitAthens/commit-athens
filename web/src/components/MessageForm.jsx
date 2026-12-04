const MAX_LENGTH = 500

export default function MessageForm({ t, message, onChange, onSend }) {
  const canSend = message.trim().length > 0

  const submit = (event) => {
    event.preventDefault()
    if (canSend) onSend()
  }

  // Enter στέλνει, Shift+Enter αλλάζει γραμμή
  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) submit(event)
  }

  return (
    <form onSubmit={submit} className="card animate-pop overflow-hidden">
      <div className="flex items-center gap-3 border-b-3 border-ink bg-sky px-4 py-3">
        <span className="grid size-11 place-items-center rounded-full border-3 border-ink bg-cream text-xl">💔</span>
        <div>
          <p className="font-extrabold">{t.contact}</p>
          <p className="text-xs font-bold opacity-70">{t.lastSeen}</p>
        </div>
      </div>

      <div className="flex flex-col gap-4 p-4 sm:p-6">
        <label htmlFor="message" className="font-extrabold">
          {t.label}
        </label>
        <textarea
          id="message"
          value={message}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          maxLength={MAX_LENGTH}
          rows={4}
          placeholder={t.placeholder}
          className="w-full resize-none rounded-2xl border-3 border-ink bg-white p-4 text-lg font-medium outline-none focus:ring-4 focus:ring-grape/50"
        />
        <p className="-mt-2 text-right text-xs font-bold opacity-60">
          {message.length}/{MAX_LENGTH}
        </p>

        <div className="flex flex-wrap gap-2">
          {t.examples.map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => onChange(example)}
              className="cursor-pointer rounded-full border-2 border-ink bg-white px-3 py-2 text-sm font-bold hover:bg-lime sm:py-1"
            >
              {example}
            </button>
          ))}
        </div>

        <button type="submit" disabled={!canSend} className="btn bg-hotpink">
          {t.send}
        </button>
      </div>
    </form>
  )
}
