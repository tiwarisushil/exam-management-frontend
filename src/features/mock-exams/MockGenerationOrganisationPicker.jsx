import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { platformApi } from '../../api/client.js';
import { Field } from '../../components/Field.jsx';
import { SelectionDialog } from '../../components/SelectionPicker.jsx';
import { button, cn, select } from '../../lib/ui.js';
import { useDebouncedValue } from '../../lib/useDebouncedValue.js';

export function MockGenerationOrganisationPicker({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const query = useDebouncedValue(search.trim(), 250);
  const organisations = useQuery({
    queryKey: ['generation-organisations', query],
    queryFn: () =>
      platformApi.get('/organisations', { query: { page: 1, limit: 30, search: query } }),
    enabled: open,
  });
  const options = (organisations.data?.data ?? []).filter(({ enabled }) => enabled !== false);

  return (
    <>
      <Field
        label="Organisation allowance"
        hint="Choose an organisation when generating a paper on its behalf."
      >
        {(props) => (
          <div className="flex flex-wrap gap-2">
            <button
              {...props}
              type="button"
              className={cn(select, 'min-w-0 grow text-left')}
              onClick={() => {
                setSearch('');
                setOpen(true);
              }}
            >
              {value?.name ?? 'Platform'}
            </button>
            {value && (
              <button type="button" className={button('secondary')} onClick={() => onChange(null)}>
                Use platform
              </button>
            )}
          </div>
        )}
      </Field>
      {open && (
        <SelectionDialog
          title="Choose an organisation"
          description={
            organisations.isError
              ? 'Could not load organisations.'
              : 'Search by organisation name or login slug.'
          }
          options={options.map((item) => ({ value: item._id, label: item.name, title: item.slug }))}
          selectedIds={value ? [value._id] : []}
          search={search}
          onSearchChange={setSearch}
          onToggle={(id) => {
            onChange(options.find((item) => item._id === id));
            setOpen(false);
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
