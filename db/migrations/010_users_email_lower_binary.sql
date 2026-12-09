-- The original email check compared under the table's case-insensitive collation, so
-- 'Alice@Example.com' = LOWER('Alice@Example.com') was true and mixed case got through.
-- Compare the bytes instead.

ALTER TABLE users DROP CHECK ck_users_email_lower;
ALTER TABLE users ADD CONSTRAINT ck_users_email_lower CHECK (CAST(email AS BINARY) = CAST(LOWER(email) AS BINARY));
