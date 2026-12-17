import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../../api/client.js';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { ExamIcon } from '../../components/ExamIcon.jsx';
import { button, card, cardTitle, input, select } from '../../lib/ui.js';

import { bundleAdminQuery } from './bundle-admin-query.js';

export function CategoryPage() {
  const list = useQuery(bundleAdminQuery);
  if (list.isPending) return <p role="status">Loading categories…</p>;
  if (list.error)
    return (
      <ErrorNotice title="Could not load categories" error={list.error} onRetry={list.refetch} />
    );
  return <CategoryAdmin categories={list.data.categories} bundles={list.data.bundles} />;
}

const labels = {
  exam: 'General',
  engineering: 'Engineering',
  medical: 'Medical',
  government: 'Recruitment',
  bank: 'Banking',
  civil: 'Civil services',
  school: 'School',
  railway: 'Railways',
  law: 'Law',
  teaching: 'Teaching',
};

export function CategoryAdmin({ categories, bundles }) {
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState(null);
  const client = useQueryClient();
  const save = useMutation({
    mutationFn: ({ id, ...body }) =>
      id ? api.patch('/exam-categories/' + id, body) : api.post('/exam-categories', body),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['bundle-admin'] });
      setDraft(null);
    },
  });
  function edit(row) {
    save.reset();
    setSearch('');
    setDraft({
      id: row?._id,
      name: row?.name ?? '',
      subtitle: row?.subtitle ?? '',
      icon: row?.icon ?? 'exam',
      position: row?.position ?? (categories.at(-1)?.position ?? 0) + 1,
      active: row?.active ?? true,
      bundleIds: bundles.filter((b) => b.categoryIds?.includes(row?._id)).map((b) => b._id),
    });
  }
  const update = (key, value) => setDraft({ ...draft, [key]: value });
  return (
    <section className={card}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className={cardTitle}>
          {draft
            ? draft.id
              ? 'Edit category'
              : 'New category'
            : 'Categories (' + categories.length + ')'}
        </h2>
        {!draft && (
          <button type="button" className={button('primary')} onClick={() => edit()}>
            Create category
          </button>
        )}
      </div>
      {draft ? (
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate(draft);
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <label>
              Exam name
              <input
                className={input}
                required
                maxLength={60}
                placeholder="e.g. JEE"
                value={draft.name}
                onChange={(e) => update('name', e.target.value)}
              />
            </label>
            <label>
              Subtitle
              <input
                className={input}
                maxLength={80}
                placeholder="e.g. Engineering"
                value={draft.subtitle}
                onChange={(e) => update('subtitle', e.target.value)}
              />
            </label>
            <label>
              Icon
              <span className="flex items-center gap-2">
                <ExamIcon icon={draft.icon} size={38} />
                <select
                  className={select}
                  value={draft.icon}
                  onChange={(e) => update('icon', e.target.value)}
                >
                  {Object.entries(labels).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </span>
            </label>
            <label>
              Display order
              <input
                className={input}
                type="number"
                min={0}
                max={9999}
                required
                value={draft.position}
                onChange={(e) =>
                  update('position', e.target.value === '' ? '' : Number(e.target.value))
                }
              />
            </label>
          </div>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={draft.active}
              onChange={(e) => update('active', e.target.checked)}
            />
            Show this category to learners
          </label>
          <details className="border border-border p-3">
            <summary className="cursor-pointer font-semibold">
              Assign bundles ({draft.bundleIds.length})
            </summary>
            <input
              className={input + ' my-3'}
              type="search"
              placeholder="Search bundles"
              aria-label="Search bundles"
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.preventDefault();
              }}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <fieldset className="grid max-h-64 gap-2 overflow-auto border border-border p-3">
              <legend className="sr-only">Assign test bundles</legend>
              {!bundles.length && <p>No bundles yet. You can assign them later.</p>}
              {bundles
                .filter((b) => b.name.toLowerCase().includes(search.trim().toLowerCase()))
                .map((b) => (
                  <label key={b._id} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={draft.bundleIds.includes(b._id)}
                      onChange={(e) =>
                        update(
                          'bundleIds',
                          e.target.checked
                            ? [...draft.bundleIds, b._id]
                            : draft.bundleIds.filter((id) => id !== b._id),
                        )
                      }
                    />
                    {b.name} <span className="text-xs text-text-muted">({b.status})</span>
                  </label>
                ))}
            </fieldset>
          </details>
          <p className="text-sm text-text-muted">
            Only published bundles appear on the homepage. A category groups bundles without
            changing eligibility or purchases.
          </p>
          <ErrorNotice title="Could not save exam category" error={save.error} />
          <div className="flex gap-3">
            <button className={button('primary')} disabled={save.isPending || !draft.name.trim()}>
              Save category
            </button>
            <button
              type="button"
              disabled={save.isPending}
              className={button()}
              onClick={() => setDraft(null)}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <>
          <p className="text-sm text-text-muted">
            {categories.length
              ? 'Select a category to edit its details or assign bundles.'
              : 'Create your first exam category, such as JEE or NEET.'}
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((c) => {
              const n = bundles.filter((b) => b.categoryIds?.includes(c._id)).length;
              return (
                <button
                  type="button"
                  key={c._id}
                  onClick={() => edit(c)}
                  className="flex items-center gap-3 border border-border p-3 text-left hover:bg-surface-muted"
                >
                  <ExamIcon icon={c.icon} size={40} />
                  <span className="min-w-0">
                    <strong className="block break-words">{c.name}</strong>
                    <small>
                      {n} {n === 1 ? 'bundle' : 'bundles'}
                      {!c.active ? ' · Hidden' : ''}
                    </small>
                  </span>
                  <span className="ml-auto text-xs font-semibold text-primary-ink">Edit</span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
