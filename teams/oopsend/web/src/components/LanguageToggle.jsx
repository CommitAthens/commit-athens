import { LANGUAGES } from '../lib/i18n.js'

export default function LanguageToggle({ lang, onChange, label }) {
  return (
    <div
      role="group"
      aria-label={label}
      className="absolute top-4 right-4 z-10 flex md:top-6 md:right-8 lg:top-4 lg:right-6 overflow-hidden rounded-full border-3 border-ink bg-cream shadow-[3px_3px_0_0_var(--color-ink)]"
    >
      {LANGUAGES.map(({ code, label: short, name }) => (
        <button
          key={code}
          type="button"
          lang={code}
          title={name}
          aria-pressed={lang === code}
          onClick={() => onChange(code)}
          className={`cursor-pointer px-4 py-2 text-sm font-extrabold ${lang === code ? 'bg-ink text-lime' : 'hover:bg-lime'}`}
        >
          {short}
        </button>
      ))}
    </div>
  )
}
