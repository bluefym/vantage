'use strict';

// The words students see for internal names. The two apps keep theirs in shared/labels.js and
// shared/format.js; a client test checks that the status words match.

const STATUS = { risk: 'Needs attention now', watch: 'Needs attention soon', clear: 'On track', on_track: 'On track' };

const FACTORS = {
  attendance_pct: 'attendance',
  avg_internal_pct: 'internal marks',
  assignment_completion_pct: 'assignments',
  lab_avg_pct: 'lab work',
  sgpa: 'SGPA',
  cgpa: 'CGPA',
  engagement: 'engagement',
  attendance_delta: 'a change in attendance',
  internal_delta: 'a change in internal marks',
  sgpa_delta: 'a change in SGPA',
};

module.exports = { STATUS, factorName: (k) => FACTORS[k] || 'your recent results' };
