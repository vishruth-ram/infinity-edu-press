-- Questions now come from the volume banks, which name each question's source.
ALTER TABLE bank_questions ADD COLUMN source TEXT;
ALTER TABLE bank_questions ADD COLUMN source_group TEXT;
ALTER TABLE bank_questions ADD COLUMN volume TEXT;

-- How many questions each volume holds from each source, so listing them reads very little.
CREATE TABLE bank_sources (
  volume TEXT NOT NULL,
  source_group TEXT NOT NULL,
  questions INTEGER NOT NULL,
  PRIMARY KEY (volume, source_group)
);

-- The old chapter-file questions stay for old attempts, but are no longer served.
-- bank_files now remembers volumes instead of chapter files.
UPDATE bank_questions SET active = 0;
DELETE FROM bank_files;
DELETE FROM bank_levels;
