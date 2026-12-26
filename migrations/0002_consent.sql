-- Permission given on the request form: which wording was accepted, and when (Unix seconds).
-- Rows saved before this have neither.
ALTER TABLE assessment_requests ADD COLUMN consent_version TEXT;
ALTER TABLE assessment_requests ADD COLUMN consent_at INTEGER;
