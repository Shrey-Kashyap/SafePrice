CREATE TABLE IF NOT EXISTS export_claims (user_id TEXT NOT NULL, request_id TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(user_id, request_id), UNIQUE(user_id));
