import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  prepareTeacherPhoto,
  teacherProfileChanges,
  teacherProfileErrors,
  teacherProfileValues,
} from '../src/features/admin/teacher-profile.js';

test('optional teacher details omit blanks and preserve zero years and phone formatting', () => {
  const values = teacherProfileValues();
  assert.deepEqual(teacherProfileErrors(values), {});
  assert.deepEqual(teacherProfileChanges(values), {});
  values.experienceYears = '0';
  values.phone = ' +91 (987) 654-3210 ';
  values.qualifications = ' B.Ed. ';
  assert.deepEqual(teacherProfileErrors(values), {});
  assert.deepEqual(teacherProfileChanges(values), {
    experienceYears: 0,
    phone: '+91 (987) 654-3210',
    qualifications: 'B.Ed.',
  });
});

test('editing sends only changes and distinguishes an empty field from zero years', () => {
  const account = { experienceYears: 0, photo: 'saved', phone: '0123456789' };
  const values = teacherProfileValues(account);
  assert.equal(values.experienceYears, '0');
  assert.deepEqual(teacherProfileChanges(values, account), {});
  values.experienceYears = '';
  values.photo = '';
  assert.deepEqual(teacherProfileChanges(values, account), { experienceYears: null, photo: null });
  values.experienceYears = '2.5';
  assert.equal(teacherProfileChanges(values, account).experienceYears, 2.5);
});

test('invalid phone numbers, years and photo files produce actionable errors', async () => {
  const values = teacherProfileValues();
  for (const phone of ['123', '1234567890123456', '1234567890abc', '12+345678']) {
    assert.ok(teacherProfileErrors({ ...values, phone }).phone);
  }
  for (const experienceYears of ['-1', '101', '3 years', '1e2']) {
    assert.ok(teacherProfileErrors({ ...values, experienceYears }).experienceYears);
  }
  await assert.rejects(prepareTeacherPhoto({ type: 'image/svg+xml' }), /JPG, PNG or WebP/);
  await assert.rejects(prepareTeacherPhoto({ type: 'image/jpeg', size: 6000000 }), /5 MB/);
});
