import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { isSupabaseConfigured, supabase } from './supabase'

const injuryOptions = [
  'לא נפגעתי',
  'אני לא נפגעתי אך שמעתי על עיוור אחר שנפגע',
  'הייתי קרוב לפגיעה',
  'נפגעתי ממכונית',
] as const
const crossingOptions = [
  'תמיד כן',
  'אף פעם לא',
  'לעיתים כן ולעיתים לא',
] as const
const sidewalkOptions: { value: SidewalkChoice; label: string }[] = [
  { value: 'yes', label: 'כן' },
  { value: 'no', label: 'לא' },
  { value: 'other', label: 'אחר' },
]
const crossingLocationOptions = [
  'איני מצליח לאתר את מעבר החצייה בעצמי',
  'לעיתים אני מצליח לאתר ולעיתים איני מצליח',
  'אני מזהה את הנמכת המדרכה',
  'אני מזהה במקל או ברגל סימן מישושי שמוביל למעבר החצייה',
  'אני שומע את הרמזור המתקתק, אם ישנו',
  'אחר',
] as const

const safetyOptions: { value: SafetyChoice; label: string }[] = [
  { value: 'yes', label: 'כן' },
  { value: 'no', label: 'לא' },
  { value: 'other', label: 'אחר' },
]

type SafetyChoice = 'yes' | 'no' | 'other'
type SidewalkChoice = 'yes' | 'no' | 'other'
type CrossingChoice = (typeof crossingOptions)[number]
type QuestionFilter =
  | 'all'
  | 'feeling_safe'
  | 'sidewalk_independently'
  | 'sidewalk_other'
  | 'crossing_independently'
  | 'crossing_reason'
  | 'injured_crossing'
  | 'injury_count'
  | 'crossing_location'
  | 'crossing_location_other'
const textAnswerFilterPaths: Partial<Record<QuestionFilter, string>> = {
  sidewalk_other: 'answers->sidewalk_independently->>text',
  crossing_reason: 'answers->>crossing_reason',
  injury_count: 'answers->>injury_count',
  crossing_location_other: 'answers->>crossing_location_other',
}
type Answers = {
  feeling_safe: { choice: SafetyChoice; text?: string }
  sidewalk_independently?: { choice: SidewalkChoice; text?: string }
  crossing_independently?: CrossingChoice
  crossing_reason?: string
  injured_crossing: string[]
  injury_count?: string
  crossing_location?: string[]
  crossing_location_other?: string
}
type ResponseRow = {
  id: string
  submitted_at: string
  answers: Answers
}

const PAGE_SIZE = 25

function moveRovingFocus(
  event: React.KeyboardEvent<HTMLInputElement>,
  options: Array<HTMLInputElement | null>,
  currentIndex: number,
  setActiveIndex: (index: number) => void,
) {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return

  event.preventDefault()
  const direction = event.key === 'ArrowDown' ? 1 : -1
  const nextIndex = (currentIndex + direction + options.length) % options.length
  setActiveIndex(nextIndex)
  options[nextIndex]?.focus()
}

function App() {
  const [view, setView] = useState<'survey' | 'admin'>(() =>
    window.location.hash === '#/admin' ? 'admin' : 'survey',
  )
  const headingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    headingRef.current?.focus()
  }, [view])

  useEffect(() => {
    function syncViewFromLocation() {
      if (window.location.hash === '#/admin') {
        setView('admin')
      } else if (
        window.location.hash === '' ||
        window.location.hash === '#/survey'
      ) {
        setView('survey')
      }
    }

    window.addEventListener('hashchange', syncViewFromLocation)
    return () => window.removeEventListener('hashchange', syncViewFromLocation)
  }, [])

  useEffect(() => {
    document.title =
      view === 'survey'
        ? 'שאלון מדרכות ומעברי חצייה'
        : 'ניהול שאלון – מדרכות ומעברי חצייה'
  }, [view])

  return (
    <>
      <a className="skip-link" href="#main-content">
        דילוג לתוכן הראשי
      </a>
      {view === 'admin' && (
        <header className="site-header">
          <nav aria-label="ניווט ראשי">
            <a
              className="text-button"
              href={window.location.pathname + window.location.search}
            >
              חזרה לשאלון
            </a>
          </nav>
        </header>
      )}
      <main id="main-content" className="page-shell">
        {view === 'survey' ? (
          <Survey headingRef={headingRef} />
        ) : (
          <Admin headingRef={headingRef} />
        )}
      </main>
      <footer className="site-footer">
        <p>השאלון אינו מבקש שם או פרטים מזהים.</p>
      </footer>
    </>
  )
}

function Survey({
  headingRef,
}: {
  headingRef: React.RefObject<HTMLHeadingElement | null>
}) {
  const [safetyChoice, setSafetyChoice] = useState<SafetyChoice | ''>('')
  const [otherText, setOtherText] = useState('')
  const [sidewalkChoice, setSidewalkChoice] = useState<SidewalkChoice | ''>('')
  const [sidewalkOtherText, setSidewalkOtherText] = useState('')
  const [crossingChoice, setCrossingChoice] = useState<CrossingChoice | ''>('')
  const [crossingReason, setCrossingReason] = useState('')
  const [injuryChoices, setInjuryChoices] = useState<string[]>([])
  const [injuryCount, setInjuryCount] = useState('')
  const [crossingLocationChoices, setCrossingLocationChoices] = useState<string[]>([])
  const [crossingLocationOtherText, setCrossingLocationOtherText] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [activeSafetyOption, setActiveSafetyOption] = useState(0)
  const [activeSidewalkOption, setActiveSidewalkOption] = useState(0)
  const [activeCrossingOption, setActiveCrossingOption] = useState(0)
  const [activeInjuryOption, setActiveInjuryOption] = useState(0)
  const [activeCrossingLocationOption, setActiveCrossingLocationOption] =
    useState(0)
  const [focusCrossingLocationOther, setFocusCrossingLocationOther] =
    useState(false)
  const safetyOptionRefs = useRef<Array<HTMLInputElement | null>>([])
  const sidewalkOptionRefs = useRef<Array<HTMLInputElement | null>>([])
  const crossingOptionRefs = useRef<Array<HTMLInputElement | null>>([])
  const injuryOptionRefs = useRef<Array<HTMLInputElement | null>>([])
  const crossingLocationOptionRefs = useRef<Array<HTMLInputElement | null>>([])
  const otherTextRef = useRef<HTMLInputElement>(null)
  const sidewalkOtherTextRef = useRef<HTMLInputElement>(null)
  const crossingLocationOtherTextRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (safetyChoice === 'other') {
      otherTextRef.current?.focus()
    }
  }, [safetyChoice])

  useEffect(() => {
    if (sidewalkChoice === 'other') {
      sidewalkOtherTextRef.current?.focus()
    }
  }, [sidewalkChoice])

  useEffect(() => {
    if (
      focusCrossingLocationOther &&
      crossingLocationChoices.includes('אחר')
    ) {
      crossingLocationOtherTextRef.current?.focus()
      setFocusCrossingLocationOther(false)
    }
  }, [crossingLocationChoices, focusCrossingLocationOther])

  function toggleInjury(value: string) {
    setInjuryChoices((current) =>
      current.includes(value)
        ? current.filter((choice) => choice !== value)
        : [...current, value],
    )
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setNotice('')
    const nextErrors: Record<string, string> = {}

    if (!safetyChoice) {
      nextErrors.feeling_safe = 'יש לבחור תשובה לשאלה זו.'
    } else if (safetyChoice === 'other' && !otherText.trim()) {
      nextErrors.other_text = 'יש לפרט את התשובה שבחרת באפשרות ״אחר״.'
    }
    if (!sidewalkChoice) {
      nextErrors.sidewalk_independently = 'יש לבחור תשובה לשאלה זו.'
    } else if (sidewalkChoice === 'other' && !sidewalkOtherText.trim()) {
      nextErrors.sidewalk_other = 'יש לפרט את התשובה שבחרת באפשרות ״אחר״.'
    }
    if (!crossingChoice) {
      nextErrors.crossing_independently = 'יש לבחור תשובה לשאלה זו.'
    }
    if (injuryChoices.length === 0) {
      nextErrors.injured_crossing = 'יש לבחור לפחות תשובה אחת.'
    }
    if (crossingLocationChoices.length === 0) {
      nextErrors.crossing_location = 'יש לבחור לפחות תשובה אחת.'
    } else if (
      crossingLocationChoices.includes('אחר') &&
      !crossingLocationOtherText.trim()
    ) {
      nextErrors.crossing_location_other =
        'יש לפרט את התשובה שבחרת באפשרות ״אחר״.'
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      if (nextErrors.feeling_safe) {
        safetyOptionRefs.current[activeSafetyOption]?.focus()
      } else if (nextErrors.other_text) {
        otherTextRef.current?.focus()
      } else if (nextErrors.sidewalk_independently) {
        sidewalkOptionRefs.current[activeSidewalkOption]?.focus()
      } else if (nextErrors.sidewalk_other) {
        sidewalkOtherTextRef.current?.focus()
      } else if (nextErrors.crossing_independently) {
        crossingOptionRefs.current[activeCrossingOption]?.focus()
      } else if (nextErrors.injured_crossing) {
        injuryOptionRefs.current[activeInjuryOption]?.focus()
      } else if (nextErrors.crossing_location) {
        crossingLocationOptionRefs.current[
          activeCrossingLocationOption
        ]?.focus()
      } else if (nextErrors.crossing_location_other) {
        crossingLocationOtherTextRef.current?.focus()
      }
      return
    }

    if (!supabase) {
      setNotice('לא ניתן לשלוח כרגע. התשובות לא נשמרו.')
      return
    }

    const answers: Answers = {
      feeling_safe:
        safetyChoice === 'other'
          ? { choice: 'other', text: otherText.trim() }
          : { choice: safetyChoice as Exclude<SafetyChoice, 'other'> },
      sidewalk_independently:
        sidewalkChoice === 'other'
          ? { choice: 'other', text: sidewalkOtherText.trim() }
          : { choice: sidewalkChoice as Exclude<SidewalkChoice, 'other'> },
      crossing_independently: crossingChoice as CrossingChoice,
      ...(crossingChoice === 'לעיתים כן ולעיתים לא' && crossingReason.trim()
        ? { crossing_reason: crossingReason.trim() }
        : {}),
      injured_crossing: injuryChoices,
      ...(injuryCount.trim() ? { injury_count: injuryCount.trim() } : {}),
      crossing_location: crossingLocationChoices,
      ...(crossingLocationChoices.includes('אחר') &&
      crossingLocationOtherText.trim()
        ? { crossing_location_other: crossingLocationOtherText.trim() }
        : {}),
    }

    setSubmitting(true)
    const { error } = await supabase.from('survey_responses').insert({ answers })
    setSubmitting(false)

    if (error) {
      setNotice('לא הצלחנו לשלוח את התשובות. בדקי את החיבור ונסי שוב.')
      return
    }

    setSafetyChoice('')
    setOtherText('')
    setSidewalkChoice('')
    setSidewalkOtherText('')
    setCrossingChoice('')
    setCrossingReason('')
    setInjuryChoices([])
    setInjuryCount('')
    setCrossingLocationChoices([])
    setCrossingLocationOtherText('')
    setErrors({})
    setNotice('התשובות נשלחו בהצלחה. תודה שהשתתפת!')
  }

  return (
    <section className="content-card" aria-labelledby="survey-title">
      <h1 id="survey-title" ref={headingRef} tabIndex={0}>
        שאלון מדרכות ומעברי חצייה
      </h1>
      <p className="intro" tabIndex={0}>
        שלום רב.
        <br />
        בסקר המצורף אנו מבקשים לאסוף מידע לגבי בטיחות והתמצאות בחציית כבישים
        ומעברי חצייה. המידע יוכל לסייע לנו לגבש עמדה מקצועית לגבי הצרכים של אנשים
        עיוורים וכבדי ראיה.
        <br />
        מעבר בין שאלות מתבצע באמצעות לחיצה על מקש טאב, מעבר בין שאלה לתשובות
        מתבצע באמצעות לחיצה על מקש טאב, מעבר בין התשובות השונות של שאלה מתבצע
        באמצעות החיצים למעלה ולמטה, בחירה בתשובה מתבצעת על ידי לחיצה על מקש רווח.
        <br />
        השאלון מנוסח בלשון זכר מטעמי נוחות אך מיועד לכל המינים.
      </p>
      {notice && (
        <p className="notice" role="status" aria-live="polite">
          {notice}
        </p>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <fieldset
          className="question"
          aria-describedby={errors.feeling_safe ? 'safe-error' : undefined}
        >
          <legend tabIndex={0}>
            1. האם אתה מרגיש בטוח לחצות כביש לבד? <span>(חובה)</span>
          </legend>
          <div className="option-list">
            {safetyOptions.map((option, index) => (
              <label className="option" key={option.value}>
                <input
                  ref={(element) => {
                    safetyOptionRefs.current[index] = element
                  }}
                  type="radio"
                  name="feeling_safe"
                  value={option.value}
                  checked={safetyChoice === option.value}
                  tabIndex={activeSafetyOption === index ? 0 : -1}
                  required
                  aria-invalid={Boolean(errors.feeling_safe)}
                  aria-describedby={
                    errors.feeling_safe ? 'safe-error' : undefined
                  }
                  onFocus={() => setActiveSafetyOption(index)}
                  onKeyDown={(event) =>
                    moveRovingFocus(
                      event,
                      safetyOptionRefs.current,
                      index,
                      setActiveSafetyOption,
                    )
                  }
                  onChange={() => {
                    setSafetyChoice(option.value)
                    setErrors((current) => ({ ...current, feeling_safe: '' }))
                  }}
                />
                <span>{option.label}</span>
              </label>
            ))}
          </div>
          {safetyChoice === 'other' && (
            <div className="other-field">
              <label htmlFor="other-text">נא לפרט את התשובה</label>
              <input
                ref={otherTextRef}
                id="other-text"
                type="text"
                value={otherText}
                required
                aria-invalid={Boolean(errors.other_text)}
                aria-describedby={errors.other_text ? 'other-error' : undefined}
                onChange={(event) => {
                  setOtherText(event.target.value)
                  setErrors((current) => ({ ...current, other_text: '' }))
                }}
              />
              {errors.other_text && (
                <p className="field-error" id="other-error">
                  {errors.other_text}
                </p>
              )}
            </div>
          )}
          {errors.feeling_safe && (
            <p className="field-error" id="safe-error">
              {errors.feeling_safe}
            </p>
          )}
        </fieldset>

        <fieldset
          className="question"
          aria-required="true"
          aria-describedby={
            errors.sidewalk_independently
              ? 'sidewalk-error'
              : errors.sidewalk_other
                ? 'sidewalk-other-error'
                : undefined
          }
        >
          <legend tabIndex={0}>
            2. האם אתה הולך על מדרכה לצד כביש באופן עצמאי? <span>(חובה)</span>
          </legend>
          <div className="option-list">
            {sidewalkOptions.map((option, index) => (
              <label className="option" key={option.value}>
                <input
                  ref={(element) => {
                    sidewalkOptionRefs.current[index] = element
                  }}
                  type="radio"
                  name="sidewalk_independently"
                  value={option.value}
                  checked={sidewalkChoice === option.value}
                  tabIndex={activeSidewalkOption === index ? 0 : -1}
                  required
                  aria-invalid={Boolean(
                    errors.sidewalk_independently || errors.sidewalk_other,
                  )}
                  aria-describedby={
                    errors.sidewalk_independently
                      ? 'sidewalk-error'
                      : errors.sidewalk_other
                        ? 'sidewalk-other-error'
                        : undefined
                  }
                  onFocus={() => setActiveSidewalkOption(index)}
                  onKeyDown={(event) =>
                    moveRovingFocus(
                      event,
                      sidewalkOptionRefs.current,
                      index,
                      setActiveSidewalkOption,
                    )
                  }
                  onChange={() => {
                    setSidewalkChoice(option.value)
                    if (option.value !== 'other') {
                      setSidewalkOtherText('')
                    }
                    setErrors((current) => ({
                      ...current,
                      sidewalk_independently: '',
                      sidewalk_other: '',
                    }))
                  }}
                />
                <span>{option.label}</span>
              </label>
            ))}
          </div>
          {sidewalkChoice === 'other' && (
            <div className="other-field">
              <label htmlFor="sidewalk-other-text">נא לפרט את התשובה</label>
              <input
                ref={sidewalkOtherTextRef}
                id="sidewalk-other-text"
                type="text"
                value={sidewalkOtherText}
                required
                aria-invalid={Boolean(errors.sidewalk_other)}
                aria-describedby={
                  errors.sidewalk_other ? 'sidewalk-other-error' : undefined
                }
                onChange={(event) => {
                  setSidewalkOtherText(event.target.value)
                  setErrors((current) => ({ ...current, sidewalk_other: '' }))
                }}
              />
              {errors.sidewalk_other && (
                <p className="field-error" id="sidewalk-other-error">
                  {errors.sidewalk_other}
                </p>
              )}
            </div>
          )}
          {errors.sidewalk_independently && (
            <p className="field-error" id="sidewalk-error">
              {errors.sidewalk_independently}
            </p>
          )}
        </fieldset>

        <fieldset
          className="question"
          aria-required="true"
          aria-describedby={
            errors.crossing_independently ? 'crossing-error' : undefined
          }
        >
          <legend tabIndex={0}>
            3. האם אתה חוצה כביש באופן עצמאי במעבר חצייה? <span>(חובה)</span>
          </legend>
          <div className="option-list">
            {crossingOptions.map((option, index) => (
              <label className="option" key={option}>
                <input
                  ref={(element) => {
                    crossingOptionRefs.current[index] = element
                  }}
                  type="radio"
                  name="crossing_independently"
                  value={option}
                  checked={crossingChoice === option}
                  tabIndex={activeCrossingOption === index ? 0 : -1}
                  required
                  aria-invalid={Boolean(errors.crossing_independently)}
                  aria-describedby={
                    errors.crossing_independently
                      ? 'crossing-error'
                      : undefined
                  }
                  onFocus={() => setActiveCrossingOption(index)}
                  onKeyDown={(event) =>
                    moveRovingFocus(
                      event,
                      crossingOptionRefs.current,
                      index,
                      setActiveCrossingOption,
                    )
                  }
                  onChange={() => {
                    setCrossingChoice(option)
                    if (option !== 'לעיתים כן ולעיתים לא') {
                      setCrossingReason('')
                    }
                    setErrors((current) => ({
                      ...current,
                      crossing_independently: '',
                    }))
                  }}
                />
                <span>{option}</span>
              </label>
            ))}
          </div>
          {errors.crossing_independently && (
            <p className="field-error" id="crossing-error">
              {errors.crossing_independently}
            </p>
          )}
        </fieldset>

        <fieldset className="question">
          <legend tabIndex={0}>
            4. אם ענית ״לעיתים כן ולעיתים לא״ בשאלה הקודמת, נשמח שתפרט מדוע
            <span> (רשות)</span>
          </legend>
          <div className="other-field">
            <label htmlFor="crossing-reason">פירוט</label>
            <textarea
              id="crossing-reason"
              rows={4}
              value={crossingReason}
              onChange={(event) => setCrossingReason(event.target.value)}
            />
          </div>
        </fieldset>

        <fieldset
          className="question"
          aria-required="true"
          aria-describedby={
            errors.injured_crossing ? 'injury-error' : undefined
          }
        >
          <legend tabIndex={0} aria-describedby="injury-hint">
            5. האם נפגעת בחציית כביש? <span>(חובה)</span>
          </legend>
          <p className="question-hint" id="injury-hint">
            אפשר לבחור כמה תשובות.
          </p>
          <div className="option-list">
            {injuryOptions.map((option, index) => (
              <label className="option" key={option}>
                <input
                  ref={(element) => {
                    injuryOptionRefs.current[index] = element
                  }}
                  type="checkbox"
                  name="injured_crossing"
                  value={option}
                  checked={injuryChoices.includes(option)}
                  tabIndex={activeInjuryOption === index ? 0 : -1}
                  aria-invalid={Boolean(errors.injured_crossing)}
                  aria-describedby={
                    errors.injured_crossing
                      ? 'injury-hint injury-error'
                      : 'injury-hint'
                  }
                  onFocus={() => setActiveInjuryOption(index)}
                  onKeyDown={(event) =>
                    moveRovingFocus(
                      event,
                      injuryOptionRefs.current,
                      index,
                      setActiveInjuryOption,
                    )
                  }
                  onChange={() => {
                    toggleInjury(option)
                    setErrors((current) => ({
                      ...current,
                      injured_crossing: '',
                    }))
                  }}
                />
                <span>{option}</span>
              </label>
            ))}
          </div>
          {errors.injured_crossing && (
            <p className="field-error" id="injury-error">
              {errors.injured_crossing}
            </p>
          )}
        </fieldset>

        <fieldset className="question">
          <legend tabIndex={0}>
            6. אם נפגעת או היית קרוב לפגיעה, ציין כמה פעמים <span>(רשות)</span>
          </legend>
          <div className="other-field">
            <label htmlFor="injury-count">כמה פעמים?</label>
            <input
              id="injury-count"
              type="text"
              value={injuryCount}
              onChange={(event) => setInjuryCount(event.target.value)}
            />
          </div>
        </fieldset>

        <fieldset
          className="question"
          aria-required="true"
          aria-describedby={
            errors.crossing_location
              ? 'crossing-location-error'
              : errors.crossing_location_other
                ? 'crossing-location-other-error'
                : undefined
          }
        >
          <legend tabIndex={0}>
            7. כיצד אתה מאתר את מעבר החצייה? <span>(חובה)</span>
          </legend>
          <p className="question-hint" id="crossing-location-hint">
            אפשר לבחור יותר מתשובה אחת.
          </p>
          <div className="option-list">
            {crossingLocationOptions.map((option, index) => (
              <label className="option" key={option}>
                <input
                  ref={(element) => {
                    crossingLocationOptionRefs.current[index] = element
                  }}
                  type="checkbox"
                  name="crossing_location"
                  value={option}
                  checked={crossingLocationChoices.includes(option)}
                  tabIndex={activeCrossingLocationOption === index ? 0 : -1}
                  aria-invalid={Boolean(
                    errors.crossing_location ||
                      errors.crossing_location_other,
                  )}
                  aria-describedby={
                    errors.crossing_location
                      ? 'crossing-location-hint crossing-location-error'
                      : errors.crossing_location_other
                        ? 'crossing-location-hint crossing-location-other-error'
                        : 'crossing-location-hint'
                  }
                  onFocus={() => setActiveCrossingLocationOption(index)}
                  onKeyDown={(event) =>
                    moveRovingFocus(
                      event,
                      crossingLocationOptionRefs.current,
                      index,
                      setActiveCrossingLocationOption,
                    )
                  }
                  onChange={(event) => {
                    const checked = event.currentTarget.checked
                    setCrossingLocationChoices((current) =>
                      checked
                        ? [...current, option]
                        : current.filter((choice) => choice !== option),
                    )
                    if (option === 'אחר') {
                      setFocusCrossingLocationOther(checked)
                      if (!checked) {
                        setCrossingLocationOtherText('')
                      }
                    }
                    setErrors((current) => ({
                      ...current,
                      crossing_location: '',
                      crossing_location_other: '',
                    }))
                  }}
                />
                <span>{option}</span>
              </label>
            ))}
          </div>
          {crossingLocationChoices.includes('אחר') && (
            <div className="other-field">
              <label htmlFor="crossing-location-other">
                נא לפרט את התשובה
              </label>
              <input
                ref={crossingLocationOtherTextRef}
                id="crossing-location-other"
                type="text"
                value={crossingLocationOtherText}
                required
                aria-invalid={Boolean(errors.crossing_location_other)}
                aria-describedby={
                  errors.crossing_location_other
                    ? 'crossing-location-other-error'
                    : undefined
                }
                onChange={(event) => {
                  setCrossingLocationOtherText(event.target.value)
                  setErrors((current) => ({
                    ...current,
                    crossing_location_other: '',
                  }))
                }}
              />
              {errors.crossing_location_other && (
                <p className="field-error" id="crossing-location-other-error">
                  {errors.crossing_location_other}
                </p>
              )}
            </div>
          )}
          {errors.crossing_location && (
            <p className="field-error" id="crossing-location-error">
              {errors.crossing_location}
            </p>
          )}
        </fieldset>

        <button className="primary-button" type="submit" disabled={submitting}>
          {submitting ? 'שולח תשובות…' : 'שליחת השאלון'}
        </button>
      </form>
    </section>
  )
}

function Admin({
  headingRef,
}: {
  headingRef: React.RefObject<HTMLHeadingElement | null>
}) {
  const [session, setSession] = useState<Session | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loginError, setLoginError] = useState('')
  const [rows, setRows] = useState<ResponseRow[]>([])
  const [loading, setLoading] = useState(false)
  const [dataError, setDataError] = useState('')
  const [filterQuestion, setFilterQuestion] = useState<QuestionFilter>('all')
  const [filterAnswer, setFilterAnswer] = useState('')
  const [page, setPage] = useState(0)
  const [total, setTotal] = useState(0)

  useEffect(() => {
    if (!supabase) return

    supabase.auth.getSession().then(({ data, error }) => {
      if (error) {
        setLoginError('לא הצלחנו לבדוק את מצב ההתחברות.')
        return
      }
      setSession(data.session)
    })

    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!supabase || !session) return
    let active = true
    const userId = session.user.id

    async function loadResponses() {
      setLoading(true)
      setDataError('')
      const { data: adminEntry, error: adminCheckError } = await supabase!
        .from('survey_admins')
        .select('user_id')
        .eq('user_id', userId)
        .maybeSingle()

      if (!active) return
      if (adminCheckError) {
        setLoading(false)
        setDataError('לא הצלחנו לבדוק את הרשאת המנהלת.')
        setRows([])
        setTotal(0)
        return
      }
      if (!adminEntry) {
        setLoading(false)
        setDataError('לחשבון זה אין הרשאת מנהלת.')
        setRows([])
        setTotal(0)
        return
      }

      let query = supabase!
        .from('survey_responses')
        .select('id, submitted_at, answers', { count: 'exact' })
        .order('submitted_at', { ascending: false })

      const textAnswerPath = textAnswerFilterPaths[filterQuestion]
      if (textAnswerPath) {
        query = filterAnswer
          ? query.ilike(textAnswerPath, `%${filterAnswer}%`)
          : query.not(textAnswerPath, 'is', null)
      } else if (filterQuestion === 'feeling_safe' && filterAnswer) {
        query = query.contains('answers', {
          feeling_safe: { choice: filterAnswer },
        })
      } else if (filterQuestion === 'sidewalk_independently') {
        query = filterAnswer
          ? query.contains('answers', {
              sidewalk_independently: { choice: filterAnswer },
            })
          : query.not('answers->>sidewalk_independently', 'is', null)
      } else if (filterQuestion === 'crossing_independently') {
        query = filterAnswer
          ? query.contains('answers', {
              crossing_independently: filterAnswer,
            })
          : query.not('answers->>crossing_independently', 'is', null)
      } else if (filterQuestion === 'injured_crossing') {
        query = filterAnswer
          ? query.contains('answers', {
              injured_crossing: [filterAnswer],
            })
          : query.not('answers->>injured_crossing', 'is', null)
      } else if (filterQuestion === 'crossing_location') {
        query = filterAnswer
          ? query.contains('answers', {
              crossing_location: [filterAnswer],
            })
          : query.not('answers->>crossing_location', 'is', null)
      }

      const { data, error, count } = await query.range(
        page * PAGE_SIZE,
        page * PAGE_SIZE + PAGE_SIZE - 1,
      )

      if (!active) return
      setLoading(false)
      if (error) {
        setDataError('לא הצלחנו לטעון את התשובות. בדקי שיש לך הרשאת מנהלת.')
        setRows([])
        return
      }
      setRows((data ?? []) as ResponseRow[])
      setTotal(count ?? 0)
    }

    void loadResponses()
    return () => {
      active = false
    }
  }, [session, page, filterQuestion, filterAnswer])

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoginError('')
    if (!supabase) return

    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      setLoginError('ההתחברות נכשלה. בדקי את כתובת הדוא״ל והסיסמה.')
    }
  }

  async function handleLogout() {
    if (!supabase) return
    const { error } = await supabase.auth.signOut()
    if (error) {
      setLoginError('לא הצלחנו להתנתק. נסי שוב.')
    }
  }

  function changeQuestionFilter(value: QuestionFilter) {
    setFilterQuestion(value)
    setFilterAnswer('')
    setPage(0)
  }

  function formatSafetyAnswer(answer: Answers['feeling_safe'] | undefined) {
    if (!answer) return '—'
    if (answer.choice === 'yes') return 'כן'
    if (answer.choice === 'no') return 'לא'
    return `אחר: ${answer.text ?? ''}`
  }

  function formatSidewalkAnswer(
    answer: Answers['sidewalk_independently'] | undefined,
  ) {
    if (!answer) return '—'
    if (answer.choice === 'yes') return 'כן'
    if (answer.choice === 'no') return 'לא'
    return `אחר: ${answer.text ?? ''}`
  }

  function formatCrossingLocationAnswer(answers: Answers | undefined) {
    const choices = answers?.crossing_location
    if (!choices?.length) return '—'
    const otherText = answers?.crossing_location_other
    return choices
      .map((choice) =>
        choice === 'אחר' && otherText
          ? `אחר: ${otherText}`
          : choice,
      )
      .join('; ')
  }

  const isTextAnswerFilter = Boolean(textAnswerFilterPaths[filterQuestion])

  return (
    <section className="content-card admin-card" aria-labelledby="admin-title">
      <h1 id="admin-title" ref={headingRef} tabIndex={-1}>
        אזור מנהלת
      </h1>

      {!isSupabaseConfigured ? (
        <p className="notice notice-info">
          אזור המנהלת יהיה זמין לאחר הגדרת החיבור ל-Supabase.
        </p>
      ) : !session ? (
        <form className="login-form" onSubmit={handleLogin}>
          <p>התחברי כדי לצפות בתשובות השאלון.</p>
          <div className="form-field">
            <label htmlFor="admin-email">כתובת דוא״ל</label>
            <input
              id="admin-email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>
          <div className="form-field">
            <label htmlFor="admin-password">סיסמה</label>
            <input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>
          {loginError && (
            <p className="field-error" role="alert">
              {loginError}
            </p>
          )}
          <button className="primary-button" type="submit">
            כניסה
          </button>
        </form>
      ) : (
        <>
          <div className="admin-toolbar">
            <p>מחוברות כמנהלת. מספר תשובות: {total}</p>
            <button className="secondary-button" type="button" onClick={handleLogout}>
              התנתקות
            </button>
          </div>
          <div className="filters" aria-label="סינון תשובות">
            <div className="form-field">
              <label htmlFor="filter-question">סינון לפי שאלה</label>
              <select
                id="filter-question"
                value={filterQuestion}
                onChange={(event) =>
                  changeQuestionFilter(event.target.value as QuestionFilter)
                }
              >
                <option value="all">כל התשובות</option>
                <option value="feeling_safe">
                  שאלה 1: האם אתה מרגיש בטוח לחצות כביש לבד?
                </option>
                <option value="sidewalk_independently">
                  שאלה 2: האם אתה הולך על מדרכה לצד כביש באופן עצמאי?
                </option>
                <option value="sidewalk_other">
                  שאלה 2: פירוט תשובת ״אחר״
                </option>
                <option value="crossing_independently">
                  שאלה 3: האם אתה חוצה כביש באופן עצמאי במעבר חצייה?
                </option>
                <option value="crossing_reason">
                  שאלה 4: פירוט הסיבה לחצייה לא קבועה
                </option>
                <option value="injured_crossing">
                  שאלה 5: האם נפגעת בחציית כביש?
                </option>
                <option value="injury_count">
                  שאלה 6: מספר הפגיעות או מקרי כמעט פגיעה
                </option>
                <option value="crossing_location">
                  שאלה 7: כיצד אתה מאתר את מעבר החצייה?
                </option>
                <option value="crossing_location_other">
                  שאלה 7: פירוט תשובת ״אחר״
                </option>
              </select>
            </div>
            {isTextAnswerFilter ? (
              <div className="form-field">
                <label htmlFor="filter-answer">טקסט לחיפוש</label>
                <input
                  id="filter-answer"
                  type="search"
                  value={filterAnswer}
                  onChange={(event) => {
                    setFilterAnswer(event.target.value)
                    setPage(0)
                  }}
                />
              </div>
            ) : filterQuestion !== 'all' ? (
              <div className="form-field">
                <label htmlFor="filter-answer">תשובה לסינון</label>
                <select
                  id="filter-answer"
                  value={filterAnswer}
                  onChange={(event) => {
                    setFilterAnswer(event.target.value)
                    setPage(0)
                  }}
                >
                  <option value="">כל התשובות לשאלה</option>
                  {filterQuestion === 'feeling_safe' ? (
                    <>
                      <option value="yes">כן</option>
                      <option value="no">לא</option>
                      <option value="other">אחר</option>
                    </>
                  ) : filterQuestion === 'sidewalk_independently' ? (
                    <>
                      <option value="yes">כן</option>
                      <option value="no">לא</option>
                      <option value="other">אחר</option>
                    </>
                  ) : filterQuestion === 'crossing_independently' ? (
                    crossingOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))
                  ) : filterQuestion === 'crossing_location' ? (
                    crossingLocationOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))
                  ) : (
                    injuryOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))
                  )}
                </select>
              </div>
            ) : null}
          </div>
          {dataError && (
            <p className="field-error" role="alert">
              {dataError}
            </p>
          )}
          {loading ? (
            <p role="status" aria-live="polite">
              טוען תשובות…
            </p>
          ) : rows.length === 0 ? (
            <p role="status">לא נמצאו תשובות להצגה.</p>
          ) : (
            <div className="table-scroll" tabIndex={0} aria-label="טבלת תשובות">
              <table>
                <caption>
                  תשובות לשאלון, מהחדשה ביותר לישנה ביותר
                </caption>
                <thead>
                  <tr>
                    <th scope="col">מספר תשובה</th>
                    <th scope="col">מועד שליחה</th>
                    <th scope="col">1. האם מרגיש בטוח לחצות לבד?</th>
                    <th scope="col">2. הולך עצמאית על מדרכה לצד כביש?</th>
                    <th scope="col">3. חוצה עצמאית במעבר חצייה?</th>
                    <th scope="col">4. פירוט הסיבה לחצייה לא קבועה</th>
                    <th scope="col">5. האם נפגע בחציית כביש?</th>
                    <th scope="col">6. מספר הפגיעות או מקרי כמעט פגיעה</th>
                    <th scope="col">7. כיצד מאתר את מעבר החצייה?</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={row.id}>
                      <th scope="row">
                        {page * PAGE_SIZE + index + 1}
                      </th>
                      <td>
                        <time dateTime={row.submitted_at}>
                          {new Intl.DateTimeFormat('he-IL', {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          }).format(new Date(row.submitted_at))}
                        </time>
                      </td>
                      <td>{formatSafetyAnswer(row.answers?.feeling_safe)}</td>
                      <td>
                        {formatSidewalkAnswer(
                          row.answers?.sidewalk_independently,
                        )}
                      </td>
                      <td>{row.answers?.crossing_independently ?? '—'}</td>
                      <td>{row.answers?.crossing_reason || '—'}</td>
                      <td>
                        {row.answers?.injured_crossing?.join('; ') || '—'}
                      </td>
                      <td>{row.answers?.injury_count || '—'}</td>
                      <td>{formatCrossingLocationAnswer(row.answers)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="pagination" aria-label="דפדוף בתשובות">
            <button
              className="secondary-button"
              type="button"
              disabled={page === 0 || loading}
              onClick={() => setPage((current) => Math.max(0, current - 1))}
            >
              הקודם
            </button>
            <span>
              עמוד {page + 1} מתוך {Math.max(1, Math.ceil(total / PAGE_SIZE))}
            </span>
            <button
              className="secondary-button"
              type="button"
              disabled={(page + 1) * PAGE_SIZE >= total || loading}
              onClick={() => setPage((current) => current + 1)}
            >
              הבא
            </button>
          </div>
        </>
      )}
    </section>
  )
}

export default App
