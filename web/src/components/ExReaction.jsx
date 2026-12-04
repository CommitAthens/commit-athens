export default function ExReaction({ reaction, lang, title }) {
  return (
    <div className="card p-5 text-center lg:p-3">
      <p className="text-sm font-extrabold uppercase">{title}</p>
      <p className="mt-3 text-5xl font-extrabold lg:mt-1 lg:text-3xl short:hidden" aria-hidden="true">{reaction.icon}</p>
      <p className="mt-2 text-xl font-extrabold break-words lg:mt-1 lg:text-base">{reaction.text[lang]}</p>
    </div>
  )
}
