-- Rewrites alert, next step, milestone and weekly summary text stored before the plain wording.
-- New rows already use it. Chat history stays as it was written. updated_at is kept.

UPDATE alerts SET updated_at = updated_at,
  title = 'Your recent results are moving down',
  message = 'Your recent results are lower than before. A small step this week helps.'
WHERE dedupe_key = 'early_warning:academic';

UPDATE alerts SET updated_at = updated_at,
  title = 'Your attendance is lower this semester',
  message = CONCAT('Attendance this semester: ', JSON_UNQUOTE(JSON_EXTRACT(payload, '$.attendance_pct')), '%. That is ', ABS(JSON_EXTRACT(payload, '$.delta')), ' points lower than last semester.')
WHERE dedupe_key = 'early_warning:attendance_drop' AND JSON_EXTRACT(payload, '$.attendance_pct') IS NOT NULL AND JSON_EXTRACT(payload, '$.delta') IS NOT NULL;

UPDATE alerts SET updated_at = updated_at,
  title = 'Your job readiness is moving down',
  message = 'It has moved down in recent updates.'
WHERE dedupe_key = 'early_warning:career';

UPDATE alerts SET updated_at = updated_at,
  title = 'Your grades and attendance need attention',
  message = CONCAT('Needs attention now: the biggest factor is ',
    CASE COALESCE(JSON_UNQUOTE(JSON_EXTRACT(payload, '$.top_features[0].feature')), '')
      WHEN 'attendance_pct' THEN 'attendance'
      WHEN 'avg_internal_pct' THEN 'internal marks'
      WHEN 'assignment_completion_pct' THEN 'assignments'
      WHEN 'lab_avg_pct' THEN 'lab work'
      WHEN 'sgpa' THEN 'SGPA'
      WHEN 'cgpa' THEN 'CGPA'
      WHEN 'engagement' THEN 'engagement'
      WHEN 'attendance_delta' THEN 'a change in attendance'
      WHEN 'internal_delta' THEN 'a change in internal marks'
      WHEN 'sgpa_delta' THEN 'a change in SGPA'
      ELSE 'your recent results'
    END, '.')
WHERE dedupe_key = 'attention:risk';

UPDATE alerts SET updated_at = updated_at,
  message = CONCAT('Attendance this semester: ', JSON_UNQUOTE(JSON_EXTRACT(payload, '$.attendance_pct')), '%. Your target is ', JSON_UNQUOTE(JSON_EXTRACT(payload, '$.target')), '%. Attending each class this week moves you closer.')
WHERE dedupe_key = 'attention:attendance' AND JSON_EXTRACT(payload, '$.attendance_pct') IS NOT NULL AND JSON_EXTRACT(payload, '$.target') IS NOT NULL;

UPDATE alerts SET updated_at = updated_at,
  title = 'Your study and skills are moving at different speeds',
  message = CASE
    WHEN message LIKE 'Academic results are improving%' THEN 'Your grades and attendance are going up. Your job readiness is going down.'
    WHEN message LIKE 'Academic results are declining%' THEN 'Your job readiness is going up. Your grades and attendance are going down.'
    ELSE REPLACE(REPLACE(REPLACE(message, 'Academic composite is ', 'Study score: '), ' and career readiness is ', '. Job readiness: '), '-point gap.', '-point difference.')
  END
WHERE dedupe_key = 'divergence';
UPDATE alerts SET updated_at = updated_at, message = REPLACE(message, ', a ', '. That is a ')
WHERE dedupe_key = 'divergence' AND message LIKE 'Study score: %';

UPDATE alerts SET updated_at = updated_at,
  message = CONCAT('Internal marks: ', JSON_UNQUOTE(JSON_EXTRACT(payload, '$.pct')), '%. A little review time here helps most.')
WHERE dedupe_key = 'lowest_subject' AND JSON_EXTRACT(payload, '$.pct') IS NOT NULL;

UPDATE actions a JOIN skill_catalogue s ON s.id = a.skill_id SET a.updated_at = a.updated_at,
  a.title = CONCAT('Take the ', s.name, ' skill quiz'),
  a.detail = REPLACE(REPLACE(a.detail, 'Required at ', 'Your job goal needs '), 'An assessment sets', 'A quiz sets')
WHERE a.dedupe_key LIKE 'assess:%';
UPDATE actions a JOIN skill_catalogue s ON s.id = a.skill_id SET a.updated_at = a.updated_at, a.title = CONCAT('Build your ', s.name, ' skill')
WHERE a.dedupe_key LIKE 'gap:%';
UPDATE actions a JOIN skill_catalogue s ON s.id = a.skill_id SET a.updated_at = a.updated_at, a.title = CONCAT('Retake the ', s.name, ' skill quiz')
WHERE a.dedupe_key LIKE 'pending:%';
UPDATE actions SET updated_at = updated_at, detail = REPLACE(detail, 'Currently ', 'Attendance this semester: ')
WHERE dedupe_key LIKE 'attendance:%';
UPDATE actions SET updated_at = updated_at, detail = REPLACE(detail, 'Internals average ', 'Internal marks: ')
WHERE dedupe_key LIKE 'subject:%';
UPDATE actions SET updated_at = updated_at, detail = 'This keeps your grades and attendance up to date.'
WHERE dedupe_key LIKE 'missing:%';
UPDATE actions SET updated_at = updated_at, detail = REPLACE(detail, 'count toward readiness.', 'count toward your job readiness.')
WHERE dedupe_key LIKE 'evidence:%';

UPDATE milestones m JOIN skill_catalogue s ON s.id = m.skill_id SET m.updated_at = m.updated_at, m.title = CONCAT('Build your ', s.name, ' skill')
WHERE m.kind = 'skill_gap';

-- Longer phrases first, so a shorter one never cuts into them. (?-i) keeps the match case-sensitive.
UPDATE lyra_summaries SET summary_text = REGEXP_REPLACE(summary_text, '(?-i)Skill gaps moved', 'Needed skills at target moved') WHERE section = 'skill_gap';
UPDATE lyra_summaries SET summary_text = REPLACE(summary_text, '% of required skills at target', '%') WHERE section = 'skill_gap';
UPDATE lyra_summaries SET summary_text = REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(summary_text,
  'one assessment for a skill without a recent result', 'one skill quiz you have not taken lately'),
  'the required skill with the largest gap', 'the skill with the most room to grow'),
  'the readiness area with the most room to grow', 'the area with the most room to grow'),
  'the subject with the lowest internals', 'your lowest subject'),
  'Lab performance', 'Lab work');
UPDATE lyra_summaries SET summary_text = REGEXP_REPLACE(REGEXP_REPLACE(summary_text, '(?-i)(Career readiness|Readiness)( score)?', 'Job readiness'), '(?-i)(career readiness|readiness score)', 'job readiness');
UPDATE lyra_summaries SET summary_text = REPLACE(REPLACE(summary_text, 'Job Job readiness', 'Job readiness'), 'job job readiness', 'job readiness');
UPDATE lyra_summaries SET summary_text = REGEXP_REPLACE(REGEXP_REPLACE(REGEXP_REPLACE(summary_text, '(?-i)\\ban assessment\\b', 'a skill quiz'), '(?-i)\\bassessments\\b', 'skill quizzes'), '(?-i)\\bassessment\\b', 'skill quiz');
UPDATE lyra_summaries SET summary_text = REGEXP_REPLACE(REGEXP_REPLACE(summary_text, '(?-i)\\bAssessments\\b', 'Skill quizzes'), '(?-i)\\bAssessment\\b', 'Skill quiz');
UPDATE lyra_summaries SET summary_text = REGEXP_REPLACE(REGEXP_REPLACE(REGEXP_REPLACE(summary_text, 'skill gaps', 'skills to build'), 'skill gap', 'skill to build'), 'proficiency', 'level');
