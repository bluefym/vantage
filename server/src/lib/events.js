'use strict';

// In-process change notifications. Routes emit after a successful write; the signals
// engine and Lyra's suggestion queue listen. Kept generic so a v2 notifications
// centre can subscribe without touching the routes.

const { EventEmitter } = require('events');

const bus = new EventEmitter();
bus.setMaxListeners(20);

// sections: Lyra section names affected by the change.
function dataChanged(studentId, sections, kind = 'data') {
  bus.emit('data-changed', { studentId, sections: [...new Set(sections)], kind, at: new Date() });
}

const ACADEMIC_SECTIONS = {
  attendance: ['attendance'],
  internal_mark: ['internal_marks'],
  assignment: ['assignments'],
  lab: ['lab_performance'],
  semester_result: ['semester_results'],
  engagement: ['attendance', 'internal_marks'],
};

module.exports = { bus, dataChanged, ACADEMIC_SECTIONS };
