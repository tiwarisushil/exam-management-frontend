export function currencyScale(currency) {
  const formatter = new Intl.NumberFormat(undefined, { style: 'currency', currency });
  return 10 ** formatter.resolvedOptions().maximumFractionDigits;
}

export function subscriptionFields(plan, fields) {
  if (!plan) return {};
  if (plan.tier !== 'custom') return { planId: plan._id };
  return {
    planId: plan._id,
    customTerms: {
      examLimit: Number(fields.examLimit),
      studentLimit: Number(fields.studentLimit),
      priceInterval: fields.priceInterval,
      expiresOn: fields.expiresOn,
      ...(fields.amount !== '' && {
        amountMinor: Math.round(Number(fields.amount) * currencyScale(plan.currency)),
      }),
    },
  };
}
