-- Career side: target skills, current proficiency, evidence and readiness history.

-- Skills a student is working toward beyond their role's requirements.
-- Required skills come from role_requirements and are not copied here;
-- source = 'role_required' is reserved for per-student level overrides.
-- removed_at keeps the row (and its assessment history) when a skill is removed.
CREATE TABLE student_target_skills (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id   INT UNSIGNED NOT NULL,
  skill_id     INT UNSIGNED NOT NULL,
  source       ENUM('role_required','student_added') NOT NULL,
  target_level ENUM('beginner','intermediate','advanced') NOT NULL,
  added_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  removed_at   DATETIME     NULL,
  created_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_student_target_skills (student_id, skill_id, source),
  KEY ix_student_target_skills_skill (skill_id),
  CONSTRAINT fk_student_target_skills_student FOREIGN KEY (student_id) REFERENCES students (id)        ON DELETE CASCADE,
  CONSTRAINT fk_student_target_skills_skill   FOREIGN KEY (skill_id)   REFERENCES skill_catalogue (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Current proficiency per skill, driven by the latest completed assessment attempt.
CREATE TABLE student_skills (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id      INT UNSIGNED NOT NULL,
  skill_id        INT UNSIGNED NOT NULL,
  proficiency     DECIMAL(5,2) NOT NULL,
  level           ENUM('beginner','intermediate','advanced') NOT NULL,
  last_attempt_id INT UNSIGNED NULL,
  created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_student_skills (student_id, skill_id),
  KEY ix_student_skills_skill (skill_id),
  CONSTRAINT fk_student_skills_student FOREIGN KEY (student_id) REFERENCES students (id)        ON DELETE CASCADE,
  CONSTRAINT fk_student_skills_skill   FOREIGN KEY (skill_id)   REFERENCES skill_catalogue (id) ON DELETE RESTRICT,
  CONSTRAINT ck_student_skills_proficiency CHECK (proficiency BETWEEN 0 AND 100)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE projects (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id   INT UNSIGNED NOT NULL,
  title        VARCHAR(160) NOT NULL,
  description  TEXT         NULL,
  url          VARCHAR(500) NULL,
  skill_ids    JSON         NULL,
  started_on   DATETIME     NULL,
  completed_on DATETIME     NULL,
  created_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_projects_student (student_id),
  CONSTRAINT fk_projects_student FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE certifications (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id     INT UNSIGNED NOT NULL,
  name           VARCHAR(160) NOT NULL,
  issuer         VARCHAR(160) NOT NULL,
  skill_id       INT UNSIGNED NULL,
  issued_on      DATETIME     NULL,
  expires_on     DATETIME     NULL,
  credential_url VARCHAR(500) NULL,
  created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_certifications_student (student_id),
  KEY ix_certifications_skill (skill_id),
  CONSTRAINT fk_certifications_student FOREIGN KEY (student_id) REFERENCES students (id)        ON DELETE CASCADE,
  CONSTRAINT fk_certifications_skill   FOREIGN KEY (skill_id)   REFERENCES skill_catalogue (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE internships (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id   INT UNSIGNED NOT NULL,
  organisation VARCHAR(160) NOT NULL,
  role_title   VARCHAR(160) NOT NULL,
  description  TEXT         NULL,
  start_date   DATETIME     NOT NULL,
  end_date     DATETIME     NULL,
  created_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_internships_student (student_id),
  CONSTRAINT fk_internships_student FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE CASCADE,
  CONSTRAINT ck_internships_dates CHECK (end_date IS NULL OR end_date >= start_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Readiness score over time, for the readiness-over-time chart.
CREATE TABLE readiness_snapshots (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id      INT UNSIGNED NOT NULL,
  role_id         INT UNSIGNED NOT NULL,
  readiness_score DECIMAL(5,2) NOT NULL,
  extra_component DECIMAL(5,2) NOT NULL DEFAULT 0,
  components      JSON         NOT NULL,
  model_version   VARCHAR(40)  NULL,
  taken_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_readiness_snapshots_student (student_id, taken_at),
  KEY ix_readiness_snapshots_role (role_id),
  CONSTRAINT fk_readiness_snapshots_student FOREIGN KEY (student_id) REFERENCES students (id)     ON DELETE CASCADE,
  CONSTRAINT fk_readiness_snapshots_role    FOREIGN KEY (role_id)    REFERENCES target_roles (id) ON DELETE RESTRICT,
  CONSTRAINT ck_readiness_snapshots_score CHECK (readiness_score BETWEEN 0 AND 100)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
