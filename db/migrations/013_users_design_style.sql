-- The visual style a user picks in Settings > Appearance. On screen: x Classic, y Modern, z Minimal.
-- Light and dark stay separate, in students.theme.
ALTER TABLE users
  ADD COLUMN design_style ENUM('x','y','z') NOT NULL DEFAULT 'z' AFTER password_hash;
