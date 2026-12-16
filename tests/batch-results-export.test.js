import assert from 'node:assert/strict';
import { it } from 'node:test';
import { read } from 'xlsx';
import { createBatchFile } from '../src/features/mock-exams/batch-results-export.js';

function student(fullName, score) {
  return {
    fullName,
    registrationNumber: '00042',
    attempts: 2,
    best: 100,
    latest: {
      score,
      maxScore: 10,
      percentage: score * 10,
      correctCount: score,
      wrongCount: 9 - score,
      unansweredCount: 1,
      gradedAt: '2026-12-10T04:30:00.000Z',
    },
  };
}

const report = {
  title: 'Arithmetic / practice',
  batch: 'Class 8: Morning',
  items: [student('=1+2', 8), student('आशा राव', 0)],
};

it('exports literal student names, numeric totals, percentages and all graded students to Excel', async () => {
  const { blob, filename } = await createBatchFile(report, 'xlsx');
  assert.equal(filename, 'Results - Arithmetic - practice - Class 8- Morning.xlsx');
  const book = read(await blob.arrayBuffer(), { cellDates: true });
  const sheet = book.Sheets['Student results'];
  assert.equal(sheet.B1.v, report.title);
  assert.equal(sheet.B2.v, report.batch);
  assert.equal(sheet.B3.v, 2);
  assert.equal(sheet.D3.v, 4);
  assert.equal(sheet.F3.v, 0.4);
  assert.equal(sheet.H3.v, 0.8);
  assert.equal(sheet.A7.v, '=1+2');
  assert.equal(sheet.A7.t, 's');
  assert.equal(sheet.A7.f, undefined);
  assert.equal(sheet.B7.v, '00042');
  assert.equal(sheet.C7.v, 8);
  assert.equal(sheet.E7.v, 0.8);
  assert.equal(sheet.I7.v, 2);
  assert.equal(sheet.J7.v, 1);
  assert.equal(sheet.K7.t, 'd');
  assert.equal(sheet.A8.v, 'आशा राव');
  assert.equal(sheet.E8.v, 0);
  assert.equal(sheet['!autofilter'].ref, 'A6:K8');
});

it('generates a multi-page PDF for long batches', async () => {
  const items = Array.from({ length: 46 }, (_, index) => student('Student ' + index, 6));
  const { blob, filename } = await createBatchFile({ ...report, items }, 'pdf');
  assert.equal(filename, 'Results - Arithmetic - practice - Class 8- Morning.pdf');
  assert.equal(blob.type, 'application/pdf');
  const pdf = await blob.text();
  assert.ok(pdf.startsWith('%PDF-'));
  assert.ok(pdf.match(/\/Type\s*\/Page\b/g).length >= 3);
});

it('does not download a stale empty report', async () => {
  await assert.rejects(createBatchFile({ ...report, items: [] }, 'xlsx'), /no graded results/);
});
