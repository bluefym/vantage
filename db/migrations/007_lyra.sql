-- Lyra: chat history, cached suggestions, weekly summaries and abuse warnings.

CREATE TABLE lyra_messages (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id INT UNSIGNED NOT NULL,
  role       ENUM('student','lyra') NOT NULL,
  content    TEXT         NOT NULL,
  moderation ENUM('none','mild','warned') NOT NULL DEFAULT 'none',
  generated_offline TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_lyra_messages_student (student_id, created_at),
  CONSTRAINT fk_lyra_messages_student FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Latest suggestion per section, cached by a SHA-256 of the section's inputs.
CREATE TABLE lyra_suggestions (
  id                INT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id        INT UNSIGNED NOT NULL,
  section           ENUM('attendance','internal_marks','assignments','lab_performance','semester_results','skill_gap','assessments','career_readiness') NOT NULL,
  input_hash        CHAR(64)     NOT NULL,
  suggestion_text   TEXT         NOT NULL,
  cited_numbers     JSON         NULL,
  next_step         JSON         NULL,
  data_missing      TINYINT(1)   NOT NULL DEFAULT 0,
  generated_offline TINYINT(1)   NOT NULL DEFAULT 0,
  generated_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_lyra_suggestions_student_section (student_id, section),
  CONSTRAINT fk_lyra_suggestions_student FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE lyra_summaries (
  id                  INT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id          INT UNSIGNED NOT NULL,
  section             ENUM('attendance','internal_marks','assignments','lab_performance','semester_results','skill_gap','assessments','career_readiness') NOT NULL,
  week_start          DATETIME     NOT NULL,
  summary_text        TEXT         NOT NULL,
  has_changes         TINYINT(1)   NOT NULL DEFAULT 1,
  source_snapshot_ids JSON         NULL,
  generated_offline   TINYINT(1)   NOT NULL DEFAULT 0,
  generated_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at          DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_lyra_summaries_student_section_week (student_id, section, week_start),
  KEY ix_lyra_summaries_student_week (student_id, week_start),
  CONSTRAINT fk_lyra_summaries_student FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Abuse warnings. level 3 sets chat_disabled_until = created_at + 30 days.
-- A warning counts toward the next level until expires_at (30 days after it was issued).
CREATE TABLE lyra_warnings (
  id                  INT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id          INT UNSIGNED NOT NULL,
  level               TINYINT UNSIGNED NOT NULL,
  reason_category     ENUM('slur','sexual_insult','threat','sustained_abuse') NOT NULL,
  expires_at          DATETIME     NOT NULL,
  chat_disabled_until DATETIME     NULL,
  created_at          DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_lyra_warnings_student (student_id, created_at),
  CONSTRAINT fk_lyra_warnings_student FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE CASCADE,
  CONSTRAINT ck_lyra_warnings_level CHECK (level BETWEEN 1 AND 3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
