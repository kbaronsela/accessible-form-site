# שאלון נגיש בעברית

אתר שאלון בעברית עם תמיכה במקלדת ובקוראי מסך. GitHub Pages מארח את האתר; Supabase שומר את התשובות ומאפשר גישה מאומתת למנהלת.

## הפעלה מקומית

נדרשת התקנת Node.js 22 ומעלה.

```powershell
npm ci
Copy-Item .env.example .env.local
```

מלאי בקובץ `.env.local` את כתובת פרויקט Supabase ואת מפתח `anon`/publishable שלו. אין להכניס לקובץ מפתח `service_role`.

```powershell
npm run dev
```

## הגדרת Supabase

1. צרי פרויקט Supabase ושמרי את כתובת הפרויקט ואת מפתח ה-publishable/anon.
2. הריצי את `supabase/migrations/20261215000000_create_survey.sql` ב-SQL Editor של הפרויקט.
3. צרי משתמשת מנהלת ב-Authentication, ורשמי את כתובת הדוא״ל שלה. כבי הרשמה ציבורית אם אין בה צורך.
4. הוסיפי את המשתמשת לרשימת המנהלות מתוך SQL Editor, לאחר החלפת כתובת הדוא״ל:

   ```sql
   insert into public.survey_admins (user_id)
   select id from auth.users where email = 'admin@example.com';
   ```

5. הוסיפי את כתובת Supabase ואת מפתח ה-publishable/anon ל-`.env.local`.

מדיניות Row Level Security מאפשרת למבקרות לשלוח תשובה בלבד. קריאת התשובות מותרת רק לחשבונות שהוכנסו ידנית לטבלת `survey_admins`. מפתח `service_role` לעולם לא נדרש באתר ואסור לפרסם אותו.

## פרסום ב-GitHub Pages

1. צרי מאגר GitHub ריק והעלי אליו את המאגר המקומי עם שם המשתמש שלך.
2. ב-GitHub, פתחי את **Settings → Secrets and variables → Actions** והוסיפי את הסודות:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. תחת **Settings → Pages**, בחרי בפרסום באמצעות **GitHub Actions**.
4. דחיפת commit לענף `main` תפעיל בנייה ופרסום אוטומטיים.

מפתח anon/publishable נכלל בקוד הבנוי בדפדפן; האבטחה נשענת על מדיניות RLS שבמסד הנתונים ולא על הסתרת המפתח.

## נגישות ופרטיות

- מבנה סמנטי, כותרות ושדות קבוצה עם `fieldset` ו-`legend`.
- תמיכה בניווט מקלדת, קישור דילוג, סימון מיקוד ברור, תוויות והודעות שגיאה מחוברות לשדות.
- ממשק ימין-לשמאל ועיצוב מותאם למסכים צרים ולהעדפת צמצום תנועה.
- לא נאספים שם או פרטים מזהים. מזהה התשובה הוא אקראי, ומועד השליחה נשמר לצורכי תצוגה.

השאלון כרגע מכיל את שתי השאלות הראשונות שנמסרו. אפשר להוסיף שאלות נוספות לאחר קבלת הנוסח, סוג התשובה והאם הן חובה.
