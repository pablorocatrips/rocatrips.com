-- Sessions and activity of the leads panel (worker/admin-login.ts, worker/admin.ts).
CREATE TABLE admin_sessions (
  id TEXT PRIMARY KEY,                -- SHA-256 of the cookie, so a copy of this table opens nothing
  user TEXT NOT NULL,
  login TEXT NOT NULL,                -- fingerprint of the password in use: a new password ends the session
  expires_at INTEGER NOT NULL         -- ms
);
CREATE TABLE admin_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL,
  user TEXT NOT NULL,                 -- '?' = failed sign-in
  action TEXT NOT NULL,
  lead INTEGER,
  ip TEXT NOT NULL DEFAULT ''
);
CREATE INDEX admin_log_at ON admin_log (at);
