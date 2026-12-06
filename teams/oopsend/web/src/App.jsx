import { useCallback, useState } from 'react'
import Header from './components/Header.jsx'
import LanguageToggle from './components/LanguageToggle.jsx'
import MessageForm from './components/MessageForm.jsx'
import LoadingScreen from './components/LoadingScreen.jsx'
import Results from './components/Results.jsx'
import CrisisNotice from './components/CrisisNotice.jsx'
import { analyze } from './lib/analyze.js'
import { pickContent } from './lib/pick.js'
import { useLanguage } from './lib/useLanguage.js'

export default function App() {
  const { lang, setLang, t } = useLanguage()
  const [screen, setScreen] = useState('form') // form | loading | result
  const [message, setMessage] = useState('')
  const [result, setResult] = useState(null)

  const handleSend = () => {
    const analysis = analyze(message)
    // Το σκορ βγαίνει από το μήνυμα, ενώ roast, meme, αντίδραση και τραγούδια αλλάζουν σε κάθε send
    setResult(analysis.crisis ? analysis : { ...analysis, picks: pickContent(analysis.tier) })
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

      {/* Κινητό και tablet: μία στήλη με scroll. PC: λογότυπο πάνω αριστερά και όλα σε μία οθόνη. */}
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-6 px-4 pt-20 pb-8 md:max-w-xl md:gap-8 md:pt-24 lg:h-dvh lg:min-h-0 lg:max-w-none lg:gap-2 lg:px-6 lg:pt-4 lg:pb-2">
        <Header t={t} />

        <main className="flex min-w-0 flex-1 flex-col justify-center lg:min-h-0 lg:justify-start lg:overflow-y-auto lg:p-2">
          {screen === 'result' && !result.crisis ? (
            <div className="lg:mx-auto lg:h-full lg:w-full lg:max-w-7xl">
              <Results t={t} lang={lang} result={result} message={message} onEdit={edit} onReset={reset} />
            </div>
          ) : (
            <div className="lg:my-auto lg:mx-auto lg:w-full lg:max-w-xl">
              {screen === 'form' && <MessageForm t={t.form} message={message} onChange={setMessage} onSend={handleSend} />}
              {screen === 'loading' && <LoadingScreen steps={t.loading} onDone={showResult} />}
              {screen === 'result' && <CrisisNotice t={t.crisis} onBack={edit} />}
            </div>
          )}
        </main>

        <footer className="text-center text-xs font-bold opacity-70">{t.footer}</footer>
      </div>
    </div>
  )
}
