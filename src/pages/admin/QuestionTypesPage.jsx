import { Info } from 'lucide-react';
import { useState } from 'react';

import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { FullPageState } from '../../components/FullPageState.jsx';
import { Switch } from '../../components/Switch.jsx';
import { useToast } from '../../components/useToast.js';
import { useQuestionTypeSettings, useUpdateQuestionTypes } from '../../features/admin/queries.js';
import { useQuestionStats } from '../../features/questions/queries.js';
import { TypeIcon } from '../../features/questions/TypeIcon.jsx';
import { TYPE_META, TYPE_ORDER } from '../../features/questions/question-model.js';
import { formatRelativeDay } from '../../lib/format.js';
import {
  button,
  card,
  cn,
  muted,
  notice,
  page,
  pageHead,
  pageSubtitle,
  pageTitle,
  rowBetween,
  small,
  strong,
} from '../../lib/ui.js';

const EXAMPLES = {
  mcq_single: 'Which pigment drives photosynthesis? → Chlorophyll',
  mcq_multi: 'Which of these are prime? → 2, 3',
  true_false: 'Water boils at 100 °C at sea level. → True',
  fill_blank: 'Plants make food by ____. → photosynthesis',
};

export function QuestionTypesPage() {
  const settings = useQuestionTypeSettings();

  if (settings.isPending) return <FullPageState loading title="Loading question types" />;
  if (settings.error) {
    return (
      <div className={page}>
        <ErrorNotice
          error={settings.error}
          title="Couldn't load question types"
          onRetry={settings.refetch}
        />
      </div>
    );
  }

  return <QuestionTypesForm key={settings.data.updatedAt ?? 'default'} settings={settings.data} />;
}

function QuestionTypesForm({ settings }) {
  const toast = useToast();
  const stats = useQuestionStats();
  const save = useUpdateQuestionTypes();
  const [enabled, setEnabled] = useState(() => new Set(settings.enabledTypes));

  const dirty = [...enabled].sort().join() !== [...settings.enabledTypes].sort().join();

  function toggle(type, on) {
    setEnabled((current) => {
      const next = new Set(current);
      if (on) next.add(type);
      else next.delete(type);
      return next;
    });
  }

  async function submit() {
    try {
      await save.mutateAsync(TYPE_ORDER.filter((type) => enabled.has(type)));
      toast.success(
        'Question types updated',
        'Teachers see the change the next time they open the editor.',
      );
    } catch (error) {
      toast.error('Could not save', error.message);
    }
  }

  return (
    <div className={page}>
      <header className={pageHead}>
        <div>
          <h1 className={pageTitle}>Question types</h1>
          <p className={pageSubtitle}>Choose which kinds of question teachers can create.</p>
        </div>
      </header>

      <div className={notice.info} role="status">
        <Info size={18} aria-hidden="true" />
        <p className="flex-1">
          Turning a type off only stops new questions of that type. Existing questions can still be
          edited and used in exams, and published papers never change.
        </p>
      </div>

      <section className={card} aria-label="Question types">
        <ul className="flex flex-col">
          {TYPE_ORDER.map((type) => {
            const on = enabled.has(type);
            const isLast = on && enabled.size === 1;
            const count = stats.data?.byType?.[type] ?? 0;

            return (
              <li
                key={type}
                className={cn(
                  'flex items-center gap-3.5 border-t border-border py-4 first:border-t-0 first:pt-0 max-sm:flex-wrap',
                  !on && '[&>span:first-child]:opacity-55',
                )}
              >
                <TypeIcon type={type} size={18} />
                <div className={cn('min-w-0 flex-1', !on && 'opacity-55')}>
                  <p className={strong}>{TYPE_META[type].label}</p>
                  <p className={cn(muted, small)}>{TYPE_META[type].hint}</p>
                  <p className="mt-1 text-[12.5px] text-text-subtle italic">{EXAMPLES[type]}</p>
                </div>
                <span className={cn(muted, small, 'whitespace-nowrap')}>
                  {stats.data ? `${count} in bank` : ''}
                </span>
                <Switch
                  checked={on}
                  onChange={(value) => toggle(type, value)}
                  label={`${TYPE_META[type].label} ${on ? 'enabled' : 'disabled'}`}
                  disabled={isLast}
                />
              </li>
            );
          })}
        </ul>
        {enabled.size === 1 && (
          <p className={cn(muted, small)}>At least one type has to stay on.</p>
        )}

        <div className={rowBetween}>
          <span className={cn(muted, small)}>
            {settings.updatedAt
              ? `Last changed ${formatRelativeDay(settings.updatedAt)}${settings.updatedBy ? ` by ${settings.updatedBy.fullName}` : ''}`
              : 'Using the default: every type on'}
          </span>
          <button
            type="button"
            className={button('primary')}
            onClick={submit}
            disabled={!dirty || save.isPending}
          >
            {save.isPending ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </section>
    </div>
  );
}
