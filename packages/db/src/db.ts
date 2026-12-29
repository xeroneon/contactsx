import Database from 'better-sqlite3'
import { SCHEMA_SQL } from './schema.ts'

export type Db = Database.Database

/** Open the SQLite database with the pragmas every ContactsX process expects. */
export function openDatabase(path: string): Db {
  const db = new Database(path)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  db.pragma('busy_timeout = 5000')
  return db
}

/** Apply the idempotent boot DDL. Safe on every startup and against existing rows. */
export function bootstrap(db: Db): void {
  for (const sql of SCHEMA_SQL) db.exec(sql)
  // Additive column migrations (new DBs already get these from SCHEMA_SQL).
  ensureColumn(db, 'contacts', 'deleted_at', 'INTEGER')
  ensureColumn(db, 'users', 'feed_token', 'TEXT')
  ensureColumn(db, 'contacts', 'gender', "TEXT NOT NULL DEFAULT ''")
  ensureColumn(db, 'contacts', 'phonetic_given_name', "TEXT NOT NULL DEFAULT ''")
  ensureColumn(db, 'contacts', 'phonetic_middle_name', "TEXT NOT NULL DEFAULT ''")
  ensureColumn(db, 'contacts', 'phonetic_family_name', "TEXT NOT NULL DEFAULT ''")
  ensureColumn(db, 'contacts', 'use_count', 'INTEGER NOT NULL DEFAULT 0')
  ensureColumn(db, 'contacts', 'last_used_at', 'INTEGER')
  ensureColumn(db, 'labels', 'shared', 'INTEGER NOT NULL DEFAULT 0')
  db.exec('CREATE INDEX IF NOT EXISTS idx_contacts_user_deleted ON contacts(user_id, deleted_at)')
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_feed_token ON users(feed_token)')
}

export function ensureColumn(db: Db, table: string, column: string, definition: string): void {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>
  if (!columns.some((col) => col.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`)
  }
}
