import { useCallback, useState } from 'react'
import Header from './components/Header.jsx'
import LanguageToggle from './components/LanguageToggle.jsx'
import MessageForm from './components/MessageForm.jsx'
import LoadingScreen from './components/LoadingScreen.jsx'
import Results from './components/Results.jsx'
import CrisisNotice from './components/CrisisNotice.jsx'
import { analyze } from './lib/analyze.js'
import { useLanguage } from './lib/useLanguage.js'

export default function App() {
  const { lang, setLang, t } = useLanguage()
  const [screen, setScreen] = useState('form') // form | loading | result
  const [message, setMessage] = useState('')
  const [result, setResult] = useState(null)

  const handleSend = () => {
    const analysis = analyze(message)
    setResult(analysis)
    setScreen(analysis.crisis ? 'result' : 'loading')
  }

  const showResult = useCallback(() => setScreen('result'), [])

  const edit = () => setScreen('form')

  const reset = () => {
    setMessage('')
    setScreen('form')
  }

  return (
    <div className="relative mx-auto min-h-screen w-full">
      <LanguageToggle lang={lang} onChange={setLang} label={t.languagePicker} />

      <div className="mx-auto flex min-h-screen w-full max-w-md flex-col gap-6 px-4 pt-20 pb-8">
        <Header t={t} />

        <main className="flex flex-1 flex-col justify-center">
          {screen === 'form' && <MessageForm t={t.form} message={message} onChange={setMessage} onSend={handleSend} />}
          {screen === 'loading' && <LoadingScreen steps={t.loading} onDone={showResult} />}
          {screen === 'result' &&
            (result.crisis ? (
              <CrisisNotice t={t.crisis} onBack={edit} />
            ) : (
              <Results t={t} result={result} message={message} onEdit={edit} onReset={reset} />
            ))}
        </main>

        <footer className="text-center text-xs font-bold opacity-70">{t.footer}</footer>
      </div>
    </div>
  )
}
