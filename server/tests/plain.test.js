'use strict';

const { plain } = require('../src/lyra/plain');

test('internal names in generated text become the words the pages use', () => {
  expect(plain('Career readiness score is 62. Take an assessment to close the skill gap.')).toBe('Job readiness is 62. Take a skill quiz to close the skill to build.');
  expect(plain('Your target role needs SQL proficiency.')).toBe('Your job goal needs SQL level.');
  expect(plain('Assessments are open. See the Project recommendations page.')).toBe('Skill quizzes are open. See the Projects to build page.');
  expect(plain('Attendance this semester: 74%.')).toBe('Attendance this semester: 74%.');
});
