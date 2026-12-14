'use strict';
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const dataDir = path.join(__dirname, '..', 'data');
fs.mkdirSync(dataDir, { recursive: true });

const db = new DatabaseSync(path.join(dataDir, 'leads.db'));
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS leads (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT NOT NULL,
    phone       TEXT NOT NULL,
    email       TEXT NOT NULL,
    service     TEXT NOT NULL CHECK (service IN ('website','automation','training')),
    description TEXT NOT NULL,
    score       INTEGER CHECK (score IS NULL OR (score BETWEEN 1 AND 100)),
    ai_summary  TEXT,
    status      TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','contacted','customer')),
    ip          TEXT,
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_leads_score ON leads (score DESC);
  CREATE INDEX IF NOT EXISTS idx_leads_created ON leads (created_at DESC);
`);

// All queries are parameterized (?) — user input is never concatenated into SQL.
const insertLead = db.prepare(`
  INSERT INTO leads (name, phone, email, service, description, score, ai_summary, ip)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)
`);
const listLeads = db.prepare(`
  SELECT id, name, phone, email, service, description, score, ai_summary, status, created_at
  FROM leads
  ORDER BY (score IS NULL) ASC, score DESC, created_at DESC
  LIMIT ?
`);
const getLead = db.prepare(`
  SELECT id, name, phone, email, service, description, score, ai_summary, status, ip, created_at
  FROM leads WHERE id = ?
`);
const updateStatus = db.prepare(`UPDATE leads SET status = ? WHERE id = ?`);
const countByIpSince = db.prepare(`
  SELECT COUNT(*) AS c FROM leads WHERE ip = ? AND created_at >= datetime('now', ?)
`);

module.exports = {
  createLead({ name, phone, email, service, description, score, aiSummary, ip }) {
    const info = insertLead.run(name, phone, email, service, description, score, aiSummary, ip);
    return Number(info.lastInsertRowid);
  },
  listLeads(limit = 200) {
    return listLeads.all(Math.min(Math.max(limit, 1), 500));
  },
  getLead(id) {
    return getLead.get(id) || null;
  },
  updateStatus(id, status) {
    return updateStatus.run(status, id).changes > 0;
  },
  countByIpLastDay(ip) {
    return countByIpSince.get(ip, '-1 day').c;
  },
};
