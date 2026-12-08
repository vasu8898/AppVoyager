import { describe, expect, it } from 'vitest';
import { availableActions, canTransition, hasPermission } from '@/lib/workflow';

describe('workflow rules', () => {
  it('never lets a draft jump straight to published', () => {
    expect(canTransition('draft', 'published')).toBe(false);
    expect(canTransition('ai_generated', 'published')).toBe(false);
    expect(canTransition('in_review', 'published')).toBe(false);
    expect(canTransition('approved', 'published')).toBe(true);
  });

  it('only reviewers and super admins can approve', () => {
    expect(hasPermission('reviewer', 'app.approve')).toBe(true);
    expect(hasPermission('super_admin', 'app.approve')).toBe(true);
    expect(hasPermission('editor', 'app.approve')).toBe(false);
    expect(hasPermission(null, 'app.edit')).toBe(false);
  });

  it('offers sensible actions per status and role', () => {
    expect(availableActions('in_review', 'editor')).toEqual(['archive']);
    expect(availableActions('in_review', 'reviewer')).toEqual(['approve', 'request_changes']);
    expect(availableActions('published', 'editor')).toEqual([
      'unpublish',
      'mark_needs_update',
      'archive',
    ]);
    expect(availableActions('archived', 'reviewer')).toEqual([]);
    expect(availableActions('archived', 'editor')).toEqual(['restore']);
  });
});
