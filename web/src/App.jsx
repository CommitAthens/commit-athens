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
    <div className="relative min-h-dvh w-full">
      <LanguageToggle lang={lang} onChange={setLang} label={t.languagePicker} />

      {/* Κινητό και tablet: μία στήλη. Laptop και πάνω: τίτλος αριστερά, περιεχόμενο δεξιά. */}
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-6 px-4 pt-20 pb-8 md:max-w-xl md:gap-8 md:pt-24 lg:max-w-6xl lg:px-8">
        <div className="flex flex-1 flex-col gap-6 md:gap-8 lg:grid lg:grid-cols-2 lg:items-center lg:gap-12 xl:gap-20">
          <Header t={t} />

          <main className="flex min-w-0 flex-1 flex-col justify-center">
            {screen === 'form' && <MessageForm t={t.form} message={message} onChange={setMessage} onSend={handleSend} />}
            {screen === 'loading' && <LoadingScreen steps={t.loading} onDone={showResult} />}
            {screen === 'result' &&
              (result.crisis ? (
                <CrisisNotice t={t.crisis} onBack={edit} />
              ) : (
                <Results t={t} lang={lang} result={result} message={message} onEdit={edit} onReset={reset} />
              ))}
          </main>
        </div>

        <footer className="text-center text-xs font-bold opacity-70">{t.footer}</footer>
      </div>
    </div>
  )
}
