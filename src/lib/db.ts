import { supabaseRootCa } from "./certificates/supabase-root-2021";
import { AsyncLocalStorage } from "node:async_hooks";
import { createHash, randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Pool, type PoolClient } from "pg";
import { contactOnly, databaseUrl, demoMode } from "./deployment";
import { DEMO } from "./demo";
import { hashPassword } from "./password";
import { postgresSchema } from "./postgres-schema";
import { publicRecords } from "./public-content";
import { sqliteSchema } from "./sqlite-schema";
import { cardFor, parseSeedStaff } from "./seed-staff";

export type Row = Record<string, any>;
let sqlite: DatabaseSync | undefined;
let pool: Pool | undefined;
const context = new AsyncLocalStorage<{ client?: PoolClient; local?: true }>();
let localQueue = Promise.resolve();
function localDb() {
  if (!sqlite) {
    const path =
      contactOnly || demoMode
        ? ":memory:"
        : resolve(process.env.DATABASE_PATH || "./data/motion-drive.sqlite");
    if (!contactOnly && !demoMode)
      mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    sqlite = new DatabaseSync(path);
    sqlite.exec(sqliteSchema);
    const slotColumns = sqlite.prepare("PRAGMA table_info(slots)").all() as {
      name: string;
      notnull: number;
    }[];
    if (slotColumns.some((c) => c.name === "instructor_id" && c.notnull)) {
      sqlite.exec(`PRAGMA foreign_keys=OFF;
      BEGIN;
      CREATE TABLE slots_nullable(id TEXT PRIMARY KEY,instructor_id TEXT REFERENCES users(id),city TEXT NOT NULL,start TEXT NOT NULL,end TEXT NOT NULL,available INTEGER NOT NULL DEFAULT 1,UNIQUE(instructor_id,start));
      INSERT INTO slots_nullable SELECT * FROM slots;
      DROP TABLE slots;
      ALTER TABLE slots_nullable RENAME TO slots;
      COMMIT;
      PRAGMA foreign_keys=ON;`);
    }
    // Phone sign-in: email becomes optional, phone unique, operator-issued temporary passwords.
    const userColumns = sqlite.prepare("PRAGMA table_info(users)").all() as {
      name: string;
    }[];
    if (!userColumns.some((c) => c.name === "phone")) {
      sqlite.exec(`PRAGMA foreign_keys=OFF;
      BEGIN;
      CREATE TABLE users_phone(id TEXT PRIMARY KEY,email TEXT UNIQUE,name TEXT NOT NULL,password TEXT NOT NULL,role TEXT NOT NULL DEFAULT 'student',locale TEXT NOT NULL DEFAULT 'ru',phone TEXT,must_change_password INTEGER NOT NULL DEFAULT 0);
      INSERT INTO users_phone(id,email,name,password,role,locale) SELECT id,email,name,password,role,locale FROM users;
      DROP TABLE users;
      ALTER TABLE users_phone RENAME TO users;
      COMMIT;
      PRAGMA foreign_keys=ON;`);
    }
    // Later additions, applied after any table rebuild above.
    const have = (
      sqlite.prepare("PRAGMA table_info(users)").all() as { name: string }[]
    ).map((c) => c.name);
    for (const [name, ddl] of [
      ["gender", "TEXT"],
      ["birth_year", "INTEGER"],
      ["active", "INTEGER NOT NULL DEFAULT 1"],
      ["lesson_rate", "INTEGER"],
      ["personal_id", "TEXT"],
      ["pay_method", "TEXT"],
      ["started", "TEXT"],
      ["username", "TEXT"],
      ["instructor_id", "TEXT"],
    ])
      if (!have.includes(name))
        sqlite.exec(`ALTER TABLE users ADD COLUMN ${name} ${ddl}`);
    const bookingColumns = sqlite
      .prepare("PRAGMA table_info(bookings)")
      .all() as { name: string }[];
    if (!bookingColumns.some((c) => c.name === "series_id"))
      sqlite.exec("ALTER TABLE bookings ADD COLUMN series_id TEXT");
    for (const [name, ddl] of [
      ["conducted_at", "TEXT"],
      ["accepted_at", "TEXT"],
      ["accepted_by", "TEXT"],
      ["pay_amount", "INTEGER"],
      ["lesson_kind", "TEXT"],
      ["package_id", "TEXT"],
    ])
      if (!bookingColumns.some((c) => c.name === name))
        sqlite.exec(`ALTER TABLE bookings ADD COLUMN ${name} ${ddl}`);
    if (!bookingColumns.some((c) => c.name === "package_title"))
      sqlite.exec(
        "ALTER TABLE bookings ADD COLUMN package_title TEXT NOT NULL DEFAULT ''",
      );
    for (const [table, col, ddl] of [
      ["expenses", "method", "TEXT NOT NULL DEFAULT 'cash'"],
      ["expenses", "person", "TEXT"],
      ["payouts", "method", "TEXT NOT NULL DEFAULT 'cash'"],
      ["charges", "kind", "TEXT NOT NULL DEFAULT 'other'"],
      ["charges", "booking_id", "TEXT"],
      ["theory_enrollments", "group_id", "TEXT"],
      ["attempts", "mode", "TEXT NOT NULL DEFAULT 'exam'"],
      ["results", "mode", "TEXT NOT NULL DEFAULT 'exam'"],
    ] as const) {
      const have = sqlite.prepare(`PRAGMA table_info(${table})`).all() as {
        name: string;
      }[];
      if (!have.some((c) => c.name === col))
        sqlite.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${ddl}`);
    }
    const slotNow = sqlite.prepare("PRAGMA table_info(slots)").all() as {
      name: string;
    }[];
    if (!slotNow.some((c) => c.name === "kind"))
      sqlite.exec(
        "ALTER TABLE slots ADD COLUMN kind TEXT NOT NULL DEFAULT 'any'",
      );
    // a group lesson (theory) takes up to 35 students on one slot: the old one-booking-per-slot index goes
    if (!slotNow.some((c) => c.name === "capacity"))
      sqlite.exec(
        "ALTER TABLE slots ADD COLUMN capacity INTEGER NOT NULL DEFAULT 1",
      );
    sqlite.exec("DROP INDEX IF EXISTS occupied_slot");
    sqlite.exec(
      "CREATE UNIQUE INDEX IF NOT EXISTS users_phone ON users(phone) WHERE phone IS NOT NULL; CREATE UNIQUE INDEX IF NOT EXISTS users_username ON users(lower(username)) WHERE username IS NOT NULL; CREATE INDEX IF NOT EXISTS bookings_series ON bookings(series_id);",
    );
    const columns = sqlite.prepare("PRAGMA table_info(messages)").all() as {
      name: string;
    }[];
    if (!columns.some((c) => c.name === "guest_id"))
      sqlite.exec("ALTER TABLE messages ADD COLUMN guest_id TEXT");
    if (!columns.some((c) => c.name === "admin_reply"))
      sqlite.exec(
        "ALTER TABLE messages ADD COLUMN admin_reply TEXT NOT NULL DEFAULT ''",
      );
    if (demoMode) seedDemo(sqlite);
    for (const s of parseSeedStaff(process.env.SEED_STAFF))
      if (!sqlite.prepare("SELECT 1 FROM users WHERE phone=?").get(s.phone))
        sqlite
          .prepare(
            "INSERT INTO users(id,phone,name,password,role,locale,must_change_password) VALUES(?,?,?,?,?,'ru',1)",
          )
          .run(
            randomUUID(),
            s.phone,
            s.name,
            hashPassword(randomUUID() + randomUUID()),
            s.role,
          );
  }
  return sqlite;
}
// Demo only: sample accounts, a two-week timetable in both branches and one
// pending course, so every screen shows something real straight away.
function seedDemo(d: DatabaseSync) {
  const user = d.prepare(
    "INSERT INTO users(id,email,phone,name,password,role,locale) VALUES(?,?,?,?,?,?,'ru')",
  );
  const hash = hashPassword(DEMO.password);
  user.run(
    "demo-admin",
    DEMO.adminEmail,
    null,
    "Демо Админ",
    hashPassword(DEMO.adminPassword),
    "admin",
  );
  user.run(
    "demo-operator",
    null,
    DEMO.operatorPhone,
    "Демо Оператор",
    hash,
    "operator",
  );
  user.run(
    "demo-student",
    null,
    DEMO.studentPhone,
    "Демо Ученик",
    hash,
    "student",
  );
  const slot = d.prepare(
    "INSERT INTO slots(id,instructor_id,city,start,end,available) VALUES(?,NULL,?,?,?,1)",
  );
  const first: string[] = [];
  for (let day = 1; day <= 14; day++) {
    // Georgia is UTC+4 all year; skip Sundays there
    const local = new Date(Date.now() + 4 * 3600000 + day * 86400000);
    if (local.getUTCDay() === 0) continue;
    for (const city of ["akhalkalaki", "ninotsminda"])
      for (let h = 10; h < 18; h++) {
        const start = Date.UTC(
          local.getUTCFullYear(),
          local.getUTCMonth(),
          local.getUTCDate(),
          h - 4,
        );
        const id = randomUUID();
        slot.run(
          id,
          city,
          new Date(start).toISOString(),
          new Date(start + 3600000).toISOString(),
        );
        if (city === "akhalkalaki" && h === 10 && first.length < 4)
          first.push(id);
      }
  }
  const booking = d.prepare(
    "INSERT INTO bookings(id,user_id,city,program,gearbox,slot_id,name,contact,note,series_id,package_title) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
  );
  const series = randomUUID();
  for (const slotId of first)
    booking.run(
      randomUUID(),
      "demo-student",
      "akhalkalaki",
      "practice",
      "manual",
      slotId,
      "Демо Ученик",
      DEMO.studentPhone,
      "",
      series,
      "Вождение по городу · механика · 4×60 · 4 × 70 ₾ = 280 ₾",
    );
}
function poolConfig() {
  const url = new URL(databaseUrl);
  const local =
    ["localhost", "127.0.0.1", "::1"].includes(url.hostname) ||
    url.searchParams.get("sslmode") === "disable";
  // The ssl option below decides about TLS; URL flags would silently override it.
  url.searchParams.delete("sslmode");
  url.searchParams.delete("channel_binding");
  const supabase = /(^|\.)supabase\.(co|com)$/.test(url.hostname);
  return {
    connectionString: url.toString(),
    max: 3,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 15000,
    // Supabase signs with its own root; every other host (Neon, ...) uses public CAs.
    ssl: local
      ? false
      : supabase
        ? { rejectUnauthorized: true, ca: supabaseRootCa }
        : { rejectUnauthorized: true },
  };
}
function getPool() {
  if (!databaseUrl) throw Error("Database is not configured");
  return (pool ||= new Pool(poolConfig()));
}
// First start on a fresh database: create the tables, then the first administrator
// from BOOTSTRAP_ADMIN_EMAIL / BOOTSTRAP_ADMIN_PASSWORD (set them in Vercel, delete after).
// Idempotent; guarded by a transaction-level lock so parallel cold starts do not collide.
let schemaReady: Promise<void> | undefined;
async function bootstrapAdmin(client: PoolClient) {
  const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  if (!email || !password) return;
  if (password.length < 12) {
    console.error(
      "BOOTSTRAP_ADMIN_PASSWORD needs 12+ characters; no admin created",
    );
    return;
  }
  if (
    (
      await client.query(
        "SELECT 1 FROM motion_drive.users WHERE role='admin' LIMIT 1",
      )
    ).rowCount
  )
    return;
  await client.query(
    "INSERT INTO motion_drive.users(id,email,name,password,role,locale) VALUES($1,$2,'Motion Drive',$3,'admin','ru') ON CONFLICT (email) DO NOTHING",
    [randomUUID(), email, hashPassword(password)],
  );
  await client.query(
    "INSERT INTO motion_drive.audit(actor,action) VALUES('bootstrap','admin:create')",
  );
}
/**
 * Recovery of the owner's access. If ADMIN_RESET_PASSWORD (12+ characters) is set in the host's settings and
 * there is exactly one administrator, his password becomes that value, he is asked to change it at the next
 * sign-in, and he can also sign in by the name "owner". Done once per value (a marker is kept), so a later
 * password of his own is never overwritten. Needs access to the host's settings, so it is the owner's door.
 */
async function resetAdmin(client: PoolClient) {
  const password = process.env.ADMIN_RESET_PASSWORD;
  if (!password || password.length < 12) return;
  const marker =
    "adminreset:" +
    createHash("sha256").update(password).digest("hex").slice(0, 16);
  if (
    (
      await client.query("SELECT 1 FROM motion_drive.records WHERE id=$1", [
        marker,
      ])
    ).rowCount
  )
    return;
  // the account made from BOOTSTRAP_ADMIN_EMAIL; otherwise the only administrator there is
  const bootEmail = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
  let admins = bootEmail
    ? await client.query(
        "SELECT id,username FROM motion_drive.users WHERE role='admin' AND lower(email)=$1",
        [bootEmail],
      )
    : { rowCount: 0, rows: [] as any[] };
  if (admins.rowCount !== 1)
    admins = await client.query(
      "SELECT id,username FROM motion_drive.users WHERE role='admin'",
    );
  if (admins.rowCount !== 1) return;
  const a = admins.rows[0];
  await client.query(
    "UPDATE motion_drive.users SET password=$1,must_change_password=1 WHERE id=$2",
    [hashPassword(password), a.id],
  );
  if (!a.username)
    await client.query(
      "UPDATE motion_drive.users SET username='owner' WHERE id=$1 AND NOT EXISTS (SELECT 1 FROM motion_drive.users WHERE lower(username)='owner')",
      [a.id],
    );
  await client.query("DELETE FROM motion_drive.sessions WHERE user_id=$1", [
    a.id,
  ]);
  await client.query(
    "INSERT INTO motion_drive.records(id,kind,data) VALUES($1,'adminreset','{}')",
    [marker],
  );
  await client.query(
    "INSERT INTO motion_drive.audit(actor,action) VALUES('bootstrap','admin:reset-password')",
  );
}
/** One-time removal of exam questions listed in BANK_REMOVE_IDS (numbers separated by commas); runs once per list. */
async function removeBankQuestions(client: PoolClient) {
  const raw = process.env.BANK_REMOVE_IDS;
  if (!raw) return;
  const ids = [...new Set(raw.split(/[\s,;]+/).filter((x) => /^\d{1,5}$/.test(x)))];
  if (!ids.length || ids.length > 400) return;
  const marker =
    "bankremove:" +
    createHash("sha256").update(ids.join(",")).digest("hex").slice(0, 16);
  const done = await client.query(
    "SELECT data FROM motion_drive.records WHERE id=$1",
    [marker],
  );
  if (done.rowCount) {
    console.log(
      "[bank-remove] already applied",
      JSON.stringify(done.rows[0].data),
    );
    return;
  }
  const r = await client.query(
    "DELETE FROM motion_drive.records WHERE kind='bank' AND id=ANY($1::text[])",
    [ids.map((i) => "bank:" + i)],
  );
  await client.query(
    "INSERT INTO motion_drive.records(id,kind,data) VALUES($1,'adminreset',$2)",
    [marker, JSON.stringify({ requested: ids.length, removed: r.rowCount })],
  );
  const left = await client.query(
    "SELECT count(*)::int AS n FROM motion_drive.records WHERE kind='bank'",
  );
  console.log("[bank-remove] removed", r.rowCount, "left", left.rows[0].n);
  await client.query(
    "INSERT INTO motion_drive.audit(actor,action,after_value) VALUES('bootstrap','bank:remove',$1)",
    [JSON.stringify({ ids, removed: r.rowCount })],
  );
}
/** Accounts listed in SEED_STAFF; nobody knows their password until an administrator sets one. */
async function seedStaff(client: PoolClient) {
  const taken = async (username: string, except?: string) =>
    !!(
      await client.query(
        "SELECT 1 FROM motion_drive.users WHERE lower(username)=$1 AND ($2::text IS NULL OR id<>$2)",
        [username, except || null],
      )
    ).rowCount;
  for (const s of parseSeedStaff(process.env.SEED_STAFF)) {
    const found = await client.query(
      "SELECT id,username FROM motion_drive.users WHERE ($1::text IS NOT NULL AND phone=$1) OR lower(username)=$2",
      [s.phone, s.username],
    );
    if (found.rowCount) {
      // an account made earlier by phone gets its name-based login
      const row = found.rows[0];
      if (!row.username && !(await taken(s.username)))
        await client.query(
          "UPDATE motion_drive.users SET username=$1 WHERE id=$2",
          [s.username, row.id],
        );
      continue;
    }
    const id = randomUUID();
    await client.query(
      "INSERT INTO motion_drive.users(id,phone,username,name,password,role,locale,must_change_password,started) VALUES($1,$2,$3,$4,$5,$6,'ru',1,$7)",
      [
        id,
        s.phone,
        s.username,
        s.name,
        hashPassword(randomUUID() + randomUUID()),
        s.role,
        // pay rules of the role count from the month the person starts (Georgian time)
        new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 7),
      ],
    );
    // the person's card on the public team page is tied to the account
    const stored = await client.query(
      "SELECT id,data FROM motion_drive.records WHERE kind='instructors'",
    );
    const known = new Map(stored.rows.map((r) => [r.id, JSON.parse(r.data)]));
    const cards = (publicRecords.instructors || []).map((c) => ({
      ...c,
      ...(known.get(c.id) || {}),
    }));
    const link = cardFor(s, cards, id);
    if (link)
      await client.query(
        "INSERT INTO motion_drive.records(id,kind,data) VALUES($1,'instructors',$2) ON CONFLICT(id) DO UPDATE SET data=excluded.data,updated=CURRENT_TIMESTAMP",
        [link.id, JSON.stringify(link.data)],
      );
    await client.query(
      "INSERT INTO motion_drive.audit(actor,action,after_value) VALUES('seed','staff:create',$1)",
      [JSON.stringify({ role: s.role })],
    );
  }
}
export function ensureSchema() {
  if (!databaseUrl) return Promise.resolve();
  return (schemaReady ||= (async () => {
    const client = await getPool().connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT pg_advisory_xact_lock(727274)");
      await client.query("CREATE SCHEMA IF NOT EXISTS motion_drive");
      await client.query(
        "CREATE TABLE IF NOT EXISTS motion_drive.meta(key TEXT PRIMARY KEY, value TEXT NOT NULL)",
      );
      const version = createHash("sha256").update(postgresSchema).digest("hex");
      const known = await client.query(
        "SELECT value FROM motion_drive.meta WHERE key='schema'",
      );
      if (known.rows[0]?.value !== version) {
        await client.query(postgresSchema);
        await client.query(
          "INSERT INTO motion_drive.meta(key,value) VALUES('schema',$1) ON CONFLICT (key) DO UPDATE SET value=excluded.value",
          [version],
        );
      }
      await bootstrapAdmin(client);
      await resetAdmin(client);
      await removeBankQuestions(client);
      await seedStaff(client);
      await client.query("COMMIT");
    } catch (error) {
      try {
        await client.query("ROLLBACK");
      } catch {}
      throw error;
    } finally {
      client.release();
    }
  })().catch((error) => {
    schemaReady = undefined;
    throw error;
  }));
}
// Every table of the private schema, read from the schema itself so a new table can never be forgotten
// (an unprefixed name would be looked up in "public" and fail with "relation does not exist").
const tables = new Set(
  [
    ...postgresSchema.matchAll(
      /CREATE TABLE IF NOT EXISTS motion_drive\.([a-z_]+)/g,
    ),
  ].map((m) => m[1] as string),
);
// Queries are internal literals; values always travel as separate bound parameters.
export function postgresQuery(sql: string) {
  let index = 0;
  return (
    sql
      .replace(
        /date\('now','start of month'\)/g,
        "to_char(date_trunc('month',now()), 'YYYY-MM-DD')",
      )
      .replace(/date\('now'\)/g, "to_char(now(), 'YYYY-MM-DD')")
      .replace(/\bend(?=\s*[<>=,)]|\s+TEXT)/g, '"end"')
      .replace(
        /\b(?:FROM|JOIN|INTO|UPDATE|DELETE FROM)\s+([a-z_]+)/gi,
        (match, table) =>
          tables.has(table)
            ? match.slice(0, -table.length) + "motion_drive." + table
            : match,
      )
      // PostgreSQL cannot guess the type of a bare parameter in "? IS NULL".
      .replace(
        /\?(\s+IS\s+NULL)?/g,
        (_m, isNull) => "$" + ++index + (isNull ? "::text" + isNull : ""),
      )
  );
}
async function query(sql: string, args: any[] = []) {
  if (databaseUrl) {
    if (!context.getStore()?.client) await ensureSchema();
    const client = context.getStore()?.client || getPool();
    const result = await client.query(postgresQuery(sql), args);
    return { rows: result.rows as Row[], changes: result.rowCount || 0 };
  }
  const execute = () => {
    const statement = localDb().prepare(sql.replace(/ FOR UPDATE/g, ""));
    if (/^\s*(SELECT|WITH|PRAGMA)/i.test(sql) || /RETURNING/i.test(sql)) {
      const rows = statement.all(...args) as Row[];
      return { rows, changes: rows.length };
    }
    const result = statement.run(...args);
    return { rows: [] as Row[], changes: Number(result.changes) };
  };
  if (context.getStore()?.local) return execute();
  let release!: () => void;
  const previous = localQueue;
  localQueue = new Promise((r) => {
    release = r;
  });
  await previous;
  try {
    return execute();
  } finally {
    release();
  }
}
export const all = async (sql: string, ...args: any[]) =>
  (await query(sql, args)).rows;
export const one = async (sql: string, ...args: any[]) =>
  (await all(sql, ...args))[0];
export const db = {
  prepare: (sql: string) => ({
    run: async (...args: any[]) => query(sql, args),
  }),
};
export async function transaction<T>(work: () => Promise<T>): Promise<T> {
  if (context.getStore()) return work();
  if (databaseUrl) {
    await ensureSchema();
    const client = await getPool().connect();
    try {
      await client.query("BEGIN");
      const result = await context.run({ client }, work);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }
  let release!: () => void;
  const previous = localQueue;
  localQueue = new Promise((r) => {
    release = r;
  });
  await previous;
  const local = localDb();
  local.exec("BEGIN IMMEDIATE");
  try {
    const result = await context.run({ local: true }, work);
    local.exec("COMMIT");
    return result;
  } catch (error) {
    local.exec("ROLLBACK");
    throw error;
  } finally {
    release();
  }
}
export async function records(kind: string): Promise<Row[]> {
  const defaults = publicRecords[kind] || [];
  if (contactOnly) return defaults;
  const rows = await all(
    "SELECT * FROM records WHERE kind=? ORDER BY updated DESC",
    kind,
  );
  const merged = new Map(defaults.map((r) => [r.id, r]));
  for (const r of rows) merged.set(r.id, { id: r.id, ...JSON.parse(r.data) });
  return [...merged.values()];
}
export async function saveRecord(
  kind: string,
  id: string,
  data: Row,
  actor: string,
) {
  return transaction(async () => {
    const before = await one(
      "SELECT data FROM records WHERE id=? AND kind=?",
      id,
      kind,
    );
    await db
      .prepare(
        "INSERT INTO records(id,kind,data) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data,updated=CURRENT_TIMESTAMP",
      )
      .run(id, kind, JSON.stringify(data));
    await db
      .prepare(
        "INSERT INTO audit(actor,action,before_value,after_value) VALUES(?,?,?,?)",
      )
      .run(actor, kind + ":" + id, before?.data || null, JSON.stringify(data));
  });
}
export async function limit(key: string, max: number, seconds = 60) {
  const now = Date.now();
  const row = await one(
    "INSERT INTO limits(key,count,reset) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN limits.reset<? THEN 1 ELSE limits.count+1 END,reset=CASE WHEN limits.reset<? THEN excluded.reset ELSE limits.reset END RETURNING count",
    key,
    now + seconds * 1000,
    now,
    now,
  );
  return row.count <= max;
}
