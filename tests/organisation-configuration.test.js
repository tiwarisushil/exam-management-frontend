import assert from 'node:assert/strict';
import test from 'node:test';
import { organisationFields } from '../src/lib/organisation-configuration.js';

test('disabled fields save unlimited limits and no expiry', () => {
  assert.deepEqual(organisationFields({ amount: '0' }), {
    monthlyAiQuestionLimit: null,
    configuration: {
      studentLimit: null,
      examLimit: null,
      mockExamLimit: null,
      amountMinor: 0,
      amountCurrency: 'INR',
    },
  });
});

test('records rupees in paise and distinguishes unlimited usage from disabled AI', () => {
  const fields = {
    amount: '1200.50',
    studentLimit: '',
    examLimit: '12',
    mockExamLimit: '0',
    monthlyAiQuestionLimit: '0',
    expiresOn: '',
  };
  assert.deepEqual(organisationFields(fields), {
    monthlyAiQuestionLimit: 0,
    configuration: {
      amountMinor: 120050,
      amountCurrency: 'INR',
      studentLimit: null,
      examLimit: 12,
      mockExamLimit: 0,
    },
  });
});

test('keeps the existing currency and optional expiry when editing', () => {
  const fields = {
    amount: '500',
    studentLimit: '10',
    examLimit: '',
    monthlyAiQuestionLimit: '',
    expiresOn: '2030-01-01',
  };
  const { configuration } = organisationFields(fields, 'JPY');
  assert.equal(configuration.amountCurrency, 'JPY');
  assert.equal(configuration.mockExamLimit, null);
  assert.equal(configuration.amountMinor, 500);
  assert.equal(configuration.expiresOn, fields.expiresOn);
});
