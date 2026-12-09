/**
 * Practice tests for the theory exam (categories B and B1).
 * One question = one bank entry with its texts in several languages: statistics are shared by all
 * languages and a student may switch the language in the middle of a test.
 */
import { topicName } from "./topics";
export type Tr = { q: string; o: string[] };
export type BankQ = {
  id: string;
  topic: string;
  /** number of the right answer, counting from 1 (as in the official key) */
  correct: number;
  images: string[];
  tr: Record<string, Tr>;
};
export type AttemptQ = {
  id: string;
  topic: string;
  /** index of the right answer after the answers were shuffled, counting from 0 */
  correct: number;
  images: string[];
  tr: Record<string, Tr>;
};
export const EXAM_QUESTIONS = 30;
export const EXAM_PASS = 25;
export const EXAM_MINUTES = 30;
/** 25 of 30 to pass; a shorter set keeps the same share. */
export const passMark = (total: number) =>
  Math.ceil((total * EXAM_PASS) / EXAM_QUESTIONS);

export function shuffle<T>(list: T[], rnd: () => number = Math.random): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** Languages in which a question can be shown: the text exists and has the same number of answers. */
export function liveTr(q: BankQ, langs: string[]): Record<string, Tr> {
  const n = q.tr[Object.keys(q.tr)[0] ?? ""]?.o.length ?? 0;
  const out: Record<string, Tr> = {};
  for (const l of langs) {
    const t = q.tr[l];
    if (t && t.q && t.o.length === n && t.o.every(Boolean)) out[l] = t;
  }
  return out;
}

/** The answers of a question are shown in a new random order each time, the same order in every language. */
export function toAttempt(
  q: BankQ,
  langs: string[],
  rnd: () => number = Math.random,
): AttemptQ | null {
  const tr = liveTr(q, langs);
  if (!Object.keys(tr).length) return null;
  const n = Object.values(tr)[0]!.o.length;
  const perm = shuffle(
    Array.from({ length: n }, (_, i) => i),
    rnd,
  );
  const shuffled: Record<string, Tr> = {};
  for (const [l, t] of Object.entries(tr))
    shuffled[l] = { q: t.q, o: perm.map((i) => t.o[i]!) };
  return {
    id: q.id,
    topic: q.topic,
    correct: perm.indexOf(q.correct - 1),
    images: q.images,
    tr: shuffled,
  };
}

export type Mode = "exam" | "topic" | "mistakes" | "homework";
export function pickQuestions(
  bank: BankQ[],
  langs: string[],
  opts: {
    mode: Mode;
    topic?: string;
    /** homework: any of these themes (empty: the whole bank) */
    topics?: string[];
    /** homework with chosen questions: exactly these question numbers */
    ids?: string[];
    count?: number;
    wrongIds?: string[];
  },
  rnd: () => number = Math.random,
): AttemptQ[] {
  let pool = bank.filter((q) => Object.keys(liveTr(q, langs)).length > 0);
  if (opts.mode === "topic") pool = pool.filter((q) => q.topic === opts.topic);
  if (opts.mode === "homework" && opts.ids?.length)
    pool = pool.filter((q) => opts.ids!.includes(q.id));
  else if (opts.mode === "homework" && opts.topics?.length)
    pool = pool.filter((q) => opts.topics!.includes(q.topic));
  if (opts.mode === "mistakes") {
    const wrong = new Set(opts.wrongIds || []);
    pool = pool.filter((q) => wrong.has(q.id));
  }
  const count =
    opts.mode === "homework" && opts.ids?.length
      ? opts.ids.length
      : opts.mode === "exam"
        ? EXAM_QUESTIONS
        : Math.max(1, Math.min(opts.count || 20, 100));
  return shuffle(pool, rnd)
    .slice(0, count)
    .map((q) => toAttempt(q, langs, rnd))
    .filter((q): q is AttemptQ => !!q);
}

export type ResultRow = {
  created: string;
  mode: string;
  score: number;
  total: number;
  answers: {
    id: string;
    topic: string;
    selected: number;
    correct: number;
    /** seconds spent on the question, when known */
    t?: number;
  }[];
};
export type TopicStat = {
  topic: string;
  answered: number;
  correct: number;
  pct: number;
  level: "few" | "weak" | "mid" | "strong";
};
export const MIN_ANSWERS = 5;
/** an answer given faster than this is probably not read */
export const FAST_SEC = 5;
export const SLOW_SEC = 90;
export const WEAK_BELOW = 70;
export const STRONG_FROM = 85;

/** What a student knows and where the mistakes are: the numbers behind the lecturer's screen. */
export function statsFrom(rows: ResultRow[]) {
  const sorted = [...rows].sort((a, b) => a.created.localeCompare(b.created));
  const byMode: Record<string, number> = {
    exam: 0,
    topic: 0,
    mistakes: 0,
    homework: 0,
  };
  const topics = new Map<string, { answered: number; correct: number }>();
  const qs = new Map<
    string,
    { topic: string; wrong: number; right: number; last: boolean }
  >();
  const exams: { at: string; score: number; total: number; passed: boolean }[] =
    [];
  let answeredAll = 0;
  let correctAll = 0;
  let timed = 0;
  let timedSec = 0;
  let wrongTimed = 0;
  let fastWrong = 0;
  for (const r of sorted) {
    const mode = r.mode || "exam";
    byMode[mode] = (byMode[mode] || 0) + 1;
    if (mode === "exam")
      exams.push({
        at: r.created,
        score: r.score,
        total: r.total,
        passed: r.score >= passMark(r.total),
      });
    for (const a of r.answers) {
      const ok = a.selected === a.correct;
      if (typeof a.t === "number" && a.t >= 0) {
        timed++;
        timedSec += a.t;
        if (!ok) {
          wrongTimed++;
          if (a.t < FAST_SEC) fastWrong++;
        }
      }
      const t = topics.get(a.topic) || { answered: 0, correct: 0 };
      t.answered++;
      if (ok) t.correct++;
      topics.set(a.topic, t);
      const q = qs.get(a.id) || {
        topic: a.topic,
        wrong: 0,
        right: 0,
        last: true,
      };
      if (ok) q.right++;
      else q.wrong++;
      q.last = ok;
      qs.set(a.id, q);
      answeredAll++;
      if (ok) correctAll++;
    }
  }
  const topicStats: TopicStat[] = [...topics.entries()]
    .map(([topic, t]) => {
      const pct = Math.round((t.correct / t.answered) * 100);
      const level: TopicStat["level"] =
        t.answered < MIN_ANSWERS
          ? "few"
          : pct < WEAK_BELOW
            ? "weak"
            : pct >= STRONG_FROM
              ? "strong"
              : "mid";
      return { topic, answered: t.answered, correct: t.correct, pct, level };
    })
    .sort((a, b) => a.pct - b.pct || b.answered - a.answered);
  const lastExams = exams.slice(-10);
  const lastThree = exams.slice(-3);
  return {
    attempts: sorted.length,
    byMode,
    answered: answeredAll,
    lastAt: sorted.length ? sorted[sorted.length - 1]!.created : "",
    avgSec: timed ? Math.round(timedSec / timed) : 0,
    timed,
    wrongTimed,
    fastWrong,
    /** how many different questions the student has met so far */
    seen: qs.size,
    pct: answeredAll ? Math.round((correctAll / answeredAll) * 100) : 0,
    examsPassed: exams.filter((e) => e.passed).length,
    lastExams,
    topics: topicStats,
    weak: topicStats.filter((t) => t.level === "weak"),
    strong: topicStats.filter((t) => t.level === "strong").reverse(),
    missed: [...qs.entries()]
      .filter(([, q]) => q.wrong > 0)
      .map(([id, q]) => ({
        id,
        topic: q.topic,
        wrong: q.wrong,
        right: q.right,
        last: q.last,
      }))
      .sort((a, b) => b.wrong - a.wrong || Number(a.last) - Number(b.last))
      .slice(0, 15),
    wrongIds: [...qs.entries()].filter(([, q]) => !q.last).map(([id]) => id),
    ready: lastThree.length === 3 && lastThree.every((e) => e.passed),
  };
}
export type Stats = ReturnType<typeof statsFrom>;

export type Insight = { kind: "good" | "warn" | "bad" | "info"; text: string };
export type HomeworkBrief = {
  title: string;
  due: string;
  done: boolean;
  score: number | null;
  total: number | null;
};

/**
 * The lecturer's and owners' conclusion about one student: what he knows, what he does not, what to do next.
 * Plain sentences, every one backed by a number from the results.
 */
export function insightsFor(
  stats: Stats,
  ctx: {
    allTopics: string[];
    bankTotal: number;
    homework: HomeworkBrief[];
    today?: string;
  },
): Insight[] {
  const out: Insight[] = [];
  const tn = (c: string) => "«" + topicName(c, "ru") + "»";
  const today = ctx.today || new Date().toISOString().slice(0, 10);
  if (!stats.attempts) {
    out.push({
      kind: "info",
      text: "Ученик ещё не проходил тесты. Дайте первое задание или предложите пробный экзамен на 30 вопросов.",
    });
  } else {
    const last = stats.lastExams[stats.lastExams.length - 1];
    if (stats.ready)
      out.push({
        kind: "good",
        text: `Готов к экзамену: последние 3 пробных экзамена сданы (${stats.lastExams
          .slice(-3)
          .map((e) => e.score + "/" + e.total)
          .join(", ")}).`,
      });
    else if (last)
      out.push({
        kind: last.passed ? "warn" : "bad",
        text: `Последний пробный экзамен ${last.score}/${last.total}: ${last.passed ? "сдан" : "не сдан"}. Пока не готов: нужно сдать подряд 3 экзамена (проходной балл ${passMark(last.total)}).`,
      });
    else
      out.push({
        kind: "info",
        text: "Пробный экзамен на 30 вопросов ещё не сдавался. Это главный показатель готовности: предложите пройти.",
      });
    if (stats.lastExams.length >= 4) {
      const n = stats.lastExams.length;
      const half = Math.floor(n / 2);
      const avg = (a: typeof stats.lastExams) =>
        a.reduce((x, e) => x + e.score / e.total, 0) / a.length;
      const d =
        avg(stats.lastExams.slice(half)) - avg(stats.lastExams.slice(0, half));
      if (d >= 0.05)
        out.push({
          kind: "good",
          text: "Результаты экзаменов растут: ученик прогрессирует.",
        });
      else if (d <= -0.05)
        out.push({
          kind: "warn",
          text: "Результаты экзаменов падают: стоит поговорить с учеником, возможно, он перестал заниматься или торопится.",
        });
    }
    for (const t of stats.weak.slice(0, 5))
      out.push({
        kind: "bad",
        text: `Слабая тема ${tn(t.topic)}: ${t.correct} из ${t.answered} верно (${t.pct}%). Объясните тему и дайте задание по ней.`,
      });
    const never = ctx.allTopics.filter(
      (c) => !stats.topics.some((t) => t.topic === c),
    );
    if (never.length)
      out.push({
        kind: "info",
        text: `Ещё не проверялись темы (${never.length} из ${ctx.allTopics.length}): ${never
          .slice(0, 5)
          .map(tn)
          .join(", ")}${never.length > 5 ? " и др." : ""}.`,
      });
    const stuck = stats.missed.filter((m) => m.wrong >= 2 && !m.last);
    if (stuck.length)
      out.push({
        kind: "bad",
        text: `Не усвоены вопросы (ошибся 2 раза и больше, последний раз тоже неверно): №${stuck
          .slice(0, 8)
          .map((m) => m.id)
          .join(", №")}. Разберите их с учеником.`,
      });
    if (stats.wrongTimed >= 5 && stats.fastWrong / stats.wrongTimed >= 0.4)
      out.push({
        kind: "warn",
        text: `${stats.fastWrong} из ${stats.wrongTimed} неверных ответов даны быстрее чем за ${FAST_SEC} секунд: похоже, ученик не читает вопрос или отвечает наугад.`,
      });
    if (stats.timed >= 20 && stats.avgSec > SLOW_SEC)
      out.push({
        kind: "warn",
        text: `Отвечает медленно: в среднем ${stats.avgSec} с на вопрос. На экзамене на вопрос выходит около минуты.`,
      });
    if (ctx.bankTotal)
      out.push({
        kind: "info",
        text: `Пройдено ${stats.seen} из ${ctx.bankTotal} вопросов банка (${Math.round((stats.seen / ctx.bankTotal) * 100)}%).`,
      });
    const days = Math.floor(
      (Date.parse(today) - Date.parse(stats.lastAt.slice(0, 10))) / 86400000,
    );
    if (days >= 7)
      out.push({
        kind: "warn",
        text: `Не занимался ${days} дн.: последний тест ${stats.lastAt.slice(0, 10)}.`,
      });
  }
  for (const h of ctx.homework) {
    if (!h.done && h.due && h.due < today)
      out.push({
        kind: "bad",
        text: `Просрочено задание «${h.title}» (срок ${h.due}).`,
      });
    else if (!h.done)
      out.push({
        kind: "info",
        text: `Не выполнено задание «${h.title}»${h.due ? ` (срок ${h.due})` : ""}.`,
      });
    else if (h.score !== null && h.total && h.score / h.total < 0.7)
      out.push({
        kind: "warn",
        text: `Задание «${h.title}» выполнено на ${h.score}/${h.total}: тему стоит повторить и дать снова.`,
      });
  }
  return out;
}
