'use strict';

// Tunable numbers in one place. The readiness and risk rules here are mirrored in
// ml/service/rules.py and synthetic/labels.py; change all three together.

module.exports = {
  auth: {
    accessTokenTtl: '15m',
    refreshTokenDays: 14,
    lockout: { maxFailures: 5, windowMinutes: 15, lockMinutes: 15 },
    passwordResetMinutes: 30,
    bcryptRounds: 12,
  },

  levels: {
    // Proficiency (0-100) a student must reach to meet a required level.
    target: { beginner: 40, intermediate: 65, advanced: 85 },
    // Proficiency -> displayed level.
    fromProficiency(p) {
      if (p >= 85) return 'advanced';
      if (p >= 65) return 'intermediate';
      return 'beginner';
    },
  },

  readiness: {
    weights: { coverage: 0.3, assessments: 0.3, projects: 0.15, certifications: 0.1, internships: 0.15 },
    saturation: { projects: 3, certifications: 2, internships: 1 },
    coreShare: 0.95, // core component is scaled to 95 points
    extraMax: 5, // extra skills add at most 5 points
    extraTopN: 3, // only the best three extra skills count
    labels: { onTrack: 70, watch: 45 },
  },

  risk: {
    // Points-based rule used for synthetic labels and as the fallback when no model is available.
    labels: { risk: 4, watch: 2 },
    maxPoints: 8,
  },

  trend: {
    window: 4, // snapshots used for slope
    slope: 1.5, // points per snapshot on a 0-100 composite
  },

  signals: {
    divergenceGap: 30, // |academic composite - readiness| that counts as divergence
    lowestSubjectBelow: 60, // lowest-subject signal shown when below this percentage
    attentionAttendanceMargin: 0, // attendance below target triggers attention
  },

  assessments: {
    minQuestions: 5,
    maxQuestions: 10,
    stabiliseMargin: 3, // max estimate change over last three answers for early stop
    defaultStartDifficulty: 2,
    difficultyCentre: { 1: 30, 2: 55, 3: 80 },
    passFraction: 0.5, // score_fraction at or above this counts as correct for difficulty steps
  },

  lyra: {
    debounceMs: 2000,
    words: { short: 80, detailed: 180 },
    chatQuietMs: process.env.NODE_ENV === 'test' ? 1000 : 60000, // cards and summaries wait this long after chat activity
    chatHistoryTurns: 6, // each message sent to the model makes the reply slower
    summaryWeeksInChat: 8,
    warningExpiryDays: 30,
    lockDays: 30,
  },
};
