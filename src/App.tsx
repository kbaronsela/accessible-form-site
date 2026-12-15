import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { isSupabaseConfigured, supabase } from './supabase'

const injuryOptions = [
  'לא נפגעתי',
  'אני לא נפגעתי אך שמעתי על עיוור אחר שנפגע',
  'הייתי קרוב לפגיעה',
  'נפגעתי ממכונית',
] as const

type SafetyChoice = 'yes' | 'no' | 'other'
type QuestionFilter = 'all' | 'feeling_safe' | 'injured_crossing'
type Answers = {
  feeling_safe: { choice: SafetyChoice; text?: string }
  injured_crossing: string[]
}
type ResponseRow = {
  id: string
  submitted_at: string
  answers: Answers
}

const PAGE_SIZE = 25

function App() {
  const [view, setView] = useState<'survey' | 'admin'>('survey')
  const headingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    headingRef.current?.focus()
  }, [view])

  return (
    <>
      <a className="skip-link" href="#main-content">
        דילוג לתוכן הראשי
      </a>
      <header className="site-header">
        <p className="site-title">שאלון נגיש</p>
        <nav aria-label="ניווט ראשי">
          <button
            className="text-button"
            type="button"
            onClick={() => setView(view === 'survey' ? 'admin' : 'survey')}
          >
            {view === 'survey' ? 'כניסה למנהלת' : 'חזרה לשאלון'}
          </button>
        </nav>
      </header>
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
  const [injuryChoices, setInjuryChoices] = useState<string[]>([])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const safetyYesRef = useRef<HTMLInputElement>(null)
  const otherTextRef = useRef<HTMLInputElement>(null)
  const injuryFirstRef = useRef<HTMLInputElement>(null)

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
    if (injuryChoices.length === 0) {
      nextErrors.injured_crossing = 'יש לבחור לפחות תשובה אחת.'
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      if (nextErrors.feeling_safe) {
        safetyYesRef.current?.focus()
      } else if (nextErrors.other_text) {
        otherTextRef.current?.focus()
      } else {
        injuryFirstRef.current?.focus()
      }
      return
    }

    if (!supabase) {
      setNotice('שליחת התשובות עדיין לא הוגדרה. יש לפנות למנהלת האתר.')
      return
    }

    const answers: Answers = {
      feeling_safe:
        safetyChoice === 'other'
          ? { choice: 'other', text: otherText.trim() }
          : { choice: safetyChoice as Exclude<SafetyChoice, 'other'> },
      injured_crossing: injuryChoices,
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
    setInjuryChoices([])
    setErrors({})
    setNotice('התשובות נשלחו בהצלחה. תודה שהשתתפת!')
  }

  return (
    <section className="content-card" aria-labelledby="survey-title">
      <h1 id="survey-title" ref={headingRef} tabIndex={-1}>
        בטיחות בחציית כביש
      </h1>
      <p className="intro">
        נשמח לשמוע על החוויה שלך. השאלון אנונימי, ואפשר לבחור יותר מתשובה אחת
        בשאלה השנייה.
      </p>
      <p className="required-note">שדות המסומנים בכוכבית (*) הם שדות חובה.</p>

      {!isSupabaseConfigured && (
        <p className="notice notice-info" role="status">
          השאלון עדיין לא חובר לשירות שמירת התשובות. אפשר להגדיר את החיבור לפי
          הוראות ההתקנה.
        </p>
      )}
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
          <legend>
            האם אתה מרגיש בטוח לחצות כביש לבד? <span>(חובה)</span>
          </legend>
          <div className="option-list">
            <label className="option">
              <input
                ref={safetyYesRef}
                type="radio"
                name="feeling_safe"
                value="yes"
                checked={safetyChoice === 'yes'}
                required
                aria-invalid={Boolean(errors.feeling_safe)}
                aria-describedby={
                  errors.feeling_safe ? 'safe-error' : undefined
                }
                onChange={() => {
                  setSafetyChoice('yes')
                  setErrors((current) => ({ ...current, feeling_safe: '' }))
                }}
              />
              <span>כן</span>
            </label>
            <label className="option">
              <input
                type="radio"
                name="feeling_safe"
                value="no"
                checked={safetyChoice === 'no'}
                required
                aria-invalid={Boolean(errors.feeling_safe)}
                aria-describedby={
                  errors.feeling_safe ? 'safe-error' : undefined
                }
                onChange={() => {
                  setSafetyChoice('no')
                  setErrors((current) => ({ ...current, feeling_safe: '' }))
                }}
              />
              <span>לא</span>
            </label>
            <label className="option">
              <input
                type="radio"
                name="feeling_safe"
                value="other"
                checked={safetyChoice === 'other'}
                required
                aria-invalid={Boolean(errors.feeling_safe)}
                aria-describedby={
                  errors.feeling_safe ? 'safe-error' : undefined
                }
                onChange={() => {
                  setSafetyChoice('other')
                  setErrors((current) => ({ ...current, feeling_safe: '' }))
                }}
              />
              <span>אחר</span>
            </label>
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
            errors.injured_crossing ? 'injury-error' : undefined
          }
        >
          <legend>האם נפגעת בחציית כביש? <span>(חובה)</span></legend>
          <p className="question-hint">אפשר לבחור תשובה אחת או יותר.</p>
          <div className="option-list">
            {injuryOptions.map((option, index) => (
              <label className="option" key={option}>
                <input
                  ref={index === 0 ? injuryFirstRef : undefined}
                  type="checkbox"
                  name="injured_crossing"
                  value={option}
                  checked={injuryChoices.includes(option)}
                  aria-invalid={Boolean(errors.injured_crossing)}
                  aria-describedby={
                    errors.injured_crossing ? 'injury-error' : undefined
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

      if (filterQuestion === 'feeling_safe' && filterAnswer) {
        query = query.contains('answers', {
          feeling_safe: { choice: filterAnswer },
        })
      } else if (filterQuestion === 'injured_crossing' && filterAnswer) {
        query = query.contains('answers', {
          injured_crossing: [filterAnswer],
        })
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
                  האם אתה מרגיש בטוח לחצות כביש לבד?
                </option>
                <option value="injured_crossing">האם נפגעת בחציית כביש?</option>
              </select>
            </div>
            {filterQuestion !== 'all' && (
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
                  ) : (
                    injuryOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))
                  )}
                </select>
              </div>
            )}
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
                    <th scope="col">האם מרגיש בטוח לחצות לבד?</th>
                    <th scope="col">האם נפגע בחציית כביש?</th>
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
                        {row.answers?.injured_crossing?.join('; ') || '—'}
                      </td>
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
