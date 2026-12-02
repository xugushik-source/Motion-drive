"use client";
import { useEffect, useState } from "react";
import { api } from "./Site";
import { StatsView } from "./PracticeTests";

type Item = Record<string, any>;

/** The lecturer's (and the office's) screen: every student, how he does in the tests, what to repeat. */
export function TestsOverview() {
  const [students, setStudents] = useState<Item[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api("exam/overview", {})
      .then((r) => setStudents(r.students))
      .catch((e) => setError(String(e.message)));
  }, []);
  if (error) return <p className="error">{error}</p>;
  if (!students) return null;
  if (open) return <StudentTests id={open} close={() => setOpen(null)} />;
  return (
    <section className="tests-overview">
      <h2>Тесты учеников</h2>
      <p className="muted">
        Здесь видно, как каждый ученик проходит тренировочные тесты: сколько
        попыток, как сдаёт экзамен из 30 вопросов, в чём слаб и в чём силён.
        Нажмите на ученика, чтобы увидеть подробности и оставить рекомендацию.
      </p>
      {!students.length && (
        <p className="muted">
          Пока никто не прошёл тест (или у вас ещё нет учеников в группах).
        </p>
      )}
      {students.map((s) => (
        <article className="form-card student-test" key={s.id}>
          <header>
            <strong>{s.name}</strong>
            {s.ready && (
              <span className="status completed"> готов к экзамену</span>
            )}
          </header>
          <p className="muted">
            Попыток: {s.attempts}
            {s.attempts ? ` · верных ответов ${s.pct}%` : ""}
            {s.lastExam
              ? ` · последний экзамен ${s.lastExam.score}/${s.lastExam.total} (${s.lastExam.passed ? "сдан" : "не сдан"})`
              : ""}
          </p>
          {s.weak.length > 0 && (
            <p>
              <b>Слабо:</b> {s.weak.join("; ")}
            </p>
          )}
          {s.strong.length > 0 && (
            <p>
              <b>Сильно:</b> {s.strong.join("; ")}
            </p>
          )}
          <button
            className="button small outline-dark"
            onClick={() => setOpen(s.id)}
          >
            Подробнее
          </button>
        </article>
      ))}
    </section>
  );
}

function StudentTests({ id, close }: { id: string; close: () => void }) {
  const [data, setData] = useState<Item | null>(null);
  const [note, setNote] = useState("");
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    api("exam/stats", { user_id: id }).then((d) => {
      setData(d);
      setNote(d.note?.text || "");
    });
  }, [id]);
  if (!data) return null;
  return (
    <section className="student-tests">
      <button className="button small outline-dark" onClick={close}>
        Назад к списку
      </button>
      <h2>{data.student.name}</h2>
      <StatsView data={{ stats: data.stats, note: null }} lang="ru" />
      <form
        className="form-card"
        onSubmit={async (e) => {
          e.preventDefault();
          await api("exam/note", { user_id: id, text: note });
          setSaved(true);
        }}
      >
        <h3>Рекомендация ученику</h3>
        <p className="muted">
          Что повторить, на что обратить внимание. Ученик увидит это у себя в
          кабинете.
        </p>
        <textarea
          value={note}
          maxLength={1000}
          rows={4}
          onChange={(e) => {
            setNote(e.target.value);
            setSaved(false);
          }}
          aria-label="Рекомендация"
        />
        <button className="button small">Сохранить рекомендацию</button>
        {saved && <span className="success"> Сохранено</span>}
      </form>
    </section>
  );
}

const LANGS: [string, string][] = [
  ["ka", "Грузинский"],
  ["ru", "Русский"],
  ["hy", "Армянский"],
  ["en", "Английский"],
];

/** Owner: load the question bank (a file of questions with translations and pictures) and switch languages on. */
export function BankAdmin() {
  const [info, setInfo] = useState<Item | null>(null);
  const [langs, setLangs] = useState<string[]>([]);
  const [progress, setProgress] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const load = async () => {
    const i = await api("exam/info", {});
    setInfo(i);
    setLangs(i.langs || []);
  };
  useEffect(() => {
    load().catch(() => {});
  }, []);
  async function onFile(file: File) {
    setMsg("");
    setBusy(true);
    try {
      const items = JSON.parse(await file.text());
      if (!Array.isArray(items) || !items.length)
        throw new Error("Файл пустой или в другом формате");
      const size = 25;
      for (let i = 0; i < items.length; i += size) {
        setProgress(
          `Загружено ${Math.min(i, items.length)} из ${items.length}…`,
        );
        await api("admin/bank-import", { items: items.slice(i, i + size) });
      }
      setProgress("");
      setMsg(`Готово: загружено ${items.length} вопросов.`);
      await load();
    } catch (e) {
      setMsg("Ошибка: " + String((e as Error).message));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="bank-admin">
      <h2>Банк вопросов для тестов</h2>
      <p>
        В базе сейчас вопросов, доступных ученикам: <b>{info?.total ?? 0}</b>
        {info?.topics?.length ? `, тем: ${info.topics.length}` : ""}.
      </p>
      <div className="form-card">
        <h3>Какие языки видят ученики</h3>
        <p className="muted">
          Пока язык не отмечен, ученики его не видят, даже если вопросы
          загружены. Включайте язык, когда уверены, что текст проверен и права
          на него есть.
        </p>
        {LANGS.map(([k, name]) => (
          <label className="checkbox" key={k}>
            <input
              type="checkbox"
              checked={langs.includes(k)}
              onChange={(e) =>
                setLangs(
                  e.target.checked
                    ? [...langs, k]
                    : langs.filter((x) => x !== k),
                )
              }
            />
            <span>{name}</span>
          </label>
        ))}
        <button
          className="button small"
          onClick={async () => {
            await api("admin/bank-langs", { langs });
            setMsg("Сохранено.");
            await load();
          }}
        >
          Сохранить языки
        </button>
      </div>
      <div className="form-card">
        <h3>Загрузить файл с вопросами</h3>
        <p className="muted">
          Файл с вопросами (JSON) загружается частями, это занимает до минуты.
          Повторная загрузка того же файла обновляет вопросы, не дублируя их.
        </p>
        <input
          type="file"
          accept="application/json,.json"
          disabled={busy}
          onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])}
          aria-label="Файл с вопросами"
        />
        {progress && <p>{progress}</p>}
      </div>
      {msg && <p role="status">{msg}</p>}
    </section>
  );
}
