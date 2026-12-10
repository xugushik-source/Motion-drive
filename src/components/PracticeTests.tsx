"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { api } from "./Site";
import { topicName } from "../lib/topics";

type Item = Record<string, any>;
type Dict = Record<string, string>;

const RU: Dict = {
  homework: "Домашнее задание",
  homeworkHint: "Задания от вашего лектора.",
  hwDue: "срок до",
  hwDone: "выполнено",
  hwStart: "Выполнить",
  hwAgain: "Пройти ещё раз",
  hwQuestions: "вопросов",
  seen: "Вопросов пройдено",
  conclusion: "Вывод",
  sec: "с",
  avgTime: "Время на вопрос",
  spent: "Время",
  of: "из",
  askedWrong: "Где ошибается",
  rightIs: "Верно",
  trend: "Результаты экзаменов",
  exitTest: "Выйти без сохранения",
  questionMap: "Все вопросы",
  unansweredLeft: "Без ответа:",
  settings: "Настройки",
  prevQ: "Предыдущий вопрос",
  nextQ: "Следующий вопрос",
  title: "Тренировочные тесты",
  lang: "Язык вопросов",
  exam: "Экзамен",
  examHint: "30 случайных вопросов, 30 минут. Для сдачи нужно 25 правильных.",
  topic: "По темам",
  topicHint: "Выберите тему и тренируйтесь по ней.",
  chooseTopic: "— выберите тему —",
  mistakes: "Работа над ошибками",
  mistakesHint: "Вопросы, на которые вы отвечали неверно в последний раз.",
  noMistakes: "Пока нет ошибок для повторения",
  start: "Начать",
  finish: "Завершить и проверить",
  timer: "Осталось",
  questions: "вопросов",
  passed: "Сдано",
  failed: "Не сдано",
  need: "Для сдачи нужно правильных ответов",
  correct: "Верно",
  wrong: "Неверно",
  yourAnswer: "Ваш ответ",
  rightAnswer: "Правильный ответ",
  noAnswer: "Нет ответа",
  again: "К выбору теста",
  login: "Войдите в личный кабинет, чтобы проходить тесты.",
  noBank: "Вопросы пока не добавлены.",
  notice:
    "Тренировочные вопросы по Правилам дорожного движения. Формулировка на официальном экзамене может отличаться.",
  myStats: "Моя статистика",
  attempts: "Попыток",
  accuracy: "Верных ответов",
  examsPassed: "Экзаменов сдано",
  lastExams: "Последние экзамены",
  weak: "Слабые темы: повторите",
  strong: "Сильные темы",
  middle: "Средние темы",
  few: "мало ответов",
  missed: "Чаще всего ошибки",
  ready: "Готов к экзамену: последние 3 экзамена сданы",
  notReady: "Пока не готов: нужно сдать подряд 3 экзамена",
  noStats: "Пройдите первый тест, и здесь появится статистика.",
  teacherNote: "Рекомендация преподавателя",
  answered: "ответов",
  ticket: "Билет",
};
const EN: Dict = {
  ...RU,
  homework: "Homework",
  homeworkHint: "Tasks from your lecturer.",
  hwDue: "due",
  hwDone: "done",
  hwStart: "Start",
  hwAgain: "Do it again",
  hwQuestions: "questions",
  seen: "Questions covered",
  conclusion: "Conclusion",
  sec: "s",
  avgTime: "Time per question",
  spent: "Time",
  of: "of",
  askedWrong: "Where mistakes happen",
  rightIs: "Correct",
  trend: "Exam results",
  exitTest: "Exit without saving",
  questionMap: "All questions",
  unansweredLeft: "Unanswered:",
  settings: "Settings",
  prevQ: "Previous question",
  nextQ: "Next question",
  title: "Practice tests",
  lang: "Question language",
  exam: "Exam",
  examHint: "30 random questions, 30 minutes. 25 correct answers to pass.",
  topic: "By topic",
  topicHint: "Choose a topic and practise it.",
  chooseTopic: "— choose a topic —",
  mistakes: "Review mistakes",
  mistakesHint: "Questions you answered wrongly last time.",
  noMistakes: "No mistakes to review yet",
  start: "Start",
  finish: "Finish and check",
  timer: "Time left",
  questions: "questions",
  passed: "Passed",
  failed: "Not passed",
  need: "Correct answers needed to pass",
  correct: "Correct",
  wrong: "Wrong",
  yourAnswer: "Your answer",
  rightAnswer: "Right answer",
  noAnswer: "No answer",
  again: "Back to test choice",
  login: "Sign in to your account to take the tests.",
  noBank: "No questions have been added yet.",
  notice:
    "Practice questions on the Road Traffic Rules. The wording at the official exam may differ.",
  myStats: "My statistics",
  attempts: "Attempts",
  accuracy: "Correct answers",
  examsPassed: "Exams passed",
  lastExams: "Latest exams",
  weak: "Weak topics: review",
  strong: "Strong topics",
  middle: "Medium topics",
  few: "few answers",
  missed: "Most frequent mistakes",
  ready: "Ready for the exam: the last 3 exams passed",
  notReady: "Not ready yet: pass 3 exams in a row",
  noStats: "Take your first test and your statistics will appear here.",
  teacherNote: "Teacher's recommendation",
  answered: "answers",
  ticket: "Ticket",
};
const HY: Dict = {
  ...RU,
  homework: "Տնային առաջադրանք",
  homeworkHint: "Առաջադրանքներ ձեր դասախոսից։",
  hwDue: "ժամկետ՝",
  hwDone: "կատարված է",
  hwStart: "Կատարել",
  hwAgain: "Կրկնել",
  hwQuestions: "հարց",
  seen: "Անցած հարցեր",
  conclusion: "Եզրակացություն",
  sec: "վրկ",
  avgTime: "Ժամանակը մեկ հարցի վրա",
  spent: "Ժամանակ",
  of: "՝",
  askedWrong: "Որտեղ է սխալվում",
  rightIs: "Ճիշտ է",
  trend: "Քննությունների արդյունքները",
  exitTest: "Դուրս գալ առանց պահպանելու",
  questionMap: "Բոլոր հարցերը",
  unansweredLeft: "Առանց պատասխանի՝",
  settings: "Կարգավորումներ",
  prevQ: "Նախորդ հարցը",
  nextQ: "Հաջորդ հարցը",
  title: "Փորձնական թեստեր",
  lang: "Հարցերի լեզուն",
  exam: "Քննություն",
  examHint:
    "30 պատահական հարց, 30 րոպե։ Հանձնելու համար պետք է 25 ճիշտ պատասխան։",
  topic: "Ըստ թեմաների",
  topicHint: "Ընտրեք թեման և վարժվեք։",
  chooseTopic: "— ընտրեք թեման —",
  mistakes: "Սխալների վրա աշխատանք",
  mistakesHint: "Հարցեր, որոնց վերջին անգամ սխալ եք պատասխանել։",
  noMistakes: "Կրկնելու սխալներ դեռ չկան",
  start: "Սկսել",
  finish: "Ավարտել և ստուգել",
  timer: "Մնացել է",
  questions: "հարց",
  passed: "Հանձնված է",
  failed: "Չհանձնված",
  need: "Հանձնելու համար պետք են ճիշտ պատասխաններ",
  correct: "Ճիշտ է",
  wrong: "Սխալ է",
  yourAnswer: "Ձեր պատասխանը",
  rightAnswer: "Ճիշտ պատասխանը",
  noAnswer: "Պատասխան չկա",
  again: "Թեստի ընտրություն",
  login: "Թեստեր հանձնելու համար մուտք գործեք անձնական էջ։",
  noBank: "Հարցեր դեռ չեն ավելացվել։",
  notice:
    "Փորձնական հարցեր Ճանապարհային երթևեկության կանոններից։ Պաշտոնական քննության ձևակերպումը կարող է տարբերվել։",
  myStats: "Իմ վիճակագրությունը",
  attempts: "Փորձեր",
  accuracy: "Ճիշտ պատասխաններ",
  examsPassed: "Հանձնված քննություններ",
  lastExams: "Վերջին քննությունները",
  weak: "Թույլ թեմաներ՝ կրկնեք",
  strong: "Ուժեղ թեմաներ",
  middle: "Միջին թեմաներ",
  few: "քիչ պատասխան",
  missed: "Ամենահաճախ սխալները",
  ready: "Պատրաստ է քննությանը՝ վերջին 3 քննությունները հանձնված են",
  notReady: "Դեռ պատրաստ չէ՝ հանձնեք անընդմեջ 3 քննություն",
  noStats: "Հանձնեք առաջին թեստը, և այստեղ կհայտնվի վիճակագրությունը։",
  teacherNote: "Դասախոսի խորհուրդը",
  answered: "պատասխան",
  ticket: "Տոմս",
};
const KA: Dict = {
  ...RU,
  homework: "საშინაო დავალება",
  homeworkHint: "დავალებები თქვენი ლექტორისგან.",
  hwDue: "ვადა",
  hwDone: "შესრულებულია",
  hwStart: "შესრულება",
  hwAgain: "თავიდან გავლა",
  hwQuestions: "კითხვა",
  seen: "გავლილი კითხვები",
  conclusion: "დასკვნა",
  sec: "წმ",
  avgTime: "დრო ერთ კითხვაზე",
  spent: "დრო",
  of: "/",
  askedWrong: "სად ცდება",
  rightIs: "სწორია",
  trend: "გამოცდების შედეგები",
  exitTest: "გასვლა შენახვის გარეშე",
  questionMap: "ყველა კითხვა",
  unansweredLeft: "უპასუხო:",
  settings: "პარამეტრები",
  prevQ: "წინა კითხვა",
  nextQ: "შემდეგი კითხვა",
  title: "სავარჯიშო ტესტები",
  lang: "კითხვების ენა",
  exam: "გამოცდა",
  examHint:
    "30 შემთხვევითი კითხვა, 30 წუთი. ჩასაბარებლად საჭიროა 25 სწორი პასუხი.",
  topic: "თემების მიხედვით",
  topicHint: "აირჩიეთ თემა და ივარჯიშეთ.",
  chooseTopic: "— აირჩიეთ თემა —",
  mistakes: "შეცდომებზე მუშაობა",
  mistakesHint: "კითხვები, რომლებზეც ბოლოს არასწორად უპასუხეთ.",
  noMistakes: "გასამეორებელი შეცდომები ჯერ არ არის",
  start: "დაწყება",
  finish: "დასრულება და შემოწმება",
  timer: "დარჩა",
  questions: "კითხვა",
  passed: "ჩაბარებულია",
  failed: "ვერ ჩაბარდა",
  need: "ჩასაბარებლად საჭირო სწორი პასუხები",
  correct: "სწორია",
  wrong: "არასწორია",
  yourAnswer: "თქვენი პასუხი",
  rightAnswer: "სწორი პასუხი",
  noAnswer: "პასუხი არ არის",
  again: "ტესტის არჩევანი",
  login: "ტესტების გასავლელად შედით პირად კაბინეტში.",
  noBank: "კითხვები ჯერ არ არის დამატებული.",
  notice:
    "სავარჯიშო კითხვები საგზაო მოძრაობის წესებზე. ოფიციალურ გამოცდაზე ფორმულირება შეიძლება განსხვავდებოდეს.",
  myStats: "ჩემი სტატისტიკა",
  attempts: "მცდელობა",
  accuracy: "სწორი პასუხები",
  examsPassed: "ჩაბარებული გამოცდები",
  lastExams: "ბოლო გამოცდები",
  weak: "სუსტი თემები: გაიმეორეთ",
  strong: "ძლიერი თემები",
  middle: "საშუალო თემები",
  few: "ცოტა პასუხი",
  missed: "ყველაზე ხშირი შეცდომები",
  ready: "გამოცდისთვის მზადაა: ბოლო 3 გამოცდა ჩაბარებულია",
  notReady: "ჯერ მზად არ არის: ზედიზედ 3 გამოცდა უნდა ჩააბაროს",
  noStats: "გაიარეთ პირველი ტესტი და აქ სტატისტიკა გამოჩნდება.",
  teacherNote: "მასწავლებლის რჩევა",
  answered: "პასუხი",
  ticket: "ბილეთი",
};
const TX: Record<string, Dict> = { ru: RU, en: EN, hy: HY, ka: KA };
export const ptext = (lang: string): Dict => TX[lang] || RU;

const LANG_NAME: Record<string, string> = {
  ru: "Русский",
  hy: "Հայերեն",
  ka: "ქართული",
  en: "English",
};

/** Statistics of one student: used in his own cabinet and on the lecturer's screen. */
export function StatsView({
  data,
  lang,
}: {
  data: {
    stats: Item;
    note: Item | null;
    missedQ?: Item[];
    bankTotal?: number;
    insights?: Item[];
  };
  lang: string;
}) {
  const T = ptext(lang);
  const s = data.stats;
  if (!s.attempts)
    return (
      <>
        <p className="muted">{T.noStats}</p>
        {data.note && <NoteBox note={data.note} T={T} />}
      </>
    );
  const mid = s.topics.filter(
    (t: Item) => t.level === "mid" || t.level === "few",
  );
  return (
    <div className="test-stats">
      <div className="stats-grid">
        <div>
          <span>{s.attempts}</span>
          <p>{T.attempts}</p>
        </div>
        <div>
          <span>{s.pct}%</span>
          <p>{T.accuracy}</p>
        </div>
        <div>
          <span>{s.examsPassed}</span>
          <p>{T.examsPassed}</p>
        </div>
        {s.timed ? (
          <div>
            <span>
              {s.avgSec} {T.sec}
            </span>
            <p>{T.avgTime}</p>
          </div>
        ) : null}
        {data.bankTotal ? (
          <div>
            <span>
              {s.seen}/{data.bankTotal}
            </span>
            <p>{T.seen}</p>
          </div>
        ) : null}
      </div>
      {data.insights && data.insights.length > 0 && (
        <div className="insights">
          <h3>{T.conclusion}</h3>
          <ul>
            {data.insights.map((i: Item, n: number) => (
              <li key={n} className={"ins-" + i.kind}>
                {i.text}
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className={s.ready ? "success" : "muted"}>
        <b>{s.ready ? T.ready : T.notReady}</b>
      </p>
      {data.note && <NoteBox note={data.note} T={T} />}
      {s.lastExams.length > 0 && (
        <>
          <h3>{T.trend}</h3>
          <p className="exam-history">
            {s.lastExams.map((e: Item, i: number) => (
              <span
                key={i}
                className={"chip " + (e.passed ? "success" : "error")}
              >
                {e.score}/{e.total}
              </span>
            ))}
          </p>
        </>
      )}
      {s.weak.length > 0 && (
        <>
          <h3>{T.weak}</h3>
          <TopicBars list={s.weak} T={T} lang={lang} />
        </>
      )}
      {s.strong.length > 0 && (
        <>
          <h3>{T.strong}</h3>
          <TopicBars list={s.strong} T={T} lang={lang} />
        </>
      )}
      {mid.length > 0 && (
        <>
          <h3>{T.middle}</h3>
          <TopicBars list={mid} T={T} lang={lang} />
        </>
      )}
      {(data.missedQ?.length || s.missed.length) > 0 && (
        <>
          <h3>{T.askedWrong}</h3>
          <ul className="missed-list">
            {(data.missedQ || s.missed).slice(0, 10).map((m: Item) => (
              <li key={m.id}>
                <b>
                  {T.ticket} №{m.id}
                </b>{" "}
                · {topicName(m.topic, lang)} · {m.wrong}×
                {m.text && (
                  <>
                    <br />
                    <span>{m.text}</span>
                    {m.answer && (
                      <>
                        <br />
                        <small className="success">
                          {T.rightIs}: {m.answer}
                        </small>
                      </>
                    )}
                  </>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
function NoteBox({ note, T }: { note: Item; T: Dict }) {
  return (
    <p className="notice teacher-note">
      <b>{T.teacherNote}:</b> {note.text}
      {note.by ? ` (${note.by})` : ""}
    </p>
  );
}
function TopicBars({ list, T, lang }: { list: Item[]; T: Dict; lang: string }) {
  return (
    <ul className="topic-bars">
      {list.map((t) => (
        <li key={t.topic} className={"lv-" + t.level}>
          <span>
            {topicName(t.topic, lang)}
            <small>
              {" "}
              · {t.correct}/{t.answered} {T.answered}
              {t.level === "few" ? " · " + T.few : ""}
            </small>
          </span>
          <i style={{ width: Math.max(4, t.pct) + "%" }} />
          <b>{t.pct}%</b>
        </li>
      ))}
    </ul>
  );
}

/** The student's own statistics in his cabinet. */
export function MyStats({ lang }: { lang: string }) {
  const [data, setData] = useState<{ stats: Item; note: Item | null } | null>(
    null,
  );
  useEffect(() => {
    api("exam/stats", {})
      .then(setData)
      .catch(() => {});
  }, []);
  if (!data) return null;
  return <StatsView data={data} lang={lang} />;
}

/** The test itself: exam of 30 questions, practice by topic, work on mistakes; the language can be switched. */
export default function PracticeTests({
  locale,
  user,
  loginHref,
}: {
  locale: string;
  user: Item | null | undefined;
  loginHref: string;
}) {
  const [info, setInfo] = useState<Item | null>(null);
  const [stats, setStats] = useState<Item | null>(null);
  const [hw, setHw] = useState<Item[]>([]);
  const [lang, setLang] = useState(locale);
  const [attempt, setAttempt] = useState<Item | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [reveal, setReveal] = useState<Record<string, number>>({});
  const [result, setResult] = useState<Item | null>(null);
  const [topic, setTopic] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [cur, setCur] = useState(0);
  const [panel, setPanel] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submitting = useRef(false);
  // seconds spent on each question: the lecturer sees where the student hesitates or rushes
  const times = useRef<Record<string, number>>({});
  const watch = useRef<{ id: string; start: number } | null>(null);
  const flush = () => {
    if (watch.current)
      times.current[watch.current.id] =
        (times.current[watch.current.id] || 0) +
        (Date.now() - watch.current.start) / 1000;
    watch.current = null;
  };
  const T = ptext(locale);
  const load = async () => {
    try {
      setInfo(await api("exam/info", {}));
      if (user) {
        setStats(await api("exam/stats", {}));
        setHw((await api("exam/hw-list", {})).homework || []);
      }
    } catch {
      /* the screen shows what it has */
    }
  };
  useEffect(() => {
    void load();
  }, [user?.id]);
  useEffect(() => {
    if (info?.langs?.length && !info.langs.includes(lang))
      setLang(info.langs[0]);
  }, [info]);
  async function start(mode: string, homework?: string) {
    setError("");
    setBusy(true);
    try {
      const a = await api("exam/start", {
        mode,
        topic: mode === "topic" ? topic : undefined,
        homework,
      });
      setAnswers({});
      setReveal({});
      times.current = {};
      watch.current = null;
      setResult(null);
      setCur(0);
      setPanel(false);
      setAttempt(a);
      if (a.mode === "exam")
        setSeconds(Math.max(0, Math.ceil((a.deadline - Date.now()) / 1000)));
      window.scrollTo({ top: 0 });
    } catch (e) {
      setError(String((e as Error).message));
    } finally {
      setBusy(false);
    }
  }
  async function finish() {
    if (!attempt || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    try {
      flush();
      setResult(
        await api("exam/submit", {
          id: attempt.id,
          answers,
          times: times.current,
        }),
      );
      setAttempt(null);
      window.scrollTo({ top: 0 });
      void load();
    } catch (e) {
      setError(String((e as Error).message));
    } finally {
      setBusy(false);
      submitting.current = false;
    }
  }
  useEffect(() => {
    if (!attempt) return;
    flush();
    const q = attempt.questions[cur];
    if (q) watch.current = { id: String(q.id), start: Date.now() };
  }, [cur, attempt]);
  useEffect(() => {
    if (!attempt) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [attempt]);
  useEffect(() => {
    if (!attempt || attempt.mode !== "exam") return;
    const tick = () =>
      setSeconds(
        Math.max(0, Math.ceil((attempt.deadline - Date.now()) / 1000)),
      );
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [attempt]);
  useEffect(() => {
    if (attempt?.mode === "exam" && seconds === 0) void finish();
  }, [seconds]);

  if (!user)
    return (
      <div className="exam-layout">
        <p className="notice">{T.notice}</p>
        <a className="button" href={loginHref}>
          {T.login}
        </a>
      </div>
    );
  if (info && !info.total)
    return (
      <div className="exam-layout">
        <p className="notice">{T.noBank}</p>
      </div>
    );
  const text = (q: Item) => q.tr[lang] || q.tr[Object.keys(q.tr)[0]!];
  const langs: string[] = info?.langs || [];
  const langPicker =
    langs.length > 1 ? (
      <div className="lang-pills" role="group" aria-label={T.lang}>
        {langs.map((l) => (
          <button
            type="button"
            key={l}
            className={"chip " + (l === lang ? "active" : "")}
            onClick={() => setLang(l)}
          >
            {LANG_NAME[l] || l}
          </button>
        ))}
      </div>
    ) : null;

  if (result)
    return (
      <div className="exam-layout">
        <h2>
          {result.score} / {result.total}
        </h2>
        {result.seconds > 0 && (
          <p className="muted">
            {T.spent}: {Math.floor(result.seconds / 60)}:
            {String(result.seconds % 60).padStart(2, "0")}
          </p>
        )}
        {result.need !== null && (
          <p className={result.passed ? "success" : "error"}>
            <b>{result.passed ? T.passed : T.failed}</b> · {T.need}:{" "}
            {result.need} / {result.total}
          </p>
        )}
        <ul className="topic-bars">
          {Object.entries(
            (result.answers as Item[]).reduce(
              (m: Record<string, number[]>, a: Item) => {
                const r = m[a.topic] || [0, 0];
                r[1]++;
                if (a.selected === a.correct) r[0]++;
                m[a.topic] = r;
                return m;
              },
              {},
            ),
          )
            .sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1])
            .map(([code, [ok, n]]) => {
              const pct = Math.round((ok / n) * 100);
              return (
                <li
                  key={code}
                  className={
                    "lv-" + (pct < 70 ? "weak" : pct >= 85 ? "strong" : "mid")
                  }
                >
                  <span>
                    {topicName(code, lang)}
                    <small>
                      {" "}
                      · {ok}/{n}
                    </small>
                  </span>
                  <i style={{ width: Math.max(4, pct) + "%" }} />
                  <b>{pct}%</b>
                </li>
              );
            })}
        </ul>
        {langPicker}
        {result.answers.map((q: Item, i: number) => {
          const tr = text(q);
          const ok = q.selected === q.correct;
          return (
            <article className="question-card" key={q.id}>
              <span className={ok ? "success" : "error"}>
                {i + 1}. {ok ? T.correct : T.wrong}
              </span>
              {q.images?.map((n: string) => (
                <img
                  key={n}
                  className="exam-img"
                  src={"/api/exam/image/" + n}
                  alt=""
                />
              ))}
              <h3>{tr.q}</h3>
              <ol className="review-opts">
                {tr.o.map((o: string, n: number) => (
                  <li
                    key={n}
                    className={
                      n === q.correct
                        ? "right"
                        : n === q.selected
                          ? "bad"
                          : ""
                    }
                  >
                    <span className="q-num">{n + 1}</span>
                    <span className="q-text">{o}</span>
                  </li>
                ))}
              </ol>
              {q.selected < 0 && <p className="error">{T.noAnswer}</p>}
            </article>
          );
        })}
        <button className="button outline-dark" onClick={() => setResult(null)}>
          {T.again}
        </button>
      </div>
    );

  if (attempt) {
    const qs: Item[] = attempt.questions;
    const q = qs[cur]!;
    const tr = text(q);
    const total = qs.length;
    const left = qs.filter((x) => answers[x.id] === undefined).length;
    const optClass = (id: string, n: number) =>
      reveal[id] !== undefined
        ? n === reveal[id]
          ? "right"
          : answers[id] === n
            ? "bad"
            : ""
        : answers[id] === n
          ? "chosen"
          : "";
    const choose = (n: number) => {
      if (n >= tr.o.length) return;
      const instant = attempt.mode === "topic" || attempt.mode === "mistakes";
      // in practice the first choice is final and shows right away whether it was right
      if (instant && answers[q.id] !== undefined) return;
      setAnswers((a) => ({ ...a, [q.id]: n }));
      if (instant)
        api("exam/check", { id: attempt.id, qid: q.id })
          .then((r) => setReveal((x) => ({ ...x, [q.id]: r.correct })))
          .catch(() => {});
    };
    const go = (d: number) => {
      setPanel(false);
      setCur((c) => Math.max(0, Math.min(total - 1, c + d)));
    };
    const finishNow = () => {
      if (left > 0 && !confirm(`${T.unansweredLeft} ${left}. ${T.finish}?`))
        return;
      void finish();
    };
    return createPortal(
      <div
        className="exam-screen"
        tabIndex={0}
        onKeyDown={(e) => {
          if (/^[1-6]$/.test(e.key)) choose(Number(e.key) - 1);
          if (e.key === "ArrowLeft") go(-1);
          if (e.key === "ArrowRight") go(1);
        }}
      >
        <div className="exam-top">
          <b>
            {cur + 1} / {total}
          </b>
          {attempt.mode === "exam" && (
            <span className="exam-clock">
              {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
            </span>
          )}
        </div>
        <div className="exam-body">
          <div className="exam-col">
            {q.images?.map((n: string) => (
              <img
                key={n}
                className="exam-img"
                src={"/api/exam/image/" + n}
                alt=""
              />
            ))}
            <div className="q-box">{tr.q}</div>
            <ol className="q-opts">
              {tr.o.map((o: string, n: number) => (
                <li key={n} className={optClass(q.id, n)}>
                  <span className="q-num">{n + 1}</span>
                  <span className="q-text">{o}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
        <button
          type="button"
          className="exam-gear"
          aria-label={T.settings}
          onClick={() => setPanel(!panel)}
        >
          ⚙
        </button>
        {panel && (
          <div className="exam-panel" role="dialog">
            {langPicker}
            <p className="exam-map-title">{T.questionMap}</p>
            <div className="exam-map">
              {qs.map((x, i) => (
                <button
                  type="button"
                  key={x.id}
                  className={
                    (answers[x.id] !== undefined ? "done " : "") +
                    (i === cur ? "now" : "")
                  }
                  onClick={() => {
                    setCur(i);
                    setPanel(false);
                  }}
                >
                  {i + 1}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="button small"
              onClick={finishNow}
              disabled={busy}
            >
              {T.finish}
            </button>
            <button
              type="button"
              className="button small outline-dark"
              onClick={() => {
                if (confirm(T.exitTest + "?")) {
                  setAttempt(null);
                  setPanel(false);
                }
              }}
            >
              {T.exitTest}
            </button>
          </div>
        )}
        <div className="exam-bar">
          <button
            type="button"
            aria-label={T.prevQ}
            disabled={cur === 0}
            onClick={() => go(-1)}
          >
            ‹
          </button>
          {[0, 1, 2, 3].map((n) => (
            <button
              type="button"
              key={n}
              className={optClass(q.id, n)}
              disabled={n >= tr.o.length}
              onClick={() => choose(n)}
            >
              {n + 1}
            </button>
          ))}
          {cur === total - 1 ? (
            <button
              type="button"
              aria-label={T.finish}
              className="fin"
              onClick={finishNow}
            >
              ✓
            </button>
          ) : (
            <button type="button" aria-label={T.nextQ} onClick={() => go(1)}>
              ›
            </button>
          )}
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </div>,
      document.body,
    );
  }

  const mistakes = stats?.stats?.wrongIds?.length || 0;
  return (
    <div className="exam-layout practice">
      <h2>{T.title}</h2>
      <p className="notice">{T.notice}</p>
      {langPicker}
      {hw.length > 0 && (
        <section className="form-card homework-box">
          <h3>{T.homework}</h3>
          <p className="muted">{T.homeworkHint}</p>
          <ul className="plain-list">
            {hw.map((h) => (
              <li key={h.id}>
                <b>{h.title}</b> · {h.count} {T.hwQuestions}
                {h.topics?.length
                  ? " · " +
                    h.topics.map((c: string) => topicName(c, locale)).join("; ")
                  : ""}
                {h.due ? ` · ${T.hwDue} ${h.due}` : ""}
                {h.done && (
                  <span className="chip success">
                    {" "}
                    {T.hwDone}: {h.score}/{h.total}
                  </span>
                )}{" "}
                <button
                  className="button small"
                  disabled={busy}
                  onClick={() => start("homework", h.id)}
                >
                  {h.done ? T.hwAgain : T.hwStart}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="mode-grid">
        <section className="form-card mode-card">
          <h3>{T.exam}</h3>
          <p className="muted">{T.examHint}</p>
          <button
            className="button"
            disabled={busy}
            onClick={() => start("exam")}
          >
            {T.start}
          </button>
        </section>
        <section className="form-card mode-card">
          <h3>{T.topic}</h3>
          <p className="muted">{T.topicHint}</p>
          <select
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            aria-label={T.topic}
          >
            <option value="">{T.chooseTopic}</option>
            {(info?.topics || []).map((t: Item) => (
              <option key={t.topic} value={t.topic}>
                {topicName(t.topic, locale)} · {t.count}
              </option>
            ))}
          </select>
          <button
            className="button"
            disabled={busy || !topic}
            onClick={() => start("topic")}
          >
            {T.start}
          </button>
        </section>
        <section className="form-card mode-card">
          <h3>{T.mistakes}</h3>
          <p className="muted">{mistakes ? T.mistakesHint : T.noMistakes}</p>
          <button
            className="button"
            disabled={busy || !mistakes}
            onClick={() => start("mistakes")}
          >
            {T.start}
            {mistakes ? " · " + mistakes : ""}
          </button>
        </section>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {stats && stats.stats.attempts > 0 && (
        <details className="my-stats" open>
          <summary>{T.myStats}</summary>
          <StatsView data={stats as any} lang={locale} />
        </details>
      )}
    </div>
  );
}
