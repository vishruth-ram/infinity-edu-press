-- Questions synced from Google Drive. Rows are never deleted, only marked inactive, so that
-- old attempts can still show the question a student answered.
CREATE TABLE bank_questions (
  id TEXT PRIMARY KEY,
  chapter TEXT NOT NULL,
  exam TEXT NOT NULL CHECK (exam IN ('main', 'advanced')),
  level INTEGER NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('single', 'multiple', 'numerical', 'matching')),
  text TEXT NOT NULL,
  options TEXT,
  answer TEXT NOT NULL,
  solution TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  pick REAL NOT NULL -- fixed random position, so a random draw reads only the rows it needs
);
CREATE INDEX bank_questions_pool ON bank_questions (active, chapter, level);
CREATE INDEX bank_questions_draw ON bank_questions (active, exam, type, pick);

-- Which levels each chapter has, so listing chapters does not read every question.
CREATE TABLE bank_levels (
  chapter TEXT NOT NULL,
  level INTEGER NOT NULL,
  PRIMARY KEY (chapter, level)
);

-- Which copy of each chapter was last read.
CREATE TABLE bank_files (
  chapter TEXT PRIMARY KEY,
  file_id TEXT NOT NULL,
  version TEXT NOT NULL
);
