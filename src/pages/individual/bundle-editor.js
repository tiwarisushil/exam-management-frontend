export function bundleDraft(row) {
  return {
    name: row.name ?? '',
    description: row.description ?? '',
    thumbnailUrl: row.thumbnailUrl ?? '',
    price: row.amountMinor == null ? '' : String(row.amountMinor / 100),
    categoryIds: row.categoryIds ?? [],
    classIds: row.classIds ?? [],
    boardIds: row.boardIds ?? [],
    tests: (row.tests ?? []).map(({ mockId, trial }) => ({ mockId, trial: !!trial })),
  };
}

export function bundlePayload({ price, ...draft }, status) {
  return {
    ...draft,
    name: draft.name.trim(),
    thumbnailUrl: draft.thumbnailUrl.trim(),
    amountMinor: Math.round(Number(price) * 100),
    status,
  };
}

export function publishingIssues(bundle, titles) {
  const issues = [];
  if (
    !Number.isInteger(bundle.amountMinor) ||
    bundle.amountMinor < 100 ||
    bundle.amountMinor > 100000000
  )
    issues.push('Set a price between ₹1 and ₹10,00,000.');
  if (!bundle.tests.some((test) => test.trial))
    issues.push('Mark at least one test as a free trial.');
  if (!bundle.tests.some((test) => !test.trial)) issues.push('Include at least one paid test.');
  if (bundle.tests.some((test) => !titles.has(test.mockId)))
    issues.push('Remove unavailable tests.');
  return issues;
}

export function bundleRequestBody(payload, file) {
  if (!file) return payload;
  const form = new FormData();
  form.set('bundle', JSON.stringify({ ...payload, thumbnailUrl: '' }));
  form.set('thumbnail', file);
  return form;
}
