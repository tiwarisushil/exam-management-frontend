import { bundleAdminQuery } from './bundle-admin-query.js';
import { BundleEditor } from './BundleEditor.jsx';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client.js';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { button, card, cardTitle, input, table } from '../../lib/ui.js';
import { formatDateTime } from '../../lib/format.js';
import { money } from './bundle-price.js';

export function BundleAdmin() {
  const [editing, setEditing] = useState(null);
  const [filter, setFilter] = useState('');
  const client = useQueryClient();
  const list = useQuery(bundleAdminQuery);
  const sales = useQuery({
    queryKey: ['bundle-admin', 'sales'],
    queryFn: async () => (await api.get('/bundles/sales')).data,
  });
  const save = useMutation({
    mutationFn: ({ id, body }) =>
      id ? api.patch('/bundles/' + id, body) : api.post('/bundles', body),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['bundle-admin'] });
      setEditing(null);
    },
  });
  function edit(row) {
    save.reset();
    setEditing(row);
  }
  if (editing)
    return (
      <BundleEditor
        categories={list.data.categories}
        initial={editing}
        mocks={list.data.mocks}
        save={save}
        close={() => edit(null)}
      />
    );
  return (
    <div className="grid gap-5">
      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className={cardTitle}>Bundles ({list.data?.bundles.length ?? 0})</h2>
          <button className={button('primary')} disabled={!list.data} onClick={() => edit({})}>
            Create bundle
          </button>
        </div>
        <ErrorNotice title="Could not load bundles" error={list.error} onRetry={list.refetch} />
        <ErrorNotice title="Could not load sales" error={sales.error} onRetry={sales.refetch} />
        {list.isPending && <p role="status">Loading bundles…</p>}
        {list.data?.bundles.length === 0 ? (
          <p>Publish platform mock tests, then group them into your first bundle.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className={table}>
              <thead>
                <tr>
                  {[
                    'Bundle',
                    'Status',
                    'Price',
                    'Sales',
                    'Revenue',
                    'Trial learners',
                    'Conversion',
                    'Manage',
                  ].map((x) => (
                    <th key={x}>{x}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {list.data?.bundles.map((b) => {
                  const m = sales.data?.stats[b._id];
                  return (
                    <tr key={b._id}>
                      <td>
                        {b.name}
                        <div className="text-xs text-text-muted">{b.tests.length} tests</div>
                        <div className="text-xs text-text-muted">
                          {list.data.categories
                            .filter((c) => b.categoryIds?.includes(c._id))
                            .map((c) => c.name)
                            .join(', ') || 'Uncategorised'}
                        </div>
                      </td>
                      <td>{b.status}</td>
                      <td>{money(b.amountMinor)}</td>
                      <td>{m?.purchases ?? 0}</td>
                      <td>{money(m?.revenue ?? 0)}</td>
                      <td>{m?.participants ?? 0}</td>
                      <td>
                        {m?.participants
                          ? ((100 * m.converted) / m.participants).toFixed(1) + '%'
                          : '—'}
                      </td>
                      <td>
                        <button className={button('secondary', 'sm')} onClick={() => edit(b)}>
                          Edit
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-xs text-text-muted">
          Conversion counts learners who bought the bundle after starting a trial.
        </p>
      </section>
      <details className={card}>
        <summary className={cardTitle + ' cursor-pointer'}>Purchase history</summary>
        <div className="mt-4 grid gap-4">
          <input
            className={input}
            type="search"
            aria-label="Filter purchase history"
            placeholder="Search learner, email, bundle or payment ID"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
          <div className="overflow-x-auto">
            <table className={table}>
              <thead>
                <tr>
                  <th>Learner</th>
                  <th>Bundle</th>
                  <th>Paid</th>
                  <th>Date</th>
                  <th>Payment ID</th>
                </tr>
              </thead>
              <tbody>
                {sales.data?.transactions
                  .filter((p) =>
                    [p.learner?.fullName, p.learner?.email, p.name, p.paymentId]
                      .join(' ')
                      .toLowerCase()
                      .includes(filter.trim().toLowerCase()),
                  )
                  .map((p) => (
                    <tr key={p._id}>
                      <td>
                        {p.learner?.fullName}
                        <div>{p.learner?.email ?? p.studentId}</div>
                      </td>
                      <td>{p.name}</td>
                      <td>{money(p.amountMinor)}</td>
                      <td>{formatDateTime(p.paidAt)}</td>
                      <td>{p.paymentId}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      </details>
    </div>
  );
}
