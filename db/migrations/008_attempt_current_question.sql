-- The question currently served in an in-progress attempt, so answers can be checked
-- against what was actually asked and a session can be resumed.

ALTER TABLE assessment_attempts
  ADD COLUMN current_question_id INT UNSIGNED NULL AFTER current_difficulty,
  ADD COLUMN stop_reason VARCHAR(20) NULL AFTER score,
  ADD CONSTRAINT fk_assessment_attempts_current_question
    FOREIGN KEY (current_question_id) REFERENCES assessments (id) ON DELETE SET NULL;
