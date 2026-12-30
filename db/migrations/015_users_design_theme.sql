-- The design choice is now called a theme: X, Y or Z. Light and dark stay separate, in students.theme.
ALTER TABLE users
  RENAME COLUMN design_style TO design_theme;
