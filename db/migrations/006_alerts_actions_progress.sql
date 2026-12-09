-- Tripwire alerts, priority actions and milestones.
-- Kept generic (type + payload JSON) so a v2 notifications centre can read from them without rework.

CREATE TABLE alerts (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id  INT UNSIGNED NOT NULL,
  type        ENUM('early_warning','attention_warning','divergence','lowest_subject') NOT NULL,
  side        ENUM('academic','career','both') NOT NULL,
  status_tone ENUM('watch','risk','divergence') NOT NULL,
  title       VARCHAR(160) NOT NULL,
  message     VARCHAR(500) NOT NULL,
  payload     JSON         NULL,
  dedupe_key  VARCHAR(120) NOT NULL,
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  resolved_at DATETIME     NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_alerts_student_dedupe (student_id, dedupe_key),
  KEY ix_alerts_student_open (student_id, resolved_at, created_at),
  CONSTRAINT fk_alerts_student FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE actions (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id   INT UNSIGNED NOT NULL,
  source       ENUM('skill_gap','alert','assessment','academic','career_evidence') NOT NULL,
  title        VARCHAR(160) NOT NULL,
  detail       VARCHAR(500) NULL,
  link_path    VARCHAR(200) NULL,
  impact_score DECIMAL(6,2) NOT NULL DEFAULT 0,
  status       ENUM('open','done') NOT NULL DEFAULT 'open',
  alert_id     INT UNSIGNED NULL,
  skill_id     INT UNSIGNED NULL,
  dedupe_key   VARCHAR(120) NOT NULL,
  created_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  completed_at DATETIME     NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_actions_student_dedupe (student_id, dedupe_key),
  KEY ix_actions_student_status (student_id, status, impact_score),
  KEY ix_actions_skill (skill_id),
  CONSTRAINT fk_actions_student FOREIGN KEY (student_id) REFERENCES students (id)        ON DELETE CASCADE,
  CONSTRAINT fk_actions_alert   FOREIGN KEY (alert_id)   REFERENCES alerts (id)          ON DELETE SET NULL,
  CONSTRAINT fk_actions_skill   FOREIGN KEY (skill_id)   REFERENCES skill_catalogue (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Milestones such as "Close your SQL gap".
CREATE TABLE milestones (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id   INT UNSIGNED NOT NULL,
  kind         ENUM('skill_gap','academic','career_evidence') NOT NULL,
  title        VARCHAR(160) NOT NULL,
  skill_id     INT UNSIGNED NULL,
  target_value DECIMAL(6,2) NULL,
  current_value DECIMAL(6,2) NULL,
  status       ENUM('open','completed') NOT NULL DEFAULT 'open',
  dedupe_key   VARCHAR(120) NOT NULL,
  created_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  completed_at DATETIME     NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_milestones_student_dedupe (student_id, dedupe_key),
  KEY ix_milestones_student (student_id, status),
  KEY ix_milestones_skill (skill_id),
  CONSTRAINT fk_milestones_student FOREIGN KEY (student_id) REFERENCES students (id)        ON DELETE CASCADE,
  CONSTRAINT fk_milestones_skill   FOREIGN KEY (skill_id)   REFERENCES skill_catalogue (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
