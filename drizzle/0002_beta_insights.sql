CREATE TABLE IF NOT EXISTS analytics_visitors (
 id TEXT PRIMARY KEY, first_seen INTEGER NOT NULL, last_seen INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS analytics_sessions (
 id TEXT PRIMARY KEY, visitor_id TEXT NOT NULL REFERENCES analytics_visitors(id),
 started_at INTEGER NOT NULL, last_seen INTEGER NOT NULL,
 source TEXT NOT NULL, campaign TEXT NOT NULL, device TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS analytics_sessions_visitor ON analytics_sessions(visitor_id);
CREATE INDEX IF NOT EXISTS analytics_sessions_started ON analytics_sessions(started_at);
CREATE TABLE IF NOT EXISTS analytics_events (
 id TEXT PRIMARY KEY, session_id TEXT NOT NULL REFERENCES analytics_sessions(id),
 occurred_at INTEGER NOT NULL, event TEXT NOT NULL, mode TEXT NOT NULL, details TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS analytics_events_time ON analytics_events(occurred_at,event);
CREATE INDEX IF NOT EXISTS analytics_events_session ON analytics_events(session_id,occurred_at);
CREATE TABLE IF NOT EXISTS feedback (
 id TEXT PRIMARY KEY, created_at INTEGER NOT NULL, category TEXT NOT NULL,
 message TEXT NOT NULL, reply_email TEXT, session_id TEXT
);
CREATE TABLE IF NOT EXISTS feedback_delivery (
 feedback_id TEXT PRIMARY KEY REFERENCES feedback(id), status TEXT NOT NULL,
 attempts INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS admin_audit (
 id TEXT PRIMARY KEY, occurred_at INTEGER NOT NULL, admin_id TEXT NOT NULL, action TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS feedback_created ON feedback(created_at);
CREATE INDEX IF NOT EXISTS admin_audit_time ON admin_audit(occurred_at);
