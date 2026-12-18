import { createElement as h } from 'react';
import { renderToStaticMarkup as html } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { RecommendationCard } from '@/components/app/RecommendationCard';
import { GroupedOptions, NoOptions, OptionsGrid, singleKindNote } from './OptionsList';
import { mockRequest, resetMockStore } from '@/mocks/handler';

const item = (over) => ({ id: 1, title: 'Course A', provider: 'Provider A', url: 'https://a.example/course?x=1', pricing: 'free', price_text: 'Free', certificate_type: 'completion', level: 'beginner', estimated_hours: 10, status: null, ...over });
const paid = item({ id: 2, title: 'Course B', provider: 'Provider B', pricing: 'paid', price_text: 'US$45 exam fee' });

describe('recommendation card', () => {
  it('shows the facts and opens the catalogue address, unchanged, in a new tab', () => {
    const out = html(h(RecommendationCard, { item: item() }));
    for (const t of ['Course A', 'on Provider A', 'Free', 'Completion certificate', 'Beginner', 'About 10 hours', 'Mark enrolled', 'Dismiss']) expect(out).toContain(t);
    expect(out).toContain('href="https://a.example/course?x=1" target="_blank" rel="noopener noreferrer"');
  });
  it('shows the price of a paid option, and leaves hours out when the provider states none', () => {
    const out = html(h(RecommendationCard, { item: { ...paid, estimated_hours: null } }));
    expect(out).toContain('Paid');
    expect(out).toContain('US$45 exam fee');
    expect(out).not.toContain('About');
  });
  it('offers completion once enrolled, and no action once completed', () => {
    const enrolled = html(h(RecommendationCard, { item: item({ status: 'enrolled' }) }));
    expect(enrolled).toContain('Mark completed');
    expect(enrolled).not.toContain('Dismiss');
    expect(html(h(RecommendationCard, { item: item({ status: 'completed' }) }))).not.toContain('<button');
  });
});

describe('option lists', () => {
  it('shows free and paid together, free first', () => {
    const out = html(h(OptionsGrid, { items: [item(), paid] }));
    expect(out.indexOf('Course A')).toBeGreaterThan(-1);
    expect(out.indexOf('Course B')).toBeGreaterThan(out.indexOf('Course A'));
    expect(singleKindNote([item(), paid])).toBeNull();
  });
  it('groups into Free and Paid, and follows the paid-first order', () => {
    const order = (items) => [...html(h(GroupedOptions, { items })).matchAll(/aria-label="(Free|Paid) options"/g)].map((m) => m[1]);
    expect(order([item(), paid])).toEqual(['Free', 'Paid']);
    expect(order([paid, item()])).toEqual(['Paid', 'Free']);
  });
  it('says so when only one kind exists', () => {
    expect(singleKindNote([item()])).toMatch(/Only free/);
    expect(singleKindNote([paid])).toMatch(/Only paid/);
  });
  it('shows the empty state when nothing is reviewed', () => {
    const text = html(h(NoOptions)).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    expect(text).toBe('No reviewed options yet for this skill. You can still practise through the assessment.');
  });
});

describe('mock mode', () => {
  it('follows the API: dismiss hides, completing offers but does not add', async () => {
    resetMockStore();
    await mockRequest('POST', '/career/role', { role_id: 1 });
    const [first] = (await mockRequest('GET', '/recommendations/for-gaps')).skills;
    const [a, b] = first.recommendations;
    expect([a.pricing === 'paid', b.pricing === 'paid']).toEqual([false, true]);
    await mockRequest('POST', `/recommendations/${a.id}/events`, { event: 'dismissed' });
    const list = await mockRequest('GET', `/recommendations?skillId=${first.skill.skill_id}`);
    expect(list.recommendations.map((r) => r.id)).not.toContain(a.id);
    const done = await mockRequest('POST', `/recommendations/${b.id}/events`, { event: 'completed' });
    expect(done.offer_certification).toBe(true);
    expect((await mockRequest('GET', '/career/certifications')).certifications).toHaveLength(0);
    await mockRequest('POST', `/certifications/from-recommendation/${b.id}`, {});
    expect((await mockRequest('GET', '/career/certifications')).certifications).toHaveLength(1);
  });
});
