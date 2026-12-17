import {
  Atom,
  Stethoscope,
  ClipboardCheck,
  Landmark,
  Scale,
  GraduationCap,
  TrainFront,
  Gavel,
  Presentation,
  BookOpen,
} from 'lucide-react';

const icons = {
  engineering: [Atom, '#255ee2', '#e6efff'],
  medical: [Stethoscope, '#078367', '#d5f7ec'],
  government: [ClipboardCheck, '#bd6409', '#fff0cf'],
  bank: [Landmark, '#7742d8', '#efe7ff'],
  civil: [Scale, '#da4261', '#ffe5eb'],
  school: [GraduationCap, '#087f9d', '#daf5fd'],
  railway: [TrainFront, '#256bb7', '#dfefff'],
  law: [Gavel, '#9f5a21', '#fff2dc'],
  teaching: [Presentation, '#2f8537', '#dcfce7'],
  exam: [BookOpen, '#3454bf', '#e5eaff'],
};

export function ExamIcon({ icon, size = 58 }) {
  const [Symbol, color, background] = icons[icon] ?? icons.exam;
  return (
    <span
      aria-hidden="true"
      style={{
        display: 'inline-grid',
        placeItems: 'center',
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: '30%',
        color,
        background,
      }}
    >
      <Symbol size={Math.round(size * 0.6)} strokeWidth={1.95} />
    </span>
  );
}
