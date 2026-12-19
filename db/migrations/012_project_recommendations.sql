-- Reviewed hands-on projects per skill, and the projects each student plans, starts or completes.
-- project_catalogue is owned by db/seeds/project_catalogue.csv. Entries are retired with
-- is_active = 0, never deleted, so a student's project list keeps its reference.

CREATE TABLE project_catalogue (
  id               INT UNSIGNED NOT NULL AUTO_INCREMENT,
  title            VARCHAR(160) NOT NULL,
  source           VARCHAR(120) NOT NULL, -- shown beside the link to the brief
  summary          VARCHAR(400) NOT NULL,
  level            ENUM('beginner','intermediate','advanced') NOT NULL,
  estimated_hours  SMALLINT UNSIGNED NOT NULL,
  url              VARCHAR(500) NULL,
  licence_note     VARCHAR(255) NOT NULL,
  last_verified_at DATETIME     NOT NULL,
  is_active        TINYINT(1)   NOT NULL DEFAULT 1,
  created_at       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_project_catalogue_entry (source, title),
  CONSTRAINT ck_project_catalogue_url   CHECK (url IS NULL OR url LIKE 'https://%'),
  CONSTRAINT ck_project_catalogue_hours CHECK (estimated_hours > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- weight: how much of the project practises the skill. Used for order and for evidence.
CREATE TABLE project_catalogue_skills (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  project_id INT UNSIGNED NOT NULL,
  skill_id   INT UNSIGNED NOT NULL,
  weight     DECIMAL(3,2) NOT NULL,
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_project_catalogue_skills (project_id, skill_id),
  KEY ix_project_catalogue_skills_skill (skill_id),
  CONSTRAINT fk_project_catalogue_skills_project FOREIGN KEY (project_id) REFERENCES project_catalogue (id) ON DELETE CASCADE,
  CONSTRAINT fk_project_catalogue_skills_skill   FOREIGN KEY (skill_id)   REFERENCES skill_catalogue (id)   ON DELETE RESTRICT,
  CONSTRAINT ck_project_catalogue_skills_weight CHECK (weight > 0 AND weight <= 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- A row is either a catalogue project (project_id) or the student's own (custom_title), never both.
CREATE TABLE student_projects (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id   INT UNSIGNED NOT NULL,
  project_id   INT UNSIGNED NULL,
  custom_title VARCHAR(160) NULL,
  status       ENUM('planned','in_progress','completed') NOT NULL DEFAULT 'planned',
  evidence_url VARCHAR(500) NULL,
  completed_at DATETIME     NULL,
  created_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_student_projects_project (student_id, project_id),
  KEY ix_student_projects_status (student_id, status),
  KEY ix_student_projects_catalogue (project_id),
  CONSTRAINT fk_student_projects_student FOREIGN KEY (student_id) REFERENCES students (id)          ON DELETE CASCADE,
  CONSTRAINT fk_student_projects_project FOREIGN KEY (project_id) REFERENCES project_catalogue (id) ON DELETE RESTRICT,
  CONSTRAINT ck_student_projects_kind      CHECK ((project_id IS NULL) <> (custom_title IS NULL)),
  CONSTRAINT ck_student_projects_completed CHECK ((status = 'completed') = (completed_at IS NOT NULL))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE student_project_skills (
  id                 INT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_project_id INT UNSIGNED NOT NULL,
  skill_id           INT UNSIGNED NOT NULL,
  evidence_weight    DECIMAL(3,2) NOT NULL,
  created_at         DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_student_project_skills (student_project_id, skill_id),
  KEY ix_student_project_skills_skill (skill_id),
  CONSTRAINT fk_student_project_skills_project FOREIGN KEY (student_project_id) REFERENCES student_projects (id) ON DELETE CASCADE,
  CONSTRAINT fk_student_project_skills_skill   FOREIGN KEY (skill_id)           REFERENCES skill_catalogue (id)  ON DELETE RESTRICT,
  CONSTRAINT ck_student_project_skills_weight CHECK (evidence_weight > 0 AND evidence_weight <= 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Hides a project from a student's recommendations. Never affects their own project list.
CREATE TABLE student_project_dismissals (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id INT UNSIGNED NOT NULL,
  project_id INT UNSIGNED NOT NULL,
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_student_project_dismissals (student_id, project_id),
  KEY ix_student_project_dismissals_project (project_id),
  CONSTRAINT fk_student_project_dismissals_student FOREIGN KEY (student_id) REFERENCES students (id)          ON DELETE CASCADE,
  CONSTRAINT fk_student_project_dismissals_project FOREIGN KEY (project_id) REFERENCES project_catalogue (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
