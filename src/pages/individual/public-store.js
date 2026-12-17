export function publicStore({ series, categories, subjects, standalone = [] }) {
  const names = new Map(subjects.map((s) => [s.id, s]));
  const mocks = new Map();
  function add(t, bundleId) {
    if (mocks.has(t.id) && !t.trial) return;
    mocks.set(t.id, {
      ...t,
      bundleId,
      durationMinutes: t.duration,
      totalMarks: t.marks,
      subjectIds: t.subjectIds?.map((id) => names.get(id)).filter(Boolean),
      locked: bundleId != null && !t.trial,
      canEnrol: false,
    });
  }
  for (const t of standalone) add(t);
  const bundles = series.map((b) => ({
    ...b,
    categories: categories.filter((c) => b.categoryIds.includes(c.id)),
    tests: b.tests.map((t) => {
      add(t, b.id);
      return {
        ...t,
        mockId: t.id,
        durationMinutes: t.duration,
        access: t.trial ? 'trial' : 'bundle_required',
      };
    }),
  }));
  return { bundles, mocks: [...mocks.values()] };
}
