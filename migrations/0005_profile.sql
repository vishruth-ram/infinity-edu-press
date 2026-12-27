-- What the student said when starting out, used to recommend chapters.
CREATE TABLE profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  track TEXT NOT NULL CHECK (track IN ('main', 'advanced', 'both')),
  confidence TEXT NOT NULL, -- JSON: area id to 1, 2 or 3
  updated_at TEXT NOT NULL
);
