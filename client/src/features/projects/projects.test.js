import { createElement as h } from 'react';
import { renderToStaticMarkup as html } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import { FocusSkillCard } from '@/components/app/FocusSkillCard';
import { ProjectCard } from '@/components/app/ProjectCard';
import { customProjectSchema } from '@/lib/validation/schemas';
import { mockRequest, resetMockStore } from '@/mocks/handler';
import { SkillProjects } from './SkillProjects';

const project = (over) => ({ id: 1, title: 'Project A', source: 'Source A', summary: 'Build a thing.', level: 'beginner', estimated_hours: 1, url: 'https://a.example/brief?x=1', skills: [{ skill_id: 4, name: 'SQL' }], status: null, ...over });
const skill = { skill_id: 4, name: 'SQL', assessed: true, current_level: 'beginner', target_level: 'intermediate', proficiency: 40, target_proficiency: 65, gap: 25 };

describe('project card', () => {
  it('shows level, hours, skills and the source, and opens the catalogue address unchanged', () => {
    const out = html(h(ProjectCard, { project: project(), onDismiss: () => {} }));
    for (const t of ['Project A', 'Build a thing.', 'Beginner', 'About 1 hour<', 'SQL', 'on Source A', 'Start', 'Mark completed', 'Dismiss']) expect(out).toContain(t);
    expect(out).toContain('href="https://a.example/brief?x=1" target="_blank" rel="noopener noreferrer"');
  });
  it('names its status in text, and offers nothing once completed', () => {
    const out = html(h(ProjectCard, { project: project({ status: 'completed' }) }));
    expect(out).toContain('Completed');
    expect(out).not.toContain('<button');
  });
});

describe('skill section', () => {
  const group = (n, over) => ({ skill, projects: Array.from({ length: n }, (_, i) => project({ id: i + 1, title: `Project ${i + 1}` })), tracked: [], reviewed_count: n, ...over });
  it('shows five projects and a Show more button', () => {
    const out = html(h(SkillProjects, { group: group(6) }));
    expect(out.match(/<article/g)).toHaveLength(5);
    expect(out).toContain('Show more');
    expect(html(h(SkillProjects, { group: group(5) }))).not.toContain('Show more');
  });
  it('lists started projects separately, and says when none are reviewed', () => {
    expect(html(h(SkillProjects, { group: group(0, { tracked: [project({ status: 'in_progress' })], reviewed_count: 1 }) }))).toContain('In progress and completed');
    expect(html(h(SkillProjects, { group: group(0) }))).toContain('No reviewed projects yet');
  });
});

it('a focus card says how far there is to go in words', () => {
  const out = html(h(FocusSkillCard, { skill }));
  for (const t of ['SQL', 'Beginner (40)', 'Intermediate (65)', '25 points to go', 'See projects']) expect(out).toContain(t);
});

it('the custom form needs a title, a skill, a web link and a weight of 0.5 or less', () => {
  const ok = { custom_title: 'Mine', evidence_url: '', skill_ids: [4], evidence_weight: '0.5', status: 'planned' };
  const bad = (over) => customProjectSchema.safeParse({ ...ok, ...over }).success;
  expect(bad({})).toBe(true);
  for (const over of [{ custom_title: ' ' }, { skill_ids: [] }, { evidence_weight: '0.6' }, { evidence_url: 'javascript:alert(1)' }, { evidence_url: 'nope' }]) expect(bad(over)).toBe(false);
});

describe('mock mode', () => {
  beforeEach(async () => {
    resetMockStore();
    await mockRequest('POST', '/career/role', { role_id: 1 });
  });
  it('completing a project adds evidence, and deleting it takes the evidence away', async () => {
    const before = (await mockRequest('GET', '/career/overview')).readiness;
    const { skills } = await mockRequest('GET', '/project-recommendations');
    const group = skills.find((g) => g.projects.length);
    const { project: mine } = await mockRequest('POST', '/student-projects', { project_id: group.projects[0].id, status: 'completed' });
    const after = (await mockRequest('GET', '/career/overview')).readiness;
    expect(after.project_evidence.points).toBeGreaterThan(0);
    expect(after.score).toBeGreaterThan(before.score);
    await mockRequest('DELETE', `/student-projects/${mine.id}`);
    expect((await mockRequest('GET', '/career/overview')).readiness.score).toBe(before.score);
  });
  it('refuses a custom weight above the cap', async () => {
    const { skills } = await mockRequest('GET', '/project-recommendations');
    await expect(mockRequest('POST', '/student-projects', { custom_title: 'X', skill_ids: [skills[0].skill.skill_id], evidence_weight: 0.6 })).rejects.toThrow(/0.5/);
  });
});
