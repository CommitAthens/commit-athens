export default function CrisisNotice({ t, onBack }) {
  return (
    <section className="card animate-pop flex flex-col gap-4 p-6 text-center">
      <p className="text-6xl" aria-hidden="true">🫂</p>
      <h2 className="text-2xl font-extrabold">{t.title}</h2>
      <p className="font-medium">
        {t.body}
      </p>
      <a href="tel:1018" className="btn bg-lime">{t.helpline}</a>
      <a href="tel:112" className="btn bg-sky">{t.emergency}</a>
      <button type="button" onClick={onBack} className="cursor-pointer font-bold underline">{t.back}</button>
    </section>
  )
}
