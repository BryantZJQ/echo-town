import { DatabaseSync } from 'node:sqlite'
import { type Game, newGame } from '../engine/game'
import type { GameResult } from '../engine/world'

export class Conflict extends Error {}
export class GameStore {
  private db: DatabaseSync
  constructor(path: string) {
    this.db = new DatabaseSync(path)
    this.db.exec(`PRAGMA journal_mode=WAL;
      PRAGMA busy_timeout=3000;
      CREATE TABLE IF NOT EXISTS games (
        id TEXT PRIMARY KEY, revision INTEGER NOT NULL, state TEXT NOT NULL,
        updated TEXT NOT NULL, last_key TEXT, last_action TEXT, last_result TEXT
      );`)
  }
  load(id: string) {
    const row = this.db.prepare('SELECT state FROM games WHERE id=?').get(id)
    return row ? (JSON.parse(row.state as string) as Game) : undefined
  }
  create(id: string) {
    this.db
      .prepare('INSERT OR IGNORE INTO games(id,revision,state,updated) VALUES (?,0,?,?)')
      .run(id, JSON.stringify(newGame(id)), new Date().toISOString())
    return this.load(id)!
  }
  replay(id: string, key: string, body: string): GameResult | undefined {
    const row = this.db
      .prepare('SELECT last_action,last_result FROM games WHERE id=? AND last_key=?')
      .get(id, key)
    if (!row) return
    if (row.last_action !== body) throw new Conflict()
    return JSON.parse(row.last_result as string)
  }
  /** Compare and swap. Persist the response with the turn so a lost response can safely be retried. */
  save(game: Game, key: string, body: string, result: GameResult) {
    const r = this.db
      .prepare(
        'UPDATE games SET revision=?,state=?,updated=?,last_key=?,last_action=?,last_result=? WHERE id=? AND revision=?',
      )
      .run(
        game.revision,
        JSON.stringify(game),
        new Date().toISOString(),
        key,
        body,
        JSON.stringify(result),
        game.id,
        game.revision - 1,
      )
    if (r.changes !== 1) throw new Conflict()
  }
  erase(id: string) {
    this.db.prepare('DELETE FROM games WHERE id=?').run(id)
  }
  close() {
    this.db.close()
  }
}
