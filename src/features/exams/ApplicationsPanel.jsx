import { Send } from 'lucide-react';

import { useToast } from '../../components/Toast.jsx';
import {
  button,
  card,
  cn,
  muted,
  rowBetween,
  sectionTitle,
  small,
} from '../../lib/ui.js';
import { useSetApplicationsOpen } from './queries.js';

/** Toggle catalog self-enrolment. Applying seats the student immediately (no review). */
export function ApplicationsPanel({ exam }) {
  const toast = useToast();
  const setOpen = useSetApplicationsOpen(exam.id);
  const isArchived = exam.status === 'archived';
  const isPublished = exam.status === 'published';

  async function toggleOpen() {
    try {
      await setOpen.mutateAsync(!exam.applicationsOpen);
      toast.success(
        exam.applicationsOpen ? 'Self-enrolment closed' : 'Self-enrolment opened',
        exam.applicationsOpen
          ? 'Students can no longer enrol from Practice & apply.'
          : isPublished
            ? 'Students can enrol from Practice & apply and sit the exam when the window opens.'
            : 'Self-enrolment will appear in Practice & apply once you publish.',
      );
    } catch (error) {
      toast.error('Could not update self-enrolment', error.message);
    }
  }

  return (
    <section className="flex flex-col gap-4">
      <div className={card}>
        <div className={rowBetween}>
          <div>
            <h2 className={sectionTitle}>
              <Send size={18} aria-hidden="true" />
              Self-enrolment
            </h2>
            <p className={cn(muted, small, 'mt-1')}>
              Optional alternative to batch assignment. When open, any student can enrol from
              Practice &amp; apply and is seated immediately — no staff approval step.
            </p>
          </div>
          <button
            type="button"
            className={button(exam.applicationsOpen ? 'secondary' : 'primary')}
            disabled={isArchived || setOpen.isPending}
            title={isArchived ? 'Archived exams cannot accept self-enrolment' : undefined}
            onClick={toggleOpen}
          >
            {exam.applicationsOpen ? 'Close self-enrolment' : 'Open self-enrolment'}
          </button>
        </div>
        <p className={cn(muted, small)}>
          Status:{' '}
          <strong>
            {exam.applicationsOpen
              ? isPublished
                ? 'Open — students enrol instantly'
                : 'Open (visible after publish)'
              : 'Closed'}
          </strong>
        </p>
        <p className={cn(muted, small)}>
          Students who enrol show up under the Students tab as individual assignments.
        </p>
      </div>
    </section>
  );
}
