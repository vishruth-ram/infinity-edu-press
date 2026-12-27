-- The bank's own sub-topic name, and the group it belongs to (see shared/subtopics.ts).
ALTER TABLE bank_questions ADD COLUMN subtopic TEXT;
ALTER TABLE bank_questions ADD COLUMN topic TEXT;

-- How many questions each group has at each level, so listing the tree reads very little.
CREATE TABLE bank_topics (
  chapter TEXT NOT NULL,
  topic TEXT NOT NULL,
  level INTEGER NOT NULL,
  questions INTEGER NOT NULL,
  PRIMARY KEY (chapter, topic, level)
);

-- AI questions used each month.
CREATE TABLE ai_usage (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  month TEXT NOT NULL,
  doubts INTEGER NOT NULL DEFAULT 0,
  analyses INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, month)
);

-- What the AI answered, so it can be read again without using another.
CREATE TABLE ai_messages (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  attempt_id TEXT NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
  question_id TEXT, -- NULL for an analysis of the whole test
  question TEXT,
  answer TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX ai_messages_attempt ON ai_messages (attempt_id);
