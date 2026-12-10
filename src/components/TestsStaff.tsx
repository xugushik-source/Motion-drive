"use client";
import { useEffect, useState } from "react";
import { api } from "./Site";
import { StatsView } from "./PracticeTests";
import { TOPIC_NAMES, topicName } from "../lib/topics";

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
      <SchoolPanel />
      <HomeworkPanel students={students} />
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
            {s.hw ? ` · невыполненных заданий: ${s.hw}` : ""}
            {s.lastExam
              ? ` · последний экзамен ${s.lastExam.score}/${s.lastExam.total} (${s.lastExam.passed ? "сдан" : "не сдан"})`
              : ""}
          </p>
          {s.weak.length > 0 && (
            <p>
              <b>Слабо:</b>{" "}
              {s.weak.map((c: string) => topicName(c, "ru")).join("; ")}
            </p>
          )}
          {s.strong.length > 0 && (
            <p>
              <b>Сильно:</b>{" "}
              {s.strong.map((c: string) => topicName(c, "ru")).join("; ")}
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
      <StatsView
        data={{
          stats: data.stats,
          note: null,
          missedQ: data.missedQ,
          bankTotal: data.bankTotal,
          insights: data.insights,
        }}
        lang="ru"
      />
      {data.homework?.length > 0 && (
        <>
          <h3>Домашние задания ученика</h3>
          <ul className="plain-list">
            {data.homework.map((h: Item) => (
              <li key={h.id}>
                {h.title} · {h.count} вопросов:{" "}
                {h.done ? `выполнено ${h.score}/${h.total}` : "не выполнено"}
              </li>
            ))}
          </ul>
        </>
      )}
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

/** "10-20, 25, 30" → ["10", …, "20", "25", "30"] */
function parseNumbers(text: string): string[] {
  const out = new Set<string>();
  for (const part of text.split(/[\s,;]+/).filter(Boolean)) {
    const m = part.match(/^(\d{1,4})(?:-(\d{1,4}))?$/);
    if (!m) continue;
    const a = Number(m[1]);
    const b = m[2] ? Number(m[2]) : a;
    for (
      let n = Math.min(a, b);
      n <= Math.max(a, b) && n - Math.min(a, b) < 200;
      n++
    )
      out.add(String(n));
  }
  return [...out];
}
const mmss = (sec: number) =>
  `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;

/** For the owners: the whole school in the tests. */
function SchoolPanel() {
  const [d, setD] = useState<Item | null>(null);
  useEffect(() => {
    api("exam/school", {})
      .then(setD)
      .catch(() => {});
  }, []);
  if (!d || !d.attempts) return null;
  return (
    <section className="form-card school-panel">
      <h3>Вся школа: тесты</h3>
      <div className="stats-grid">
        <div>
          <span>{d.students}</span>
          <p>учеников проходили тесты</p>
        </div>
        <div>
          <span>{d.active7}</span>
          <p>занимались за 7 дней</p>
        </div>
        <div>
          <span>{d.attempts}</span>
          <p>попыток всего</p>
        </div>
        <div>
          <span>{d.examPassRate === null ? "—" : d.examPassRate + "%"}</span>
          <p>пробных экзаменов сдано ({d.exams})</p>
        </div>
        <div>
          <span>
            {d.homework.done}/{d.homework.given}
          </span>
          <p>заданий выполнено</p>
        </div>
      </div>
      <details>
        <summary>Темы, в которых школа слабее всего</summary>
        <ul className="topic-bars">
          {d.topics.slice(0, 8).map((t: Item) => (
            <li
              key={t.topic}
              className={
                "lv-" + (t.pct < 70 ? "weak" : t.pct >= 85 ? "strong" : "mid")
              }
            >
              <span>
                {topicName(t.topic, "ru")}
                <small> · ответов {t.answered}</small>
              </span>
              <i style={{ width: Math.max(4, t.pct) + "%" }} />
              <b>{t.pct}%</b>
            </li>
          ))}
        </ul>
      </details>
      <details>
        <summary>Вопросы, на которых ошибаются чаще всего</summary>
        <ul className="missed-list">
          {d.hardest.map((q: Item) => (
            <li key={q.id}>
              <b>Билет №{q.id}</b> · {topicName(q.topic, "ru")} · неверно{" "}
              {q.pct}% ({q.wrong} из {q.n})
              <br />
              <span>{q.text}</span>
              {q.answer && (
                <>
                  <br />
                  <small className="success">Верно: {q.answer}</small>
                </>
              )}
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}

/** Homework: the lecturer picks students, themes and the number of questions; the list shows who has done it. */
function HomeworkPanel({ students }: { students: Item[] }) {
  const [list, setList] = useState<Item[]>([]);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [topics, setTopics] = useState<string[]>([]);
  const [count, setCount] = useState(20);
  const [due, setDue] = useState("");
  const [nums, setNums] = useState("");
  const [detail, setDetail] = useState<Item | null>(null);
  const [who, setWho] = useState<string[]>([]);
  const [msg, setMsg] = useState("");
  const load = () =>
    api("exam/hw-list", {})
      .then((r) => setList(r.homework || []))
      .catch(() => {});
  useEffect(() => {
    void load();
  }, []);
  const toggle = (arr: string[], v: string) =>
    arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v];
  async function create() {
    setMsg("");
    try {
      await api("exam/hw-create", {
        title,
        topics,
        count,
        qids: parseNumbers(nums),
        due: due || undefined,
        user_ids: who,
      });
      setOpen(false);
      setTitle("");
      setTopics([]);
      setNums("");
      setWho([]);
      await load();
    } catch (e) {
      setMsg("Ошибка: " + String((e as Error).message));
    }
  }
  return (
    <section className="form-card homework-panel">
      <h3>Домашние задания</h3>
      <p className="muted">
        Выберите учеников, темы и число вопросов. Ученик увидит задание у себя
        на странице тестов, а здесь будет видно, кто выполнил и с каким
        результатом.
      </p>
      {!open && (
        <button className="button small" onClick={() => setOpen(true)}>
          Задать новое задание
        </button>
      )}
      {open && (
        <div className="hw-form">
          <label>
            Название (необязательно)
            <input
              value={title}
              maxLength={120}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Например: Знаки, неделя 1"
            />
          </label>
          <label>
            Сколько вопросов
            <input
              type="number"
              min={5}
              max={100}
              value={count}
              onChange={(e) => setCount(Number(e.target.value) || 20)}
            />
          </label>
          <label>
            Или конкретные вопросы (номера из билетов, например 10-20, 45, 60)
            <input
              value={nums}
              onChange={(e) => setNums(e.target.value)}
              placeholder="Если заполнено, темы и число выше не учитываются"
            />
            {nums && (
              <small className="muted">
                Вопросов в задании: {parseNumbers(nums).length}
              </small>
            )}
          </label>
          <label>
            Срок
            <input
              type="date"
              value={due}
              onChange={(e) => setDue(e.target.value)}
            />
          </label>
          <fieldset>
            <legend>Ученики</legend>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={who.length === students.length && !!students.length}
                onChange={(e) =>
                  setWho(e.target.checked ? students.map((s) => s.id) : [])
                }
              />
              <span>Все</span>
            </label>
            {students.map((s) => (
              <label className="checkbox" key={s.id}>
                <input
                  type="checkbox"
                  checked={who.includes(s.id)}
                  onChange={() => setWho(toggle(who, s.id))}
                />
                <span>{s.name}</span>
              </label>
            ))}
          </fieldset>
          <fieldset>
            <legend>Темы (ничего не отмечено: вопросы из всех тем)</legend>
            {Object.keys(TOPIC_NAMES).map((c) => (
              <label className="checkbox" key={c}>
                <input
                  type="checkbox"
                  checked={topics.includes(c)}
                  onChange={() => setTopics(toggle(topics, c))}
                />
                <span>
                  {Number(c.slice(1))}. {topicName(c, "ru")}
                </span>
              </label>
            ))}
          </fieldset>
          <button
            className="button small"
            disabled={!who.length}
            onClick={create}
          >
            Отправить задание ({who.length})
          </button>{" "}
          <button
            className="button small outline-dark"
            onClick={() => setOpen(false)}
          >
            Отмена
          </button>
          {msg && <p className="error">{msg}</p>}
        </div>
      )}
      {list.map((h) => (
        <article className="hw-item" key={h.id}>
          <b>{h.title}</b> · {h.count} вопросов
          {h.topics?.length
            ? " · " + h.topics.map((c: string) => topicName(c, "ru")).join("; ")
            : " · все темы"}
          {h.due ? ` · срок ${h.due}` : ""}{" "}
          <button
            className="button small outline-dark"
            onClick={async () => {
              if (confirm("Убрать задание?")) {
                await api("exam/hw-remove", { id: h.id });
                await load();
              }
            }}
          >
            Убрать
          </button>
          <ul className="plain-list">
            {h.students.map((st: Item) => (
              <li key={st.id}>
                {st.name}:{" "}
                {st.done ? (
                  <>
                    <span className="success">
                      выполнено {st.score}/{st.total}
                    </span>
                    <span className="muted">
                      {" "}
                      · время {mmss(st.seconds || 0)}
                      {st.tries > 1 ? ` · попыток ${st.tries}` : ""}
                    </span>{" "}
                    <button
                      className="button small outline-dark"
                      onClick={async () =>
                        setDetail({
                          name: st.name,
                          title: h.title,
                          ...(await api("exam/hw-detail", {
                            id: h.id,
                            user_id: st.id,
                          })),
                        })
                      }
                    >
                      По вопросам
                    </button>
                  </>
                ) : (
                  <span className="muted">ещё не выполнено</span>
                )}
              </li>
            ))}
          </ul>
        </article>
      ))}
      {detail && (
        <div className="hw-detail">
          <h4>
            {detail.name}: «{detail.title}» · {detail.score}/{detail.total} ·
            время {mmss(detail.seconds || 0)}
          </h4>
          <table className="hw-table">
            <thead>
              <tr>
                <th>№</th>
                <th>Тема</th>
                <th>Вопрос</th>
                <th>Итог</th>
                <th>Время</th>
              </tr>
            </thead>
            <tbody>
              {detail.questions.map((q: Item) => (
                <tr key={q.id} className={q.ok ? "ok" : "bad"}>
                  <td>{q.id}</td>
                  <td>{topicName(q.topic, "ru")}</td>
                  <td>{q.text}</td>
                  <td>{q.ok ? "верно" : "неверно"}</td>
                  <td>{q.t === null ? "—" : q.t + " с"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <button
            className="button small outline-dark"
            onClick={() => setDetail(null)}
          >
            Закрыть
          </button>
        </div>
      )}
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
  const [replace, setReplace] = useState(false);
  const [rm, setRm] = useState("");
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
      if (
        replace &&
        !confirm(
          "Все прежние вопросы будут удалены и заменены вопросами из файла. Продолжить?",
        )
      ) {
        setBusy(false);
        return;
      }
      if (replace) await api("admin/bank-clear", {});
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
        <label className="checkbox">
          <input
            type="checkbox"
            checked={replace}
            onChange={(e) => setReplace(e.target.checked)}
          />
          <span>Сначала удалить все прежние вопросы (полная замена банка)</span>
        </label>
        <input
          type="file"
          accept="application/json,.json"
          disabled={busy}
          onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])}
          aria-label="Файл с вопросами"
        />
        {progress && <p>{progress}</p>}
      </div>
      <div className="form-card">
        <h3>Удалить вопросы по номерам</h3>
        <p className="muted">
          Номера как в списке (например: 804-811, 813, 816). Остальные вопросы
          остаются. Ученики перестанут видеть эти вопросы сразу.
        </p>
        <textarea
          rows={4}
          value={rm}
          onChange={(e) => setRm(e.target.value)}
          aria-label="Номера вопросов для удаления"
        />
        <p className="muted">К удалению: {parseNumbers(rm).length}</p>
        <button
          className="button small"
          disabled={busy || !parseNumbers(rm).length}
          onClick={async () => {
            const ids = parseNumbers(rm);
            if (!confirm(`Удалить из банка вопросов: ${ids.length}?`)) return;
            setBusy(true);
            try {
              const r = await api("admin/bank-remove", { ids });
              setMsg(`Удалено вопросов: ${r.removed} из ${r.requested}.`);
              setRm("");
              await load();
            } catch (e) {
              setMsg("Ошибка: " + String((e as Error).message));
            } finally {
              setBusy(false);
            }
          }}
        >
          Удалить из банка
        </button>
      </div>
      {msg && <p role="status">{msg}</p>}
    </section>
  );
}
