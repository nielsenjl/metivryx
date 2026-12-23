-- Free preliminary assessment requests from /contact/.
CREATE TABLE IF NOT EXISTS assessment_requests (
  id TEXT PRIMARY KEY,            -- random id made by the browser; a retry reuses it, so no duplicates
  created_at INTEGER NOT NULL,    -- Unix seconds
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  website TEXT NOT NULL,
  business TEXT,
  goals TEXT,
  ip_hash TEXT,                   -- keyed hash for the hourly limit, cleared after 24 hours; the raw IP is never stored
  notified_at INTEGER             -- when the email alert went out; NULL means still to send
);
CREATE INDEX IF NOT EXISTS idx_requests_created ON assessment_requests (created_at);
CREATE INDEX IF NOT EXISTS idx_requests_ip ON assessment_requests (ip_hash, created_at);
