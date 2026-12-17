export function currencyScale(currency) {
  const formatter = new Intl.NumberFormat(undefined, { style: 'currency', currency });
  return 10 ** formatter.resolvedOptions().maximumFractionDigits;
}

export function organisationFields(fields, currency = 'INR') {
  // Disabled Unlimited fields are omitted from FormData.
  const limit = (value) => (value == null || value === '' ? null : Number(value));
  return {
    monthlyAiQuestionLimit: limit(fields.monthlyAiQuestionLimit),
    configuration: {
      studentLimit: limit(fields.studentLimit),
      examLimit: limit(fields.examLimit),
      mockExamLimit: limit(fields.mockExamLimit),
      ...(fields.expiresOn && { expiresOn: fields.expiresOn }),
      amountMinor: Math.round(Number(fields.amount) * currencyScale(currency)),
      amountCurrency: currency,
    },
  };
}
