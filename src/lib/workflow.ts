import type { AdminRole, ContentStatus } from './domain';

/**
 * Editorial status machine. Mirrors public.is_valid_status_transition() in
 * supabase/migrations/20261208000200_workflow_and_search.sql; a test asserts both agree.
 */
export const STATUS_TRANSITIONS: Record<ContentStatus, readonly ContentStatus[]> = {
  draft: ['ai_generated', 'in_review', 'archived'],
  ai_generated: ['draft', 'in_review', 'archived'],
  in_review: ['approved', 'draft', 'archived'],
  approved: ['published', 'in_review', 'draft', 'archived'],
  published: ['approved', 'needs_update', 'archived'],
  needs_update: ['draft', 'ai_generated', 'in_review', 'archived'],
  archived: ['draft'],
};

export function canTransition(from: ContentStatus, to: ContentStatus): boolean {
  return from === to || STATUS_TRANSITIONS[from].includes(to);
}

/** Statuses from which the AI assistant may (re)generate a draft. Never published/approved. */
export const AI_GENERATABLE_STATUSES: readonly ContentStatus[] = [
  'draft',
  'ai_generated',
  'needs_update',
];

/** Workflow actions offered in the admin UI, with the transition they perform. */
export const WORKFLOW_ACTIONS = {
  submit_for_review: { label: 'Submit for review', to: 'in_review' },
  approve: { label: 'Approve', to: 'approved' },
  request_changes: { label: 'Request changes', to: 'draft' },
  publish: { label: 'Publish', to: 'published' },
  unpublish: { label: 'Unpublish', to: 'approved' },
  mark_needs_update: { label: 'Mark as needs update', to: 'needs_update' },
  archive: { label: 'Archive', to: 'archived' },
  restore: { label: 'Restore to draft', to: 'draft' },
} as const satisfies Record<string, { label: string; to: ContentStatus }>;

export type WorkflowAction = keyof typeof WORKFLOW_ACTIONS;

/** What each staff role may do. Enforced on the server in every admin service. */
export const PERMISSIONS = {
  'app.edit': ['super_admin', 'editor', 'reviewer'],
  'app.ai_generate': ['super_admin', 'editor', 'reviewer'],
  'app.submit_for_review': ['super_admin', 'editor', 'reviewer'],
  'app.approve': ['super_admin', 'reviewer'],
  'app.request_changes': ['super_admin', 'reviewer'],
  'app.publish': ['super_admin', 'editor', 'reviewer'],
  'app.unpublish': ['super_admin', 'editor', 'reviewer'],
  'app.mark_needs_update': ['super_admin', 'editor', 'reviewer'],
  'app.archive': ['super_admin', 'editor'],
  'app.restore': ['super_admin', 'editor'],
  'app.delete': ['super_admin'],
  'app.verify_sources': ['super_admin', 'editor', 'reviewer'],
  'category.manage': ['super_admin', 'editor'],
  'collection.manage': ['super_admin', 'editor'],
  'feedback.read': ['super_admin', 'editor', 'reviewer'],
  'analytics.read': ['super_admin', 'editor', 'reviewer'],
} as const satisfies Record<string, readonly AdminRole[]>;

export type Permission = keyof typeof PERMISSIONS;

export function hasPermission(role: AdminRole | null | undefined, permission: Permission): boolean {
  if (!role) return false;
  return (PERMISSIONS[permission] as readonly AdminRole[]).includes(role);
}

const ACTION_PERMISSIONS: Record<WorkflowAction, Permission> = {
  submit_for_review: 'app.submit_for_review',
  approve: 'app.approve',
  request_changes: 'app.request_changes',
  publish: 'app.publish',
  unpublish: 'app.unpublish',
  mark_needs_update: 'app.mark_needs_update',
  archive: 'app.archive',
  restore: 'app.restore',
};

export function permissionForAction(action: WorkflowAction): Permission {
  return ACTION_PERMISSIONS[action];
}

/** Which actions make sense from a given status (UI hint; the server re-checks). */
export function availableActions(status: ContentStatus, role: AdminRole | null): WorkflowAction[] {
  return (Object.keys(WORKFLOW_ACTIONS) as WorkflowAction[]).filter((action) => {
    const { to } = WORKFLOW_ACTIONS[action];
    if (to === status) return false;
    if (action === 'unpublish' && status !== 'published') return false;
    if (action === 'request_changes' && status !== 'in_review' && status !== 'approved')
      return false;
    if (action === 'restore' && status !== 'archived') return false;
    return canTransition(status, to) && hasPermission(role, permissionForAction(action));
  });
}
