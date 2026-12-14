import { useCountdownTo } from '../attempts/useExamTimer.js';
import { cn, muted, small } from '../../lib/ui.js';

export function ExamCardCountdown({ scheduleStart, scheduleEnd, completed = false }) {
  const startAt = scheduleStart ? new Date(scheduleStart) : null;
  const endAt = scheduleEnd ? new Date(scheduleEnd) : null;
  const upcoming = startAt && startAt.getTime() > Date.now();
  const target = upcoming ? startAt : endAt;
  const timer = useCountdownTo(target, {
    enabled: Boolean(target) && !completed && target.getTime() > Date.now(),
  });
  if (completed || !endAt) return null;
  if (timer.now >= endAt.getTime()) {
    return <p className={cn(muted, small)}>Exam window closed</p>;
  }
  return <p className={cn(muted, small)} aria-live="off">{upcoming ? 'Opens in' : 'Closes in'} {timer.label}</p>;
}
