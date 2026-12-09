-- Question banks, attempts and answers.

-- 30 questions per skill: 10 at each difficulty (1, 2, 3). Shared across roles.
-- answer_key: MCQ -> {"correct": "<option id>"}
--             short_answer -> {"keywords": [...], "required": [...], "rubric": [...], "pass_fraction": 0.6}
CREATE TABLE assessments (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  skill_id    INT UNSIGNED NOT NULL,
  role_id     INT UNSIGNED NULL,
  difficulty  TINYINT UNSIGNED NOT NULL,
  type        ENUM('mcq','short_answer') NOT NULL,
  question    TEXT         NOT NULL,
  options     JSON         NULL,
  answer_key  JSON         NOT NULL,
  explanation TEXT         NULL,
  bank_ref    VARCHAR(40)  NOT NULL,
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_assessments_bank_ref (bank_ref),
  KEY ix_assessments_skill_difficulty (skill_id, difficulty),
  KEY ix_assessments_role (role_id),
  CONSTRAINT fk_assessments_skill FOREIGN KEY (skill_id) REFERENCES skill_catalogue (id) ON DELETE CASCADE,
  CONSTRAINT fk_assessments_role  FOREIGN KEY (role_id)  REFERENCES target_roles (id)    ON DELETE SET NULL,
  CONSTRAINT ck_assessments_difficulty CHECK (difficulty BETWEEN 1 AND 3),
  CONSTRAINT ck_assessments_mcq_options CHECK (type <> 'mcq' OR options IS NOT NULL)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- status:
--   pending      "Take it later" placeholder. Never scored, never started.
--   in_progress  session running.
--   completed    scored; the latest completed row per skill drives gap and readiness.
--   abandoned    saved for history, never affects scores.
CREATE TABLE assessment_attempts (
  id                  INT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id          INT UNSIGNED NOT NULL,
  skill_id            INT UNSIGNED NOT NULL,
  role_id             INT UNSIGNED NULL,
  status              ENUM('in_progress','completed','abandoned','pending') NOT NULL,
  starting_difficulty TINYINT UNSIGNED NULL,
  current_difficulty  TINYINT UNSIGNED NULL,
  question_count      TINYINT UNSIGNED NOT NULL DEFAULT 0,
  estimated_level     DECIMAL(5,2) NULL,
  score               DECIMAL(5,2) NULL,
  started_at          DATETIME     NULL,
  finished_at         DATETIME     NULL,
  created_at          DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_assessment_attempts_student_skill (student_id, skill_id, status, finished_at),
  KEY ix_assessment_attempts_skill (skill_id),
  CONSTRAINT fk_assessment_attempts_student FOREIGN KEY (student_id) REFERENCES students (id)        ON DELETE CASCADE,
  CONSTRAINT fk_assessment_attempts_skill   FOREIGN KEY (skill_id)   REFERENCES skill_catalogue (id) ON DELETE RESTRICT,
  CONSTRAINT fk_assessment_attempts_role    FOREIGN KEY (role_id)    REFERENCES target_roles (id)    ON DELETE SET NULL,
  CONSTRAINT ck_assessment_attempts_estimate CHECK (estimated_level IS NULL OR estimated_level BETWEEN 0 AND 100),
  CONSTRAINT ck_assessment_attempts_score    CHECK (score IS NULL OR score BETWEEN 0 AND 100)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

ALTER TABLE student_skills
  ADD CONSTRAINT fk_student_skills_last_attempt
  FOREIGN KEY (last_attempt_id) REFERENCES assessment_attempts (id) ON DELETE SET NULL;

CREATE TABLE assessment_answers (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  attempt_id     INT UNSIGNED NOT NULL,
  question_id    INT UNSIGNED NOT NULL,
  sequence_no    TINYINT UNSIGNED NOT NULL,
  difficulty     TINYINT UNSIGNED NOT NULL,
  response       TEXT         NULL,
  correct        TINYINT(1)   NOT NULL,
  score_fraction DECIMAL(4,3) NOT NULL DEFAULT 0,
  grading_detail JSON         NULL,
  estimate_after DECIMAL(5,2) NOT NULL,
  answered_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_assessment_answers_attempt_seq (attempt_id, sequence_no),
  KEY ix_assessment_answers_question (question_id),
  CONSTRAINT fk_assessment_answers_attempt  FOREIGN KEY (attempt_id)  REFERENCES assessment_attempts (id) ON DELETE CASCADE,
  CONSTRAINT fk_assessment_answers_question FOREIGN KEY (question_id) REFERENCES assessments (id)         ON DELETE RESTRICT,
  CONSTRAINT ck_assessment_answers_fraction CHECK (score_fraction BETWEEN 0 AND 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
