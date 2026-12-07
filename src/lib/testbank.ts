/**
 * Practice tests for the theory exam (categories B and B1).
 * One question = one bank entry with its texts in several languages: statistics are shared by all
 * languages and a student may switch the language in the middle of a test.
 */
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
    count?: number;
    wrongIds?: string[];
  },
  rnd: () => number = Math.random,
): AttemptQ[] {
  let pool = bank.filter((q) => Object.keys(liveTr(q, langs)).length > 0);
  if (opts.mode === "topic") pool = pool.filter((q) => q.topic === opts.topic);
  if (opts.mode === "homework" && opts.topics?.length)
    pool = pool.filter((q) => opts.topics!.includes(q.topic));
  if (opts.mode === "mistakes") {
    const wrong = new Set(opts.wrongIds || []);
    pool = pool.filter((q) => wrong.has(q.id));
  }
  const count =
    opts.mode === "exam"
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
  answers: { id: string; topic: string; selected: number; correct: number }[];
};
export type TopicStat = {
  topic: string;
  answered: number;
  correct: number;
  pct: number;
  level: "few" | "weak" | "mid" | "strong";
};
export const MIN_ANSWERS = 5;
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
