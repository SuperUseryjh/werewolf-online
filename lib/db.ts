import Database from 'better-sqlite3';
import { join } from 'path';

// Define the database file path
const dbPath = join(process.cwd(), 'werewolf.db');
const db = new Database(dbPath);

// Initialize database schema
export function initDb() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS games (
      id TEXT PRIMARY KEY,
      join_code TEXT UNIQUE,
      status TEXT, -- 'waiting', 'playing', 'finished'
      phase TEXT, -- 'night', 'day'
      step TEXT, -- 'wolves', 'seer', 'doctor', 'discussion', 'voting'
      winner TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS players (
      id TEXT PRIMARY KEY,
      game_id TEXT,
      socket_id TEXT,
      name TEXT,
      role TEXT,
      is_alive INTEGER DEFAULT 1,
      is_host INTEGER DEFAULT 0,
      joined_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(game_id) REFERENCES games(id)
    );

    CREATE TABLE IF NOT EXISTS game_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      game_id TEXT,
      message TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(game_id) REFERENCES games(id)
    );

    CREATE TABLE IF NOT EXISTS chat_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      game_id TEXT,
      player_id TEXT,
      player_name TEXT,
      message TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(game_id) REFERENCES games(id)
    );
  `);
}

export default db;
