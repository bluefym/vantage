-- Skill catalogue, target roles and seeded role requirements.
-- Shared skills (Python, SQL, Linux, ...) have exactly one catalogue row.

CREATE TABLE skill_catalogue (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name           VARCHAR(80)  NOT NULL,
  slug           VARCHAR(80)  NOT NULL,
  category       VARCHAR(40)  NOT NULL,
  description    VARCHAR(255) NULL,
  is_placeholder TINYINT(1)   NOT NULL DEFAULT 0,
  created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_skill_catalogue_name (name),
  UNIQUE KEY uq_skill_catalogue_slug (slug),
  KEY ix_skill_catalogue_category (category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE target_roles (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  slug        VARCHAR(60)  NOT NULL,
  name        VARCHAR(80)  NOT NULL,
  description VARCHAR(500) NULL,
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_target_roles_slug (slug),
  UNIQUE KEY uq_target_roles_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE role_requirements (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  role_id        INT UNSIGNED NOT NULL,
  skill_id       INT UNSIGNED NOT NULL,
  required_level ENUM('beginner','intermediate','advanced') NOT NULL,
  weight         DECIMAL(4,2) NOT NULL DEFAULT 1.00,
  created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_role_requirements_role_skill (role_id, skill_id),
  KEY ix_role_requirements_skill (skill_id),
  CONSTRAINT fk_role_requirements_role  FOREIGN KEY (role_id)  REFERENCES target_roles (id)    ON DELETE CASCADE,
  CONSTRAINT fk_role_requirements_skill FOREIGN KEY (skill_id) REFERENCES skill_catalogue (id) ON DELETE RESTRICT,
  CONSTRAINT ck_role_requirements_weight CHECK (weight > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
