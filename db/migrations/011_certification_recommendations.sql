-- Reviewed courses and certifications per skill, and what each student did with them.
-- certification_catalogue is owned by db/seeds/certification_catalogue.csv. Entries are retired
-- with is_active = 0, never deleted, so a student's learning history keeps its reference.

CREATE TABLE certification_catalogue (
  id               INT UNSIGNED NOT NULL AUTO_INCREMENT,
  skill_id         INT UNSIGNED NOT NULL,
  provider         VARCHAR(120) NOT NULL,
  title            VARCHAR(160) NOT NULL,
  url              VARCHAR(500) NOT NULL,
  pricing          ENUM('free','paid','freemium') NOT NULL,
  price_text       VARCHAR(120) NOT NULL,
  certificate_type ENUM('none','completion','verified','accredited') NOT NULL,
  level            ENUM('beginner','intermediate','advanced') NOT NULL,
  estimated_hours  SMALLINT UNSIGNED NULL, -- NULL when the provider does not state a duration
  last_verified_at DATETIME     NOT NULL,
  is_active        TINYINT(1)   NOT NULL DEFAULT 1,
  created_at       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_certification_catalogue_entry (skill_id, provider, title),
  KEY ix_certification_catalogue_skill (skill_id, is_active),
  CONSTRAINT fk_certification_catalogue_skill FOREIGN KEY (skill_id) REFERENCES skill_catalogue (id) ON DELETE RESTRICT,
  CONSTRAINT ck_certification_catalogue_url   CHECK (url LIKE 'https://%'),
  CONSTRAINT ck_certification_catalogue_hours CHECK (estimated_hours IS NULL OR estimated_hours > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Hides dismissed options and drives the Learning list. Never used for ranking or passed to Lyra.
CREATE TABLE student_recommendation_events (
  id               INT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id       INT UNSIGNED NOT NULL,
  certification_id INT UNSIGNED NOT NULL,
  event            ENUM('viewed','dismissed','enrolled','completed') NOT NULL,
  created_at       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_student_recommendation_events (student_id, certification_id, event),
  KEY ix_student_recommendation_events_certification (certification_id),
  CONSTRAINT fk_student_recommendation_events_student       FOREIGN KEY (student_id)       REFERENCES students (id)                ON DELETE CASCADE,
  CONSTRAINT fk_student_recommendation_events_certification FOREIGN KEY (certification_id) REFERENCES certification_catalogue (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Set when the student adds a completed recommendation, so it can only be added once.
ALTER TABLE certifications
  ADD COLUMN recommendation_id INT UNSIGNED NULL AFTER skill_id,
  ADD UNIQUE KEY uq_certifications_student_recommendation (student_id, recommendation_id),
  ADD KEY ix_certifications_recommendation (recommendation_id),
  ADD CONSTRAINT fk_certifications_recommendation
    FOREIGN KEY (recommendation_id) REFERENCES certification_catalogue (id) ON DELETE RESTRICT;

ALTER TABLE students
  ADD COLUMN recommendations_paid_first TINYINT(1) NOT NULL DEFAULT 0 AFTER lyra_cards_expanded;
