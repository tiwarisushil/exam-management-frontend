import { useState } from 'react';

import { SelectionDialog, SelectionTrigger } from '../../components/SelectionPicker.jsx';
import { useDebouncedValue } from '../../lib/useDebouncedValue.js';
import { fieldHint, fieldLabel } from '../../lib/ui.js';
import { useTopicCatalog } from '../topics/queries.js';

export function MockExamTopicPicker({ subjects, selections, onChange, disabled }) {
  return (
    <fieldset className="min-w-0 space-y-2" disabled={disabled}>
      <legend className={fieldLabel}>Topics for AI generation</legend>
      <p className={fieldHint}>
        {subjects.length
          ? 'Choose at least one topic for each subject.'
          : 'Select the exam subjects first.'}
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {subjects.map((subject) => (
          <SubjectTopics
            key={subject.id}
            subject={subject}
            selected={selections[subject.id] ?? []}
            onChange={(next) => onChange(subject.id, next)}
            disabled={disabled}
          />
        ))}
      </div>
    </fieldset>
  );
}

function SubjectTopics({ subject, selected, onChange, disabled }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const debounced = useDebouncedValue(search.trim(), 250);
  const topics = useTopicCatalog({ subjectId: subject.id, search: debounced, enabled: open });
  const name = subject.name || subject.code;
  const options = (topics.isPlaceholderData ? [] : (topics.data ?? [])).map(({ id, name }) => ({
    value: id,
    label: name,
  }));
  return (
    <div>
      <SelectionTrigger
        label={`topics for ${name}`}
        selected={selected}
        disabled={disabled}
        onClick={() => {
          setSearch('');
          setOpen(true);
        }}
      />
      {open && (
        <SelectionDialog
          title={`Topics for ${name}`}
          description={
            topics.error
              ? 'Could not load topics. Reopen this picker to retry.'
              : topics.isFetching
                ? 'Loading topics…'
                : undefined
          }
          options={options}
          selectedIds={selected.map(({ id }) => id)}
          search={search}
          onSearchChange={setSearch}
          onToggle={(id) => {
            if (selected.some((topic) => topic.id === id)) {
              onChange(selected.filter((topic) => topic.id !== id));
              return;
            }
            const picked = options.find((option) => option.value === id);
            if (picked) onChange([...selected, { id, label: picked.label }]);
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}
