-- Academic records, dated snapshots and import jobs.

CREATE TABLE import_jobs (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id     INT UNSIGNED NOT NULL,
  original_name  VARCHAR(255) NOT NULL,
  file_type      ENUM('csv','xlsx') NOT NULL,
  status         ENUM('uploaded','mapped','validated','confirmed','failed','cancelled') NOT NULL DEFAULT 'uploaded',
  column_mapping JSON         NULL,
  preview_rows   JSON         NULL,
  errors         JSON         NULL,
  row_count      INT UNSIGNED NOT NULL DEFAULT 0,
  valid_count    INT UNSIGNED NOT NULL DEFAULT 0,
  error_count    INT UNSIGNED NOT NULL DEFAULT 0,
  created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  confirmed_at   DATETIME     NULL,
  PRIMARY KEY (id),
  KEY ix_import_jobs_student (student_id, created_at),
  CONSTRAINT fk_import_jobs_student FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- One row per measured value. record_type decides which columns are meaningful:
--   attendance       value = percentage (0-100), subject optional (NULL = overall)
--   internal_mark    value / max_value, subject required
--   assignment       value / max_value, subject required, details.completed (bool)
--   lab              value / max_value, subject required
--   semester_result  sgpa and cgpa (0-10)
--   engagement       value = 0-100 index
CREATE TABLE academic_records (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id    INT UNSIGNED NOT NULL,
  record_type   ENUM('attendance','internal_mark','assignment','lab','semester_result','engagement') NOT NULL,
  semester      TINYINT UNSIGNED NOT NULL,
  subject       VARCHAR(120) NULL,
  title         VARCHAR(160) NULL,
  value         DECIMAL(6,2) NULL,
  max_value     DECIMAL(6,2) NULL,
  sgpa          DECIMAL(4,2) NULL,
  cgpa          DECIMAL(4,2) NULL,
  details       JSON         NULL,
  recorded_on   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  import_job_id INT UNSIGNED NULL,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_academic_records_student (student_id, record_type, semester),
  KEY ix_academic_records_import (import_job_id),
  CONSTRAINT fk_academic_records_student FOREIGN KEY (student_id)    REFERENCES students (id)    ON DELETE CASCADE,
  CONSTRAINT fk_academic_records_import  FOREIGN KEY (import_job_id) REFERENCES import_jobs (id) ON DELETE SET NULL,
  CONSTRAINT ck_academic_records_semester CHECK (semester BETWEEN 1 AND 12),
  CONSTRAINT ck_academic_records_value    CHECK (value IS NULL OR value >= 0),
  CONSTRAINT ck_academic_records_max      CHECK (max_value IS NULL OR max_value > 0),
  CONSTRAINT ck_academic_records_ratio    CHECK (value IS NULL OR max_value IS NULL OR value <= max_value),
  CONSTRAINT ck_academic_records_sgpa     CHECK (sgpa IS NULL OR sgpa BETWEEN 0 AND 10),
  CONSTRAINT ck_academic_records_cgpa     CHECK (cgpa IS NULL OR cgpa BETWEEN 0 AND 10)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Dated aggregate of a student's academic state, saved on update. Feeds trends and the ML service.
CREATE TABLE academic_snapshots (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id    INT UNSIGNED NOT NULL,
  semester      TINYINT UNSIGNED NULL,
  features      JSON         NOT NULL,
  risk_score    DECIMAL(5,4) NULL,
  risk_label    ENUM('clear','watch','risk') NULL,
  top_features  JSON         NULL,
  model_version VARCHAR(40)  NULL,
  taken_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_academic_snapshots_student (student_id, taken_at),
  CONSTRAINT fk_academic_snapshots_student FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
