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
const fearStageOptions = [
  'הירידה מהמדרכה לכביש',
  'ההליכה על הכביש עצמו',
  'לעבור על אי תנועה באמצע הכביש',
] as const
const crossingSupportOptions = [
  'איתור מיקומו של מעבר החצייה',
  'לאתר בקלות את הרמזור המתקתק',
  'לזהות בבירור מתי נגמרת המדרכה ומתי מתחיל הכביש',
  'לשמור על הליכה בתוך תחום מעבר החצייה',
  'לזהות בבירור מתי מתחיל ונגמר אי תנועה במרכז הכביש',
  'אחר',
] as const
const genderOptions = ['נקבה', 'זכר'] as const
const contrastOptions: { value: ContrastChoice; label: string }[] = [
  { value: 'yes', label: 'כן' },
  { value: 'no', label: 'לא' },
  { value: 'other', label: 'אחר' },
]
const mobilityAidOptions = [
  'מקל נחייה',
  'כלב נחייה',
  'איני משתמש באמצעי עזר כלשהו',
  'אחר',
] as const

const safetyOptions: { value: SafetyChoice; label: string }[] = [
  { value: 'yes', label: 'כן' },
  { value: 'no', label: 'לא' },
  { value: 'other', label: 'אחר' },
]

type SafetyChoice = 'yes' | 'no' | 'other'
type SidewalkChoice = 'yes' | 'no' | 'other'
type ContrastChoice = 'yes' | 'no' | 'other'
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
  | 'fear_stages'
  | 'fear_details'
  | 'crossing_support'
  | 'crossing_support_other'
  | 'gender'
  | 'birth_year'
  | 'contrast_detection'
  | 'contrast_detection_other'
  | 'mobility_aids'
  | 'mobility_aids_other'
  | 'focus_group_contact'
const textAnswerFilterPaths: Partial<Record<QuestionFilter, string>> = {
  sidewalk_other: 'answers->sidewalk_independently->>text',
  crossing_reason: 'answers->>crossing_reason',
  injury_count: 'answers->>injury_count',
  crossing_location_other: 'answers->>crossing_location_other',
  fear_details: 'answers->>fear_details',
  crossing_support_other: 'answers->>crossing_support_other',
  birth_year: 'answers->>birth_year',
  contrast_detection_other: 'answers->contrast_detection->>text',
  mobility_aids_other: 'answers->>mobility_aids_other',
  focus_group_contact: 'answers->>focus_group_contact',
}
const questionFilterLabels: Record<Exclude<QuestionFilter, 'all'>, string> = {
  feeling_safe: '1. האם אתה מרגיש בטוח לחצות כביש לבד?',
  sidewalk_independently: '2. האם אתה הולך על מדרכה לצד כביש באופן עצמאי?',
  sidewalk_other:
    '2. האם אתה הולך על מדרכה לצד כביש באופן עצמאי? — פירוט תשובת ״אחר״',
  crossing_independently: '3. האם אתה חוצה כביש באופן עצמאי במעבר חצייה?',
  crossing_reason:
    '4. אם ענית ״לעיתים כן ולעיתים לא״ בשאלה הקודמת, נשמח שתפרט מדוע',
  injured_crossing: '5. האם נפגעת בחציית כביש?',
  injury_count: '6. אם נפגעת או היית קרוב לפגיעה, ציין כמה פעמים',
  crossing_location: '7. כיצד אתה מאתר את מעבר החצייה?',
  crossing_location_other:
    '7. כיצד אתה מאתר את מעבר החצייה? — פירוט תשובת ״אחר״',
  fear_stages: '8. מה השלב בחציית כביש שהכי מפחיד אותך?',
  fear_details: '9. אנא פרט מה מפחיד אותך בשלבים שסימנת בשאלה הקודמת',
  crossing_support:
    '10. מה היה מאד יכול לסייע לך כדי שתרגיש בטוח לחצות כביש בעצמך, תוך שימוש במקל נחייה, ברגל, או בשמיעה?',
  crossing_support_other:
    '10. מה היה מאד יכול לסייע לך כדי שתרגיש בטוח לחצות כביש בעצמך, תוך שימוש במקל נחייה, ברגל, או בשמיעה? — פירוט תשובת ״אחר״',
  gender: '11. מין',
  birth_year: '12. שנת לידה',
  contrast_detection:
    '13. האם אתה מצליח לזהות עצמים כשיש להם ניגודיות (קונטרסט)?',
  contrast_detection_other:
    '13. האם אתה מצליח לזהות עצמים כשיש להם ניגודיות (קונטרסט)? — פירוט תשובת ״אחר״',
  mobility_aids: '14. האם אתה משתמש באופן קבוע באמצעי עזר לניידות?',
  mobility_aids_other:
    '14. האם אתה משתמש באופן קבוע באמצעי עזר לניידות? — פירוט תשובת ״אחר״',
  focus_group_contact:
    '15. יתכן ונקיים שיחת מיקוד עם חלק ממשיבי השאלון, לצורך כך נודה לשמך הפרטי ומספר הטלפון',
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
  fear_stages?: string[]
  fear_details?: string
  crossing_support?: string[]
  crossing_support_other?: string
  gender?: (typeof genderOptions)[number]
  birth_year?: string
  contrast_detection?: { choice: ContrastChoice; text?: string }
  mobility_aids?: string[]
  mobility_aids_other?: string
  focus_group_contact?: string
}
type ResponseRow = {
  id: string
  submitted_at: string
  answers: Answers
}
type AdminView = 'summary' | 'question' | 'individual'
type SummaryQuestion = {
  label: string
  answered: number
  counts: { answer: string; count: number }[]
}

const PAGE_SIZE = 25
const SUMMARY_BATCH_SIZE = 500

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
    isAdminLocation() ? 'admin' : 'survey',
  )
  const headingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    headingRef.current?.focus()
  }, [view])

  useEffect(() => {
    function syncViewFromLocation() {
      if (isAdminLocation()) {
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
              href={
                window.location.pathname +
                window.location.search +
                '#/survey'
              }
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
        <p>
          מסירת שם ומספר טלפון בשאלה 15 היא רשות ונועדה ליצירת קשר לצורך שיחת
          מיקוד.
        </p>
      </footer>
    </>
  )
}

function isAdminLocation() {
  if (window.location.hash === '#/admin') return true
  if (window.location.hash === '#/survey') return false
  return new URLSearchParams(window.location.search).get('admin') === '1'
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
  const [fearStageChoices, setFearStageChoices] = useState<string[]>([])
  const [fearDetails, setFearDetails] = useState('')
  const [crossingSupportChoices, setCrossingSupportChoices] = useState<string[]>([])
  const [crossingSupportOtherText, setCrossingSupportOtherText] = useState('')
  const [genderChoice, setGenderChoice] = useState<(typeof genderOptions)[number] | ''>('')
  const [birthYear, setBirthYear] = useState('')
  const [contrastChoice, setContrastChoice] = useState<ContrastChoice | ''>('')
  const [contrastOtherText, setContrastOtherText] = useState('')
  const [mobilityAidChoices, setMobilityAidChoices] = useState<string[]>([])
  const [mobilityAidOtherText, setMobilityAidOtherText] = useState('')
  const [focusGroupContact, setFocusGroupContact] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [currentPage, setCurrentPage] = useState<1 | 2>(1)
  const [activeSafetyOption, setActiveSafetyOption] = useState(0)
  const [activeSidewalkOption, setActiveSidewalkOption] = useState(0)
  const [activeCrossingOption, setActiveCrossingOption] = useState(0)
  const [activeInjuryOption, setActiveInjuryOption] = useState(0)
  const [activeCrossingLocationOption, setActiveCrossingLocationOption] =
    useState(0)
  const [activeFearStageOption, setActiveFearStageOption] = useState(0)
  const [activeCrossingSupportOption, setActiveCrossingSupportOption] =
    useState(0)
  const [activeGenderOption, setActiveGenderOption] = useState(0)
  const [activeContrastOption, setActiveContrastOption] = useState(0)
  const [activeMobilityAidOption, setActiveMobilityAidOption] = useState(0)
  const [focusCrossingLocationOther, setFocusCrossingLocationOther] =
    useState(false)
  const [focusCrossingSupportOther, setFocusCrossingSupportOther] =
    useState(false)
  const [focusContrastOther, setFocusContrastOther] = useState(false)
  const [focusMobilityAidOther, setFocusMobilityAidOther] = useState(false)
  const safetyOptionRefs = useRef<Array<HTMLInputElement | null>>([])
  const sidewalkOptionRefs = useRef<Array<HTMLInputElement | null>>([])
  const crossingOptionRefs = useRef<Array<HTMLInputElement | null>>([])
  const injuryOptionRefs = useRef<Array<HTMLInputElement | null>>([])
  const crossingLocationOptionRefs = useRef<Array<HTMLInputElement | null>>([])
  const fearStageOptionRefs = useRef<Array<HTMLInputElement | null>>([])
  const crossingSupportOptionRefs = useRef<Array<HTMLInputElement | null>>([])
  const genderOptionRefs = useRef<Array<HTMLInputElement | null>>([])
  const contrastOptionRefs = useRef<Array<HTMLInputElement | null>>([])
  const mobilityAidOptionRefs = useRef<Array<HTMLInputElement | null>>([])
  const otherTextRef = useRef<HTMLInputElement>(null)
  const sidewalkOtherTextRef = useRef<HTMLInputElement>(null)
  const crossingLocationOtherTextRef = useRef<HTMLInputElement>(null)
  const crossingSupportOtherTextRef = useRef<HTMLInputElement>(null)
  const contrastOtherTextRef = useRef<HTMLInputElement>(null)
  const mobilityAidOtherTextRef = useRef<HTMLInputElement>(null)
  const pageHeadingRef = useRef<HTMLHeadingElement>(null)
  const previousPageRef = useRef(currentPage)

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

  useEffect(() => {
    if (
      focusCrossingSupportOther &&
      crossingSupportChoices.includes('אחר')
    ) {
      crossingSupportOtherTextRef.current?.focus()
      setFocusCrossingSupportOther(false)
    }
  }, [crossingSupportChoices, focusCrossingSupportOther])

  useEffect(() => {
    if (focusContrastOther && contrastChoice === 'other') {
      contrastOtherTextRef.current?.focus()
      setFocusContrastOther(false)
    }
  }, [contrastChoice, focusContrastOther])

  useEffect(() => {
    if (focusMobilityAidOther && mobilityAidChoices.includes('אחר')) {
      mobilityAidOtherTextRef.current?.focus()
      setFocusMobilityAidOther(false)
    }
  }, [mobilityAidChoices, focusMobilityAidOther])

  useEffect(() => {
    if (previousPageRef.current === currentPage) return
    if (currentPage === 2) {
      pageHeadingRef.current?.focus()
    } else {
      headingRef.current?.focus()
    }
    previousPageRef.current = currentPage
  }, [currentPage, headingRef])

  function toggleInjury(value: string) {
    setInjuryChoices((current) =>
      current.includes(value)
        ? current.filter((choice) => choice !== value)
        : [...current, value],
    )
  }

  function validateFirstPage() {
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
    if (fearStageChoices.length === 0) {
      nextErrors.fear_stages = 'יש לבחור לפחות תשובה אחת.'
    }
    if (crossingSupportChoices.length === 0) {
      nextErrors.crossing_support = 'יש לבחור לפחות תשובה אחת.'
    } else if (
      crossingSupportChoices.includes('אחר') &&
      !crossingSupportOtherText.trim()
    ) {
      nextErrors.crossing_support_other =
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
      } else if (nextErrors.fear_stages) {
        fearStageOptionRefs.current[activeFearStageOption]?.focus()
      } else if (nextErrors.crossing_support) {
        crossingSupportOptionRefs.current[
          activeCrossingSupportOption
        ]?.focus()
      } else if (nextErrors.crossing_support_other) {
        crossingSupportOtherTextRef.current?.focus()
      }
      return false
    }

    setErrors({})
    return true
  }

  function handleNextPage() {
    if (validateFirstPage()) {
      setCurrentPage(2)
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setNotice('')
    const nextErrors: Record<string, string> = {}
    if (!genderChoice) {
      nextErrors.gender = 'יש לבחור תשובה לשאלה זו.'
    }
    if (!/^\d{4}$/.test(birthYear) || Number(birthYear) > new Date().getFullYear()) {
      nextErrors.birth_year = 'יש להזין שנת לידה תקינה בת ארבע ספרות.'
    }
    if (!contrastChoice) {
      nextErrors.contrast_detection = 'יש לבחור תשובה לשאלה זו.'
    } else if (contrastChoice === 'other' && !contrastOtherText.trim()) {
      nextErrors.contrast_detection_other =
        'יש לפרט את התשובה שבחרת באפשרות ״אחר״.'
    }
    if (mobilityAidChoices.length === 0) {
      nextErrors.mobility_aids = 'יש לבחור לפחות תשובה אחת.'
    } else if (
      mobilityAidChoices.includes('אחר') &&
      !mobilityAidOtherText.trim()
    ) {
      nextErrors.mobility_aids_other =
        'יש לפרט את התשובה שבחרת באפשרות ״אחר״.'
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      if (nextErrors.gender) {
        genderOptionRefs.current[activeGenderOption]?.focus()
      } else if (nextErrors.birth_year) {
        document.getElementById('birth-year')?.focus()
      } else if (nextErrors.contrast_detection) {
        contrastOptionRefs.current[activeContrastOption]?.focus()
      } else if (nextErrors.contrast_detection_other) {
        contrastOtherTextRef.current?.focus()
      } else if (nextErrors.mobility_aids) {
        mobilityAidOptionRefs.current[activeMobilityAidOption]?.focus()
      } else {
        mobilityAidOtherTextRef.current?.focus()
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
      fear_stages: fearStageChoices,
      ...(fearDetails.trim() ? { fear_details: fearDetails.trim() } : {}),
      crossing_support: crossingSupportChoices,
      ...(crossingSupportChoices.includes('אחר') &&
      crossingSupportOtherText.trim()
        ? { crossing_support_other: crossingSupportOtherText.trim() }
        : {}),
      gender: genderChoice as (typeof genderOptions)[number],
      birth_year: birthYear,
      contrast_detection:
        contrastChoice === 'other'
          ? { choice: 'other', text: contrastOtherText.trim() }
          : { choice: contrastChoice as Exclude<ContrastChoice, 'other'> },
      mobility_aids: mobilityAidChoices,
      ...(mobilityAidChoices.includes('אחר') && mobilityAidOtherText.trim()
        ? { mobility_aids_other: mobilityAidOtherText.trim() }
        : {}),
      ...(focusGroupContact.trim()
        ? { focus_group_contact: focusGroupContact.trim() }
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
    setFearStageChoices([])
    setFearDetails('')
    setCrossingSupportChoices([])
    setCrossingSupportOtherText('')
    setGenderChoice('')
    setBirthYear('')
    setContrastChoice('')
    setContrastOtherText('')
    setMobilityAidChoices([])
    setMobilityAidOtherText('')
    setFocusGroupContact('')
    setErrors({})
    setCurrentPage(1)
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
        <div hidden={currentPage !== 1}>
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

          <fieldset
            className="question"
            aria-required="true"
            aria-describedby={
              errors.fear_stages ? 'fear-stages-error' : 'fear-stages-hint'
            }
          >
            <legend tabIndex={0} aria-describedby="fear-stages-hint">
              8. מה השלב בחציית כביש שהכי מפחיד אותך? <span>(חובה)</span>
            </legend>
            <p className="question-hint" id="fear-stages-hint">
              אפשר לבחור כמה תשובות.
            </p>
            <div className="option-list">
              {fearStageOptions.map((option, index) => (
                <label className="option" key={option}>
                  <input
                    ref={(element) => {
                      fearStageOptionRefs.current[index] = element
                    }}
                    type="checkbox"
                    name="fear_stages"
                    value={option}
                    checked={fearStageChoices.includes(option)}
                    tabIndex={activeFearStageOption === index ? 0 : -1}
                    aria-invalid={Boolean(errors.fear_stages)}
                    aria-describedby={
                      errors.fear_stages
                        ? 'fear-stages-hint fear-stages-error'
                        : 'fear-stages-hint'
                    }
                    onFocus={() => setActiveFearStageOption(index)}
                    onKeyDown={(event) =>
                      moveRovingFocus(
                        event,
                        fearStageOptionRefs.current,
                        index,
                        setActiveFearStageOption,
                      )
                    }
                    onChange={() => {
                      setFearStageChoices((current) =>
                        current.includes(option)
                          ? current.filter((choice) => choice !== option)
                          : [...current, option],
                      )
                      setErrors((current) => ({ ...current, fear_stages: '' }))
                    }}
                  />
                  <span>{option}</span>
                </label>
              ))}
            </div>
            {errors.fear_stages && (
              <p className="field-error" id="fear-stages-error">
                {errors.fear_stages}
              </p>
            )}
          </fieldset>

          <fieldset className="question">
            <legend tabIndex={0}>
              9. אנא פרט מה מפחיד אותך בשלבים שסימנת בשאלה הקודמת
              <span> (רשות)</span>
            </legend>
            <div className="other-field">
              <label htmlFor="fear-details">פירוט</label>
              <textarea
                id="fear-details"
                rows={4}
                value={fearDetails}
                onChange={(event) => setFearDetails(event.target.value)}
              />
            </div>
          </fieldset>

          <fieldset
            className="question"
            aria-required="true"
            aria-describedby={
              errors.crossing_support
                ? 'crossing-support-error'
                : errors.crossing_support_other
                  ? 'crossing-support-other-error'
                  : 'crossing-support-hint'
            }
          >
            <legend tabIndex={0} aria-describedby="crossing-support-hint">
              10. מה היה מאד יכול לסייע לך כדי שתרגיש בטוח לחצות כביש בעצמך, תוך
              שימוש במקל נחייה, ברגל, או בשמיעה? <span>(חובה)</span>
            </legend>
            <p className="question-hint" id="crossing-support-hint">
              אפשר לבחור כמה תשובות.
            </p>
            <div className="option-list">
              {crossingSupportOptions.map((option, index) => (
                <label className="option" key={option}>
                  <input
                    ref={(element) => {
                      crossingSupportOptionRefs.current[index] = element
                    }}
                    type="checkbox"
                    name="crossing_support"
                    value={option}
                    checked={crossingSupportChoices.includes(option)}
                    tabIndex={activeCrossingSupportOption === index ? 0 : -1}
                    aria-invalid={Boolean(
                      errors.crossing_support || errors.crossing_support_other,
                    )}
                    aria-describedby={
                      errors.crossing_support
                        ? 'crossing-support-hint crossing-support-error'
                        : errors.crossing_support_other
                          ? 'crossing-support-hint crossing-support-other-error'
                          : 'crossing-support-hint'
                    }
                    onFocus={() => setActiveCrossingSupportOption(index)}
                    onKeyDown={(event) =>
                      moveRovingFocus(
                        event,
                        crossingSupportOptionRefs.current,
                        index,
                        setActiveCrossingSupportOption,
                      )
                    }
                    onChange={(event) => {
                      const checked = event.currentTarget.checked
                      setCrossingSupportChoices((current) =>
                        checked
                          ? [...current, option]
                          : current.filter((choice) => choice !== option),
                      )
                      if (option === 'אחר') {
                        setFocusCrossingSupportOther(checked)
                        if (!checked) {
                          setCrossingSupportOtherText('')
                        }
                      }
                      setErrors((current) => ({
                        ...current,
                        crossing_support: '',
                        crossing_support_other: '',
                      }))
                    }}
                  />
                  <span>{option}</span>
                </label>
              ))}
            </div>
            {crossingSupportChoices.includes('אחר') && (
              <div className="other-field">
                <label htmlFor="crossing-support-other">נא לפרט את התשובה</label>
                <input
                  ref={crossingSupportOtherTextRef}
                  id="crossing-support-other"
                  type="text"
                  value={crossingSupportOtherText}
                  required
                  aria-invalid={Boolean(errors.crossing_support_other)}
                  aria-describedby={
                    errors.crossing_support_other
                      ? 'crossing-support-other-error'
                      : undefined
                  }
                  onChange={(event) => {
                    setCrossingSupportOtherText(event.target.value)
                    setErrors((current) => ({
                      ...current,
                      crossing_support_other: '',
                    }))
                  }}
                />
                {errors.crossing_support_other && (
                  <p className="field-error" id="crossing-support-other-error">
                    {errors.crossing_support_other}
                  </p>
                )}
              </div>
            )}
            {errors.crossing_support && (
              <p className="field-error" id="crossing-support-error">
                {errors.crossing_support}
              </p>
            )}
          </fieldset>
        </div>

        <div hidden={currentPage !== 2}>
          <h2 ref={pageHeadingRef} tabIndex={0}>
            פרטים על עצמך
          </h2>
          <fieldset
            className="question"
            aria-required="true"
            aria-describedby={errors.gender ? 'gender-error' : undefined}
          >
            <legend tabIndex={0}>
              11. מין <span>(חובה)</span>
            </legend>
            <div className="option-list">
              {genderOptions.map((option, index) => (
                <label className="option" key={option}>
                  <input
                    ref={(element) => {
                      genderOptionRefs.current[index] = element
                    }}
                    type="radio"
                    name="gender"
                    value={option}
                    checked={genderChoice === option}
                    tabIndex={activeGenderOption === index ? 0 : -1}
                    aria-invalid={Boolean(errors.gender)}
                    aria-describedby={errors.gender ? 'gender-error' : undefined}
                    onFocus={() => setActiveGenderOption(index)}
                    onKeyDown={(event) =>
                      moveRovingFocus(
                        event,
                        genderOptionRefs.current,
                        index,
                        setActiveGenderOption,
                      )
                    }
                    onChange={() => {
                      setGenderChoice(option)
                      setErrors((current) => ({ ...current, gender: '' }))
                    }}
                  />
                  <span>{option}</span>
                </label>
              ))}
            </div>
            {errors.gender && (
              <p className="field-error" id="gender-error">
                {errors.gender}
              </p>
            )}
          </fieldset>

          <fieldset
            className="question"
            aria-describedby={errors.birth_year ? 'birth-year-error' : undefined}
          >
            <legend tabIndex={0}>
              12. שנת לידה <span>(חובה)</span>
            </legend>
            <div className="other-field">
              <label htmlFor="birth-year">שנת לידה</label>
              <input
                id="birth-year"
                type="text"
                inputMode="numeric"
                autoComplete="bday-year"
                value={birthYear}
                required
                aria-invalid={Boolean(errors.birth_year)}
                aria-describedby={
                  errors.birth_year ? 'birth-year-error' : undefined
                }
                onChange={(event) => {
                  setBirthYear(event.target.value)
                  setErrors((current) => ({ ...current, birth_year: '' }))
                }}
              />
            </div>
            {errors.birth_year && (
              <p className="field-error" id="birth-year-error">
                {errors.birth_year}
              </p>
            )}
          </fieldset>

          <fieldset
            className="question"
            aria-required="true"
            aria-describedby={
              errors.contrast_detection
                ? 'contrast-detection-error'
                : errors.contrast_detection_other
                  ? 'contrast-detection-other-error'
                  : undefined
            }
          >
            <legend tabIndex={0}>
              13. האם אתה מצליח לזהות עצמים כשיש להם ניגודיות (קונטרסט)?
              <span> (חובה)</span>
            </legend>
            <div className="option-list">
              {contrastOptions.map((option, index) => (
                <label className="option" key={option.value}>
                  <input
                    ref={(element) => {
                      contrastOptionRefs.current[index] = element
                    }}
                    type="radio"
                    name="contrast_detection"
                    value={option.value}
                    checked={contrastChoice === option.value}
                    tabIndex={activeContrastOption === index ? 0 : -1}
                    aria-invalid={Boolean(
                      errors.contrast_detection ||
                        errors.contrast_detection_other,
                    )}
                    aria-describedby={
                      errors.contrast_detection
                        ? 'contrast-detection-error'
                        : errors.contrast_detection_other
                          ? 'contrast-detection-other-error'
                          : undefined
                    }
                    onFocus={() => setActiveContrastOption(index)}
                    onKeyDown={(event) =>
                      moveRovingFocus(
                        event,
                        contrastOptionRefs.current,
                        index,
                        setActiveContrastOption,
                      )
                    }
                    onChange={() => {
                      setContrastChoice(option.value)
                      setFocusContrastOther(option.value === 'other')
                      if (option.value !== 'other') {
                        setContrastOtherText('')
                      }
                      setErrors((current) => ({
                        ...current,
                        contrast_detection: '',
                        contrast_detection_other: '',
                      }))
                    }}
                  />
                  <span>{option.label}</span>
                </label>
              ))}
            </div>
            {contrastChoice === 'other' && (
              <div className="other-field">
                <label htmlFor="contrast-detection-other">
                  נא לפרט את התשובה
                </label>
                <input
                  ref={contrastOtherTextRef}
                  id="contrast-detection-other"
                  type="text"
                  value={contrastOtherText}
                  required
                  aria-invalid={Boolean(errors.contrast_detection_other)}
                  aria-describedby={
                    errors.contrast_detection_other
                      ? 'contrast-detection-other-error'
                      : undefined
                  }
                  onChange={(event) => {
                    setContrastOtherText(event.target.value)
                    setErrors((current) => ({
                      ...current,
                      contrast_detection_other: '',
                    }))
                  }}
                />
                {errors.contrast_detection_other && (
                  <p
                    className="field-error"
                    id="contrast-detection-other-error"
                  >
                    {errors.contrast_detection_other}
                  </p>
                )}
              </div>
            )}
            {errors.contrast_detection && (
              <p className="field-error" id="contrast-detection-error">
                {errors.contrast_detection}
              </p>
            )}
          </fieldset>

          <fieldset
            className="question"
            aria-required="true"
            aria-describedby={
              errors.mobility_aids
                ? 'mobility-aids-error'
                : errors.mobility_aids_other
                  ? 'mobility-aids-other-error'
                  : 'mobility-aids-hint'
            }
          >
            <legend tabIndex={0} aria-describedby="mobility-aids-hint">
              14. האם אתה משתמש באופן קבוע באמצעי עזר לניידות?
              <span> (חובה)</span>
            </legend>
            <p className="question-hint" id="mobility-aids-hint">
              אפשר לבחור כמה תשובות.
            </p>
            <div className="option-list">
              {mobilityAidOptions.map((option, index) => (
                <label className="option" key={option}>
                  <input
                    ref={(element) => {
                      mobilityAidOptionRefs.current[index] = element
                    }}
                    type="checkbox"
                    name="mobility_aids"
                    value={option}
                    checked={mobilityAidChoices.includes(option)}
                    tabIndex={activeMobilityAidOption === index ? 0 : -1}
                    aria-invalid={Boolean(
                      errors.mobility_aids || errors.mobility_aids_other,
                    )}
                    aria-describedby={
                      errors.mobility_aids
                        ? 'mobility-aids-hint mobility-aids-error'
                        : errors.mobility_aids_other
                          ? 'mobility-aids-hint mobility-aids-other-error'
                          : 'mobility-aids-hint'
                    }
                    onFocus={() => setActiveMobilityAidOption(index)}
                    onKeyDown={(event) =>
                      moveRovingFocus(
                        event,
                        mobilityAidOptionRefs.current,
                        index,
                        setActiveMobilityAidOption,
                      )
                    }
                    onChange={(event) => {
                      const checked = event.currentTarget.checked
                      setMobilityAidChoices((current) =>
                        checked
                          ? [...current, option]
                          : current.filter((choice) => choice !== option),
                      )
                      if (option === 'אחר') {
                        setFocusMobilityAidOther(checked)
                        if (!checked) {
                          setMobilityAidOtherText('')
                        }
                      }
                      setErrors((current) => ({
                        ...current,
                        mobility_aids: '',
                        mobility_aids_other: '',
                      }))
                    }}
                  />
                  <span>{option}</span>
                </label>
              ))}
            </div>
            {mobilityAidChoices.includes('אחר') && (
              <div className="other-field">
                <label htmlFor="mobility-aids-other">
                  נא לפרט את התשובה
                </label>
                <input
                  ref={mobilityAidOtherTextRef}
                  id="mobility-aids-other"
                  type="text"
                  value={mobilityAidOtherText}
                  required
                  aria-invalid={Boolean(errors.mobility_aids_other)}
                  aria-describedby={
                    errors.mobility_aids_other
                      ? 'mobility-aids-other-error'
                      : undefined
                  }
                  onChange={(event) => {
                    setMobilityAidOtherText(event.target.value)
                    setErrors((current) => ({
                      ...current,
                      mobility_aids_other: '',
                    }))
                  }}
                />
                {errors.mobility_aids_other && (
                  <p className="field-error" id="mobility-aids-other-error">
                    {errors.mobility_aids_other}
                  </p>
                )}
              </div>
            )}
            {errors.mobility_aids && (
              <p className="field-error" id="mobility-aids-error">
                {errors.mobility_aids}
              </p>
            )}
          </fieldset>

          <fieldset className="question">
            <legend tabIndex={0}>
              15. יתכן ונקיים שיחת מיקוד עם חלק ממשיבי השאלון, לצורך כך נודה
              לשמך הפרטי ומספר הטלפון <span>(רשות)</span>
            </legend>
            <p className="question-hint" id="focus-contact-hint">
              מסירת פרטי הקשר רשותית ונועדה ליצירת קשר לצורך שיחת מיקוד.
            </p>
            <div className="other-field">
              <label htmlFor="focus-group-contact">
                שם פרטי ומספר טלפון
              </label>
              <textarea
                id="focus-group-contact"
                rows={2}
                aria-describedby="focus-contact-hint"
                value={focusGroupContact}
                onChange={(event) => setFocusGroupContact(event.target.value)}
              />
            </div>
          </fieldset>
        </div>

        {currentPage === 1 ? (
          <button
            className="primary-button"
            type="button"
            onClick={handleNextPage}
          >
            מעבר לעמוד הבא
          </button>
        ) : (
          <div className="pagination">
            <button
              className="secondary-button"
              type="button"
              onClick={() => setCurrentPage(1)}
            >
              חזרה לעמוד הקודם
            </button>
            <button className="primary-button" type="submit" disabled={submitting}>
              {submitting ? 'שולח תשובות…' : 'שליחת השאלון'}
            </button>
          </div>
        )}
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
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loginNotice, setLoginNotice] = useState('')
  const [loginError, setLoginError] = useState('')
  const [magicLinkError, setMagicLinkError] = useState('')
  const [sendingMagicLink, setSendingMagicLink] = useState(false)
  const emailInputRef = useRef<HTMLInputElement>(null)
  const [rows, setRows] = useState<ResponseRow[]>([])
  const [loading, setLoading] = useState(false)
  const [dataError, setDataError] = useState('')
  const [adminView, setAdminView] = useState<AdminView>('summary')
  const [summaryQuestions, setSummaryQuestions] = useState<SummaryQuestion[]>([])
  const [summaryResponseCount, setSummaryResponseCount] = useState(0)
  const [summaryLoading, setSummaryLoading] = useState(false)
  const [summaryError, setSummaryError] = useState('')
  const [summaryRefreshKey, setSummaryRefreshKey] = useState(0)
  const [responseRefreshKey, setResponseRefreshKey] = useState(0)
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState('')
  const [exportNotice, setExportNotice] = useState('')
  const [filterQuestion, setFilterQuestion] = useState<QuestionFilter>('all')
  const [filterAnswer, setFilterAnswer] = useState('')
  const [page, setPage] = useState(0)
  const [selectedResponseNumber, setSelectedResponseNumber] = useState(0)
  const [total, setTotal] = useState(0)
  const [deletingResponseId, setDeletingResponseId] = useState<string | null>(
    null,
  )
  const [deleteNotice, setDeleteNotice] = useState('')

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
    setShowPassword(false)
  }, [session])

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
        setDataError('לא הצלחנו לבדוק את הרשאת הניהול.')
        setRows([])
        setTotal(0)
        return
      }
      if (!adminEntry) {
        setLoading(false)
        setDataError('לחשבון זה אין הרשאת ניהול.')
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
      } else if (filterQuestion === 'fear_stages') {
        query = filterAnswer
          ? query.contains('answers', {
              fear_stages: [filterAnswer],
            })
          : query.not('answers->>fear_stages', 'is', null)
      } else if (filterQuestion === 'crossing_support') {
        query = filterAnswer
          ? query.contains('answers', {
              crossing_support: [filterAnswer],
            })
          : query.not('answers->>crossing_support', 'is', null)
      } else if (filterQuestion === 'gender') {
        query = filterAnswer
          ? query.eq('answers->>gender', filterAnswer)
          : query.not('answers->>gender', 'is', null)
      } else if (filterQuestion === 'contrast_detection') {
        query = filterAnswer
          ? query.contains('answers', {
              contrast_detection: { choice: filterAnswer },
            })
          : query.not('answers->>contrast_detection', 'is', null)
      } else if (filterQuestion === 'mobility_aids') {
        query = filterAnswer
          ? query.contains('answers', {
              mobility_aids: [filterAnswer],
            })
          : query.not('answers->>mobility_aids', 'is', null)
      }

      const { data, error, count } = await query.range(
        page * PAGE_SIZE,
        page * PAGE_SIZE + PAGE_SIZE - 1,
      )

      if (!active) return
      setLoading(false)
      if (error) {
        setDataError('לא הצלחנו לטעון את התשובות. יש לבדוק הרשאות ניהול ולנסות שוב.')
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
  }, [session, page, filterQuestion, filterAnswer, responseRefreshKey])

  useEffect(() => {
    if (!supabase || !session) return
    let active = true

    async function loadSummary() {
      setSummaryLoading(true)
      setSummaryError('')
      setSummaryQuestions([])
      setSummaryResponseCount(0)

      try {
        const { data: adminEntry, error: adminCheckError } = await supabase!
          .from('survey_admins')
          .select('user_id')
          .eq('user_id', session!.user.id)
          .maybeSingle()

        if (!active) return
        if (adminCheckError) {
          setSummaryError('לא הצלחנו לבדוק את הרשאת הניהול.')
          return
        }
        if (!adminEntry) {
          setSummaryError('לחשבון זה אין הרשאת ניהול.')
          return
        }

        const answers: Answers[] = []
        let offset = 0
        while (true) {
          const { data, error } = await supabase!
            .from('survey_responses')
            .select('answers')
            .order('submitted_at', { ascending: false })
            .range(offset, offset + SUMMARY_BATCH_SIZE - 1)

          if (!active) return
          if (error) {
            console.error('Failed to load survey summary:', error)
            setSummaryError('לא הצלחנו לטעון את סיכום התשובות. יש לנסות שוב.')
            return
          }

          const batch = (data ?? []) as { answers: Answers }[]
          answers.push(...batch.map((row) => row.answers))
          if (batch.length < SUMMARY_BATCH_SIZE) break
          offset += batch.length
        }

        setSummaryResponseCount(answers.length)
        setSummaryQuestions(buildAnswerSummary(answers))
      } catch (error) {
        console.error('Failed to load survey summary:', error)
        setSummaryError('לא הצלחנו לטעון את סיכום התשובות. יש לנסות שוב.')
      } finally {
        if (active) setSummaryLoading(false)
      }
    }

    void loadSummary()
    return () => {
      active = false
    }
  }, [session, summaryRefreshKey])

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoginError('')
    if (!supabase) return

    try {
      const { data, error } = await supabase.functions.invoke<{
        access_token: string
        refresh_token: string
      }>('admin-login', {
        body: { username: username.trim(), password },
      })

      if (error || !data?.access_token || !data.refresh_token) {
        if (error) console.error('Admin password sign-in failed:', error)
        setLoginError('ההתחברות נכשלה. יש לבדוק את שם המשתמש והסיסמה.')
        return
      }

      const { error: sessionError } = await supabase.auth.setSession({
        access_token: data.access_token,
        refresh_token: data.refresh_token,
      })
      if (sessionError) {
        console.error('Failed to establish admin session:', sessionError)
        setLoginError('ההתחברות נכשלה. יש לנסות שוב.')
      }
    } catch (error) {
      console.error('Admin password sign-in failed:', error)
      setLoginError('ההתחברות נכשלה. יש לבדוק את שם המשתמש והסיסמה.')
    }
  }

  async function handleSendMagicLink() {
    setMagicLinkError('')
    setLoginNotice('')
    if (!emailInputRef.current?.reportValidity() || !supabase) return

    const redirectUrl = new URL(window.location.href)
    redirectUrl.searchParams.set('admin', '1')
    redirectUrl.hash = ''

    setSendingMagicLink(true)
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          emailRedirectTo: redirectUrl.toString(),
          shouldCreateUser: false,
        },
      })

      if (error) {
        console.error('Failed to send admin sign-in link:', error)
        setMagicLinkError(
          'לא הצלחנו לשלוח קישור התחברות. יש לבדוק את החיבור ולנסות שוב.',
        )
        return
      }

      setLoginNotice(
        'אם כתובת הדוא״ל משויכת לחשבון ניהול, יישלח אליה קישור התחברות. הקישור תקף ל-60 דקות.',
      )
    } catch (error) {
      console.error('Failed to send admin sign-in link:', error)
      setMagicLinkError(
        'לא הצלחנו לשלוח קישור התחברות. יש לבדוק את החיבור ולנסות שוב.',
      )
    } finally {
      setSendingMagicLink(false)
    }
  }

  async function handleLogout() {
    if (!supabase) return
    const { error } = await supabase.auth.signOut()
    if (error) {
      setLoginError('לא הצלחנו להתנתק. יש לנסות שוב.')
    }
  }

  async function handleExportResponses() {
    setExportError('')
    setExportNotice('')
    if (!supabase || !session) {
      setExportError('נדרשת התחברות לחשבון ניהול כדי לייצא תשובות.')
      return
    }

    setExporting(true)
    try {
      const { data: adminEntry, error: adminCheckError } = await supabase
        .from('survey_admins')
        .select('user_id')
        .eq('user_id', session.user.id)
        .maybeSingle()

      if (adminCheckError) {
        console.error('Failed to check admin access for export:', adminCheckError)
        setExportError('לא הצלחנו לבדוק את הרשאת הניהול.')
        return
      }
      if (!adminEntry) {
        setExportError('לחשבון זה אין הרשאת ניהול.')
        return
      }

      const responses: Pick<ResponseRow, 'submitted_at' | 'answers'>[] = []
      let offset = 0
      while (true) {
        const { data, error } = await supabase
          .from('survey_responses')
          .select('submitted_at, answers')
          .order('submitted_at', { ascending: false })
          .range(offset, offset + SUMMARY_BATCH_SIZE - 1)

        if (error) {
          console.error('Failed to load survey responses for export:', error)
          setExportError('לא הצלחנו לטעון את התשובות לייצוא. יש לנסות שוב.')
          return
        }

        const batch = (data ?? []) as Pick<
          ResponseRow,
          'submitted_at' | 'answers'
        >[]
        responses.push(...batch)
        if (batch.length < SUMMARY_BATCH_SIZE) break
        offset += batch.length
      }

      if (responses.length === 0) {
        setExportNotice('אין תשובות לייצוא.')
        return
      }

      const answerHeaders = getIndividualAnswerItems(
        responses[0].answers,
      ).map(({ label }) => label)
      const submittedAtFormatter = new Intl.DateTimeFormat('he-IL', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
      const exportRows: (string | number)[][] = [
        ['מספר תשובה', 'מועד שליחה', ...answerHeaders],
        ...responses.map((response, index) => [
          index + 1,
          submittedAtFormatter.format(new Date(response.submitted_at)),
          ...getIndividualAnswerItems(response.answers).map(({ answer }) =>
            answer === '—' ? '' : answer,
          ),
        ]),
      ]

      const csvCell = (value: string | number) => {
        const text = String(value)
        const safeText = /^[\s\uFEFF]*[=+\-@]/.test(text) ? `'${text}` : text
        return `"${safeText.replace(/"/g, '""')}"`
      }
      const csvContent = [
        'sep=;',
        ...exportRows.map((row) => row.map(csvCell).join(';')),
      ].join('\r\n')
      const csvBytes = new Uint8Array(csvContent.length * 2 + 2)
      csvBytes[0] = 0xff
      csvBytes[1] = 0xfe
      for (let index = 0; index < csvContent.length; index += 1) {
        const codeUnit = csvContent.charCodeAt(index)
        csvBytes[index * 2 + 2] = codeUnit & 0xff
        csvBytes[index * 2 + 3] = codeUnit >> 8
      }
      const file = new Blob([csvBytes], {
        type: 'text/csv;charset=utf-16le',
      })
      const downloadUrl = URL.createObjectURL(file)
      const downloadLink = document.createElement('a')
      downloadLink.href = downloadUrl
      downloadLink.download = `תשובות-שאלון-${new Date().toISOString().slice(0, 10)}.csv`
      document.body.append(downloadLink)
      downloadLink.click()
      downloadLink.remove()
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 0)
      setExportNotice('קובץ התשובות מוכן לפתיחה ב-Excel.')
    } catch (error) {
      console.error('Failed to export survey responses:', error)
      setExportError('לא הצלחנו לייצא את התשובות. יש לנסות שוב.')
    } finally {
      setExporting(false)
    }
  }

  async function handleDeleteResponse(
    row: ResponseRow,
    responseNumber: number,
  ) {
    if (!supabase) {
      setDataError('לא ניתן למחוק תשובה כרגע.')
      return
    }

    const confirmed = window.confirm(
      `למחוק לצמיתות את תשובה מספר ${responseNumber}? לא ניתן לשחזר אותה.`,
    )
    if (!confirmed) return

    setDataError('')
    setDeleteNotice(`מחיקת תשובה מספר ${responseNumber} מתבצעת…`)
    setDeletingResponseId(row.id)

    try {
      const { error } = await supabase
        .from('survey_responses')
        .delete()
        .eq('id', row.id)

      if (error) {
        console.error('Failed to delete survey response:', error)
        setDataError('לא הצלחנו למחוק את התשובה. יש לבדוק את החיבור ולנסות שוב.')
        setDeleteNotice('')
        return
      }

      setRows((currentRows) =>
        currentRows.filter((currentRow) => currentRow.id !== row.id),
      )
      setTotal((currentTotal) => Math.max(0, currentTotal - 1))
      setResponseRefreshKey((currentKey) => currentKey + 1)
      setSummaryRefreshKey((currentKey) => currentKey + 1)
      setDeleteNotice(`התשובה מספר ${responseNumber} נמחקה.`)

      if (adminView === 'individual') {
        const nextResponseNumber = Math.min(
          selectedResponseNumber,
          Math.max(0, total - 2),
        )
        setSelectedResponseNumber(nextResponseNumber)
        setPage(Math.floor(nextResponseNumber / PAGE_SIZE))
      } else if (rows.length === 1 && page > 0) {
        setPage((currentPage) => Math.max(0, currentPage - 1))
      }
    } catch (error) {
      console.error('Failed to delete survey response:', error)
      setDataError('לא הצלחנו למחוק את התשובה. יש לבדוק את החיבור ולנסות שוב.')
      setDeleteNotice('')
    } finally {
      setDeletingResponseId(null)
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

  function formatCrossingSupportAnswer(answers: Answers | undefined) {
    const choices = answers?.crossing_support
    if (!choices?.length) return '—'
    const otherText = answers?.crossing_support_other
    return choices
      .map((choice) =>
        choice === 'אחר' && otherText ? `אחר: ${otherText}` : choice,
      )
      .join('; ')
  }

  function formatContrastAnswer(answer: Answers['contrast_detection']) {
    if (!answer) return '—'
    if (answer.choice === 'yes') return 'כן'
    if (answer.choice === 'no') return 'לא'
    return `אחר: ${answer.text ?? ''}`
  }

  function formatMobilityAidAnswer(answers: Answers | undefined) {
    const choices = answers?.mobility_aids
    if (!choices?.length) return '—'
    const otherText = answers?.mobility_aids_other
    return choices
      .map((choice) =>
        choice === 'אחר' && otherText ? `אחר: ${otherText}` : choice,
      )
      .join('; ')
  }

  function getMultiChoiceValues(
    choices: string[] | undefined,
    otherText: string | undefined,
  ) {
    return (choices ?? []).map((choice) =>
      choice === 'אחר' && otherText ? `אחר: ${otherText}` : choice,
    )
  }

  function buildAnswerSummary(answers: Answers[]): SummaryQuestion[] {
    const definitions: {
      label: string
      values: (response: Answers) => string[]
      hasAnswer?: (response: Answers) => boolean
    }[] = [
      {
        label: questionFilterLabels.feeling_safe,
        values: (response) =>
          response.feeling_safe ? [formatSafetyAnswer(response.feeling_safe)] : [],
      },
      {
        label: questionFilterLabels.sidewalk_independently,
        values: (response) =>
          response.sidewalk_independently
            ? [formatSidewalkAnswer(response.sidewalk_independently)]
            : [],
      },
      {
        label: questionFilterLabels.crossing_independently,
        values: (response) =>
          response.crossing_independently
            ? [response.crossing_independently]
            : [],
      },
      {
        label: questionFilterLabels.crossing_reason,
        values: (response) => (response.crossing_reason ? [response.crossing_reason] : []),
      },
      {
        label: questionFilterLabels.injured_crossing,
        values: (response) => response.injured_crossing ?? [],
      },
      {
        label: questionFilterLabels.injury_count,
        values: (response) => (response.injury_count ? [response.injury_count] : []),
      },
      {
        label: questionFilterLabels.crossing_location,
        values: (response) =>
          getMultiChoiceValues(
            response.crossing_location,
            response.crossing_location_other,
          ),
      },
      {
        label: questionFilterLabels.fear_stages,
        values: (response) => response.fear_stages ?? [],
      },
      {
        label: questionFilterLabels.fear_details,
        values: (response) => (response.fear_details ? [response.fear_details] : []),
      },
      {
        label: questionFilterLabels.crossing_support,
        values: (response) =>
          getMultiChoiceValues(
            response.crossing_support,
            response.crossing_support_other,
          ),
      },
      {
        label: questionFilterLabels.gender,
        values: (response) => (response.gender ? [response.gender] : []),
      },
      {
        label: questionFilterLabels.birth_year,
        values: (response) => (response.birth_year ? [response.birth_year] : []),
      },
      {
        label: questionFilterLabels.contrast_detection,
        values: (response) =>
          response.contrast_detection
            ? [formatContrastAnswer(response.contrast_detection)]
            : [],
      },
      {
        label: questionFilterLabels.mobility_aids,
        values: (response) =>
          getMultiChoiceValues(
            response.mobility_aids,
            response.mobility_aids_other,
          ),
      },
      {
        label: questionFilterLabels.focus_group_contact,
        values: () => [],
        hasAnswer: (response) => Boolean(response.focus_group_contact?.trim()),
      },
    ]

    return definitions.map((definition) => {
      const counts = new Map<string, number>()
      let answered = 0

      answers.forEach((response) => {
        const values = [
          ...new Set(
            definition.values(response).filter((value) => value && value !== '—'),
          ),
        ]
        if (definition.hasAnswer?.(response) ?? values.length > 0) answered += 1
        values.forEach((value) => {
          counts.set(value, (counts.get(value) ?? 0) + 1)
        })
      })

      return {
        label: definition.label,
        answered,
        counts: Array.from(counts, ([answer, count]) => ({ answer, count })).sort(
          (left, right) =>
            right.count - left.count || left.answer.localeCompare(right.answer, 'he'),
        ),
      }
    })
  }

  function formatQuestionAnswer(answers: Answers, question: QuestionFilter) {
    switch (question) {
      case 'feeling_safe':
        return formatSafetyAnswer(answers.feeling_safe)
      case 'sidewalk_independently':
        return formatSidewalkAnswer(answers.sidewalk_independently)
      case 'sidewalk_other':
        return answers.sidewalk_independently?.choice === 'other'
          ? answers.sidewalk_independently.text || 'אחר'
          : '—'
      case 'crossing_independently':
        return answers.crossing_independently ?? '—'
      case 'crossing_reason':
        return answers.crossing_reason || '—'
      case 'injured_crossing':
        return answers.injured_crossing?.join('; ') || '—'
      case 'injury_count':
        return answers.injury_count || '—'
      case 'crossing_location':
        return formatCrossingLocationAnswer(answers)
      case 'crossing_location_other':
        return answers.crossing_location?.includes('אחר')
          ? answers.crossing_location_other || 'אחר'
          : '—'
      case 'fear_stages':
        return answers.fear_stages?.join('; ') || '—'
      case 'fear_details':
        return answers.fear_details || '—'
      case 'crossing_support':
        return formatCrossingSupportAnswer(answers)
      case 'crossing_support_other':
        return answers.crossing_support?.includes('אחר')
          ? answers.crossing_support_other || 'אחר'
          : '—'
      case 'gender':
        return answers.gender || '—'
      case 'birth_year':
        return answers.birth_year || '—'
      case 'contrast_detection':
        return formatContrastAnswer(answers.contrast_detection)
      case 'contrast_detection_other':
        return answers.contrast_detection?.choice === 'other'
          ? answers.contrast_detection.text || 'אחר'
          : '—'
      case 'mobility_aids':
        return formatMobilityAidAnswer(answers)
      case 'mobility_aids_other':
        return answers.mobility_aids?.includes('אחר')
          ? answers.mobility_aids_other || 'אחר'
          : '—'
      case 'focus_group_contact':
        return answers.focus_group_contact || '—'
      case 'all':
        return 'יש לבחור שאלה'
    }
  }

  function getIndividualAnswerItems(answers: Answers) {
    const questions: Exclude<
      QuestionFilter,
      | 'all'
      | 'sidewalk_other'
      | 'crossing_location_other'
      | 'crossing_support_other'
      | 'contrast_detection_other'
      | 'mobility_aids_other'
    >[] = [
      'feeling_safe',
      'sidewalk_independently',
      'crossing_independently',
      'crossing_reason',
      'injured_crossing',
      'injury_count',
      'crossing_location',
      'fear_stages',
      'fear_details',
      'crossing_support',
      'gender',
      'birth_year',
      'contrast_detection',
      'mobility_aids',
      'focus_group_contact',
    ]
    return questions.map((question) => ({
      label: questionFilterLabels[question],
      answer: formatQuestionAnswer(answers, question),
    }))
  }

  function changeAdminView(nextView: AdminView) {
    setAdminView(nextView)
    setPage(0)
    setFilterQuestion(nextView === 'question' ? 'feeling_safe' : 'all')
    setFilterAnswer('')
    if (nextView === 'individual') setSelectedResponseNumber(0)
  }

  function moveIndividualResponse(offset: number) {
    const nextResponseNumber = Math.min(
      Math.max(0, selectedResponseNumber + offset),
      Math.max(0, total - 1),
    )
    setSelectedResponseNumber(nextResponseNumber)
    setPage(Math.floor(nextResponseNumber / PAGE_SIZE))
  }

  const isTextAnswerFilter = Boolean(textAnswerFilterPaths[filterQuestion])
  const individualPageStart = page * PAGE_SIZE
  const individualRow =
    selectedResponseNumber >= individualPageStart
      ? rows[selectedResponseNumber - individualPageStart]
      : undefined
  const selectedQuestionSummary =
    filterQuestion === 'all'
      ? undefined
      : summaryQuestions.find(
          (question) =>
            question.label === questionFilterLabels[filterQuestion],
        )

  return (
    <section className="content-card admin-card" aria-labelledby="admin-title">
      <h1 id="admin-title" ref={headingRef} tabIndex={-1}>
        אזור ניהול
      </h1>

      {!isSupabaseConfigured ? (
        <p className="notice notice-info">
          אזור הניהול יהיה זמין לאחר הגדרת החיבור ל-Supabase.
        </p>
      ) : !session ? (
        <>
          <form className="login-form" onSubmit={handleLogin}>
            <p>
              אפשר להתחבר עם שם המשתמש admin והסיסמה, או לבקש קישור התחברות למייל.
            </p>
            <div className="form-field">
              <label htmlFor="admin-username">שם משתמש</label>
              <input
                id="admin-username"
                type="text"
                autoComplete="username"
                placeholder="admin"
                required
                value={username}
                onChange={(event) => setUsername(event.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="admin-password">סיסמה</label>
              <div className="password-input-wrapper">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
                <button
                  className="password-visibility-toggle"
                  type="button"
                  aria-label={showPassword ? 'הסתרת הסיסמה' : 'הצגת הסיסמה'}
                  aria-controls="admin-password"
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((current) => !current)}
                >
                  <svg
                    aria-hidden="true"
                    focusable="false"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
                    <circle cx="12" cy="12" r="3" />
                    {!showPassword && <path d="m3 3 18 18" />}
                  </svg>
                </button>
              </div>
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
          <div className="login-form">
            <div className="form-field">
              <label htmlFor="admin-email">
                כתובת דוא״ל לקבלת קישור התחברות
              </label>
              <input
                id="admin-email"
                ref={emailInputRef}
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
            <button
              className="secondary-button"
              type="button"
              onClick={handleSendMagicLink}
              disabled={sendingMagicLink}
            >
              {sendingMagicLink ? 'שולח קישור…' : 'שליחת קישור התחברות למייל'}
            </button>
            {magicLinkError && (
              <p className="field-error" role="alert">
                {magicLinkError}
              </p>
            )}
            {loginNotice && (
              <p className="notice" role="status" aria-live="polite">
                {loginNotice}
              </p>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="admin-toolbar">
            <p>סטטוס חיבור: פעיל. מספר תשובות: {total}</p>
            <button
              className="secondary-button"
              type="button"
              disabled={exporting}
              onClick={() => void handleExportResponses()}
            >
              {exporting
                ? 'מכין קובץ…'
                : 'ייצוא כל התשובות לאקסל (CSV)'}
            </button>
            <button className="secondary-button" type="button" onClick={handleLogout}>
              התנתקות
            </button>
          </div>
          {exportError && (
            <p className="field-error" role="alert">
              {exportError}
            </p>
          )}
          {exportNotice && (
            <p className="notice notice-info" role="status" aria-live="polite">
              {exportNotice}
            </p>
          )}
          {deleteNotice && (
            <p className="notice" role="status" aria-live="polite">
              {deleteNotice}
            </p>
          )}
          <div className="view-switcher" role="group" aria-label="תצוגת התשובות">
            <button
              className="secondary-button"
              type="button"
              aria-pressed={adminView === 'summary'}
              onClick={() => changeAdminView('summary')}
            >
              סיכום
            </button>
            <button
              className="secondary-button"
              type="button"
              aria-pressed={adminView === 'question'}
              onClick={() => changeAdminView('question')}
            >
              שאלה
            </button>
            <button
              className="secondary-button"
              type="button"
              aria-pressed={adminView === 'individual'}
              onClick={() => changeAdminView('individual')}
            >
              תשובה בודדת
            </button>
          </div>
          {adminView === 'summary' && (
            <section aria-labelledby="summary-title">
              <div className="summary-toolbar">
                <h2 id="summary-title">סיכום תשובות</h2>
                <button
                  className="secondary-button"
                  type="button"
                  disabled={summaryLoading}
                  onClick={() =>
                    setSummaryRefreshKey((currentKey) => currentKey + 1)
                  }
                >
                  רענון סיכום
                </button>
              </div>
              <p>
                מספר תשובות שהתקבלו: {summaryResponseCount}
              </p>
              {summaryError && (
                <p className="field-error" role="alert">
                  {summaryError}
                </p>
              )}
              {summaryLoading ? (
                <p role="status" aria-live="polite">
                  טעינת סיכום התשובות…
                </p>
              ) : summaryResponseCount === 0 ? (
                <p role="status">עדיין לא התקבלו תשובות לשאלון.</p>
              ) : (
                <div className="summary-list">
                  {summaryQuestions.map((question, index) => (
                    <section
                      className="summary-question"
                      key={question.label}
                      aria-labelledby={`summary-question-${index}`}
                    >
                      <h3 id={`summary-question-${index}`}>{question.label}</h3>
                      <p>
                        ענו: {question.answered} מתוך {summaryResponseCount}
                      </p>
                      {question.counts.length > 0 ? (
                        <ul>
                          {question.counts.map(({ answer, count }) => (
                            <li key={answer}>
                              {answer}: {count}
                            </li>
                          ))}
                        </ul>
                      ) : question.label ===
                        questionFilterLabels.focus_group_contact ? (
                        <p>
                          פרטי הקשר עצמם מופיעים בתצוגת שאלה ובתצוגת תשובה בודדת.
                        </p>
                      ) : (
                        <p>אין תשובות לשאלה זו.</p>
                      )}
                    </section>
                  ))}
                </div>
              )}
            </section>
          )}
          {adminView === 'question' && (
            <>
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
                <option value="all">בחירת שאלה</option>
                {(Object.keys(questionFilterLabels) as Exclude<
                  QuestionFilter,
                  'all'
                >[]).map((question) => (
                  <option key={question} value={question}>
                    {questionFilterLabels[question]}
                  </option>
                ))}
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
                  ) : filterQuestion === 'fear_stages' ? (
                    fearStageOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))
                  ) : filterQuestion === 'crossing_support' ? (
                    crossingSupportOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))
                  ) : filterQuestion === 'gender' ? (
                    genderOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))
                  ) : filterQuestion === 'contrast_detection' ? (
                    contrastOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))
                  ) : filterQuestion === 'mobility_aids' ? (
                    mobilityAidOptions.map((option) => (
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
          {filterQuestion !== 'all' && (
            <section
              className="question-summary"
              aria-labelledby="question-summary-title"
            >
              <h2 id="question-summary-title">התפלגות התשובות לשאלה</h2>
              {summaryLoading ? (
                <p role="status" aria-live="polite">
                  טעינת התפלגות התשובות…
                </p>
              ) : summaryError ? (
                <p className="field-error" role="alert">
                  {summaryError}
                </p>
              ) : selectedQuestionSummary ? (
                <>
                  <p>
                    ענו: {selectedQuestionSummary.answered} מתוך{' '}
                    {summaryResponseCount} תשובות.
                  </p>
                  {selectedQuestionSummary.counts.length > 0 ? (
                    <ul>
                      {selectedQuestionSummary.counts.map(({ answer, count }) => (
                        <li key={answer}>
                          {answer}: {count}
                        </li>
                      ))}
                    </ul>
                  ) : filterQuestion === 'focus_group_contact' ? (
                    <p>פרטי הקשר מופיעים ברשימת התשובות שלהלן.</p>
                  ) : (
                    <p>אין תשובות לשאלה זו.</p>
                  )}
                </>
              ) : null}
            </section>
          )}
          {dataError && (
            <p className="field-error" role="alert">
              {dataError}
            </p>
          )}
          {filterQuestion === 'all' ? (
            <p role="status">יש לבחור שאלה כדי להציג את התשובות.</p>
          ) : loading ? (
            <p role="status" aria-live="polite">
              טעינת התשובות…
            </p>
          ) : rows.length === 0 ? (
            <p role="status">לא נמצאו תשובות להצגה.</p>
          ) : (
            <div className="table-scroll" tabIndex={0} aria-label="טבלת תשובות">
              <table>
                <caption>
                  תשובות לשאלה: {questionFilterLabels[filterQuestion]}
                </caption>
                <thead>
                  <tr>
                    <th scope="col">מספר תשובה</th>
                    <th scope="col">מועד שליחה</th>
                    <th scope="col">תשובה</th>
                    <th scope="col">פעולות</th>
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
                      <td>{formatQuestionAnswer(row.answers, filterQuestion)}</td>
                      <td>
                        <button
                          className="secondary-button"
                          type="button"
                          aria-label={`מחיקת תשובה מספר ${page * PAGE_SIZE + index + 1}`}
                          disabled={deletingResponseId !== null}
                          onClick={() =>
                            void handleDeleteResponse(
                              row,
                              page * PAGE_SIZE + index + 1,
                            )
                          }
                        >
                          {deletingResponseId === row.id
                            ? 'המחיקה מתבצעת…'
                            : 'מחיקה'}
                        </button>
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
          {adminView === 'individual' && (
            <>
              {dataError && (
                <p className="field-error" role="alert">
                  {dataError}
                </p>
              )}
              {loading ? (
                <p role="status" aria-live="polite">
                  טעינת התשובות…
                </p>
              ) : total === 0 ? (
                <p role="status">עדיין לא התקבלו תשובות לשאלון.</p>
              ) : !individualRow ? (
                <p role="status" aria-live="polite">
                  טעינת התשובה המסומנת…
                </p>
              ) : (
                <article className="individual-response">
                  <div className="individual-toolbar">
                    <div>
                      <h2>תשובה מספר {selectedResponseNumber + 1}</h2>
                      <p>
                        נשלחה ב{' '}
                        <time dateTime={individualRow.submitted_at}>
                          {new Intl.DateTimeFormat('he-IL', {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          }).format(new Date(individualRow.submitted_at))}
                        </time>
                      </p>
                    </div>
                    <button
                      className="secondary-button"
                      type="button"
                      aria-label={`מחיקת תשובה מספר ${selectedResponseNumber + 1}`}
                      disabled={deletingResponseId !== null}
                      onClick={() =>
                        void handleDeleteResponse(
                          individualRow,
                          selectedResponseNumber + 1,
                        )
                      }
                    >
                      {deletingResponseId === individualRow.id
                        ? 'המחיקה מתבצעת…'
                        : 'מחיקת תשובה'}
                    </button>
                  </div>
                  <dl className="individual-answers">
                    {getIndividualAnswerItems(individualRow.answers).map(
                      ({ label, answer }) => (
                        <div key={label}>
                          <dt>{label}</dt>
                          <dd>{answer}</dd>
                        </div>
                      ),
                    )}
                  </dl>
                  <div className="pagination" aria-label="דפדוף בתשובות">
                    <button
                      className="secondary-button"
                      type="button"
                      disabled={selectedResponseNumber === 0 || loading}
                      onClick={() => moveIndividualResponse(-1)}
                    >
                      התשובה הקודמת
                    </button>
                    <span>
                      תשובה {selectedResponseNumber + 1} מתוך {total}
                    </span>
                    <button
                      className="secondary-button"
                      type="button"
                      disabled={selectedResponseNumber + 1 >= total || loading}
                      onClick={() => moveIndividualResponse(1)}
                    >
                      התשובה הבאה
                    </button>
                  </div>
                </article>
              )}
            </>
          )}
        </>
      )}
    </section>
  )
}

export default App
