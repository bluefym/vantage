-- When a student clears their summarised history, the weekly job must not rebuild weeks before that point.

ALTER TABLE students
  ADD COLUMN lyra_summaries_cleared_at DATETIME NULL AFTER lyra_cards_expanded;
