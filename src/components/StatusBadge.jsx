import { badge, badgeMuted, cn, tone } from '../lib/ui.js';

const TONES = {
  active: tone.green,
  disabled: badgeMuted,
  draft: tone.amber,
  unpublished: tone.amber,
  published: tone.green,
  archived: badgeMuted,
  archivedSubject: badgeMuted,
  pending: tone.amber,
  approved: tone.green,
  rejected: 'bg-danger-soft text-danger',
  in_progress: tone.blue,
  submitted: tone.amber,
  graded: tone.green,
};

const LABELS = {
  active: 'Active',
  disabled: 'Disabled',
  draft: 'Draft',
  unpublished: 'Unpublished',
  published: 'Published',
  archived: 'Archived',
  archivedSubject: 'Archived',
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
  in_progress: 'In progress',
  submitted: 'Submitted',
  graded: 'Graded',
};

export function StatusBadge({ status }) {
  return <span className={cn(badge, TONES[status] ?? badgeMuted)}>{LABELS[status] ?? status}</span>;
}
