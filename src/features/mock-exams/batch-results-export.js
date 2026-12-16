const excelType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

function filenamePart(value, length) {
  return Array.from(value.replace(/[<>:"/\\|?*\p{Cc}]/gu, '-').trim())
    .slice(0, length)
    .join('');
}

function summary(items) {
  let attempts = 0;
  let total = 0;
  let highest = null;
  let scored = 0;
  for (const row of items) {
    attempts += row.attempts;
    const score = row.latest.percentage;
    if (score == null) continue;
    total += score;
    scored += 1;
    highest = highest == null ? score : Math.max(score, highest);
  }
  return { attempts, highest, average: scored ? total / scored : null };
}

// Store numbers as numbers for filtering and calculations. Names and registration
// numbers stay literal text even when they look like formulas or start with zeros.
const percent = (value) => (value == null ? null : { t: 'n', v: value / 100, z: '0.0%' });
const text = (value) => ({ t: 's', v: String(value ?? '') });

async function excelFile({ title, batch, items, attempts, highest, average }) {
  const { utils, write } = await import('xlsx');
  const rows = [
    ['Mock exam', text(title)],
    ['Batch', text(batch)],
    [
      'Graded students',
      items.length,
      'Graded attempts',
      attempts,
      'Average',
      percent(average),
      'Highest',
      percent(highest),
    ],
    [
      'Scores and answer counts use each student’s latest graded attempt. Best score includes all graded attempts.',
    ],
    [],
    [
      'Student',
      'Registration no.',
      'Marks',
      'Out of',
      'Score',
      'Correct',
      'Wrong',
      'Skipped',
      'Attempts',
      'Best score',
      'Last graded',
    ],
    ...items.map(({ fullName, registrationNumber, latest, attempts, best }) => [
      text(fullName),
      text(registrationNumber),
      latest.score,
      latest.maxScore,
      percent(latest.percentage),
      latest.correctCount,
      latest.wrongCount,
      latest.unansweredCount,
      attempts,
      percent(best),
      new Date(latest.gradedAt),
    ]),
  ];
  const sheet = utils.aoa_to_sheet(rows, { dateNF: 'dd mmm yyyy hh:mm' });
  sheet['!merges'] = ['B1:K1', 'B2:K2', 'A4:K4'].map(utils.decode_range);
  sheet['!cols'] = [34, 23, 20, 13, 14, 13, 13, 13, 14, 16, 25].map((wch) => ({ wch }));
  sheet['!autofilter'] = { ref: 'A6:K' + rows.length };
  const book = utils.book_new();
  utils.book_append_sheet(book, sheet, 'Student results');
  return new Blob([write(book, { type: 'array', bookType: 'xlsx', compression: true })], {
    type: excelType,
  });
}

export async function createBatchFile(report, format) {
  if (!report.items.length)
    throw new Error('This batch has no graded results. Refresh and try again.');
  const data = { ...report, ...summary(report.items) };
  let blob;
  if (format === 'xlsx') {
    blob = await excelFile(data);
  } else if (format === 'pdf') {
    const { batchResultsPdf } = await import('./batch-results-pdf.js');
    blob = batchResultsPdf(data);
  } else {
    throw new Error('Choose Excel or PDF.');
  }
  const filename =
    'Results - ' +
    filenamePart(data.title, 80) +
    ' - ' +
    filenamePart(data.batch, 50) +
    '.' +
    format;
  return { blob, filename };
}
