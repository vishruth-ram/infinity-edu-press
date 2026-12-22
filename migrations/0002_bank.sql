-- Questions synced from Google Drive. Rows are never deleted, only marked inactive, so that
-- old attempts can still show the question a student answered.
CREATE TABLE bank_questions (
  id TEXT PRIMARY KEY,
  chapter TEXT NOT NULL,
  level INTEGER NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('single', 'multiple', 'numerical')),
  text TEXT NOT NULL,
  options TEXT,
  answer TEXT NOT NULL,
  solution TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX bank_questions_pool ON bank_questions (active, chapter, level);

-- Which copy of each chapter was last read.
CREATE TABLE bank_files (
  chapter TEXT PRIMARY KEY,
  file_id TEXT NOT NULL,
  version TEXT NOT NULL
);
