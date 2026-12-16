import { useState } from 'react';
import { SSF, utils, read } from 'xlsx';

import { Field } from '../../components/Field.jsx';
import { FormDialog } from '../../components/FormDialog.jsx';
import { useToast } from '../../components/useToast.js';
import { button, fieldError, input, select } from '../../lib/ui.js';
import { useBulkCreateStudents, useClassCatalog, useOrgBatches } from './queries.js';

function parseRows(data) {
  const workbook = read(data, { type: 'array', cellDates: true });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = utils.sheet_to_json(sheet, { defval: '' });
  return rows.map((row, index) => {
    const normalized = Object.fromEntries(Object.entries(row).map(([key, value]) => {
      const clean = value instanceof Date
        ? value.toISOString().slice(0, 10)
        : typeof value === 'number' && /birth|dob/i.test(key)
          ? SSF.parse_date_code(value)?.y + '-' + String(SSF.parse_date_code(value)?.m ?? '').padStart(2, '0') + '-' + String(SSF.parse_date_code(value)?.d ?? '').padStart(2, '0')
          : String(value).trim();
      return [String(key).trim().toLowerCase(), clean];
    }));
    return {
      row: index + 2,
      fullName: normalized.fullname || normalized['full name'] || normalized.name || '',
      email: normalized.email || '',
      registrationNumber: normalized['registration number'] || normalized.registrationnumber || normalized['registration no'] || '',
      dateOfBirth: normalized['date of birth'] || normalized.dateofbirth || normalized.dob || '',
    };
  });
}

export function BulkStudentUploadDialog({ open, onClose }) {
  const toast = useToast();
  const classes = useClassCatalog({ enabled: open });
  const batches = useOrgBatches({ enabled: open });
  const create = useBulkCreateStudents();
  const [classId, setClassId] = useState('');
  const [batch, setBatch] = useState('');
  const [rows, setRows] = useState([]);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');
  const [results, setResults] = useState(null);

  function close() {
    setClassId(''); setBatch(''); setRows([]); setFileName(''); setError(''); setResults(null);
    onClose();
  }

  async function chooseFile(file) {
    setError(''); setResults(null);
    if (!file) return;
    try {
      const parsed = parseRows(await file.arrayBuffer());
      if (!parsed.length) throw new Error('No student rows found.');
      setRows(parsed); setFileName(file.name);
    } catch (cause) {
      setRows([]); setFileName(''); setError(cause.message || 'Could not read this file.');
    }
  }

  async function submit() {
    if (!classId) { setError('Select a Class/Course.'); return; }
    if (!rows.length) { setError('Choose a CSV or Excel file.'); return; }
    const invalid = rows.find((row) => row.fullName.length < 2 || (row.email && !/^\S+@\S+\.\S+$/.test(row.email)) || (row.dateOfBirth && !/^\d{4}-\d{2}-\d{2}$/.test(row.dateOfBirth)) || (!row.email && !(row.registrationNumber && row.dateOfBirth)) || (row.dateOfBirth && !row.registrationNumber));
    if (invalid) { setError(`Check row ${invalid.row}: enter a name, valid optional email, and registration number plus date of birth when email is blank.`); return; }
    try {
      const result = await create.mutateAsync({
        classId,
        ...(batch && { batch }),
        students: rows.map(({ fullName, email, registrationNumber, dateOfBirth }) => ({
          fullName,
          ...(email && { email }),
          ...(registrationNumber && { registrationNumber }),
          ...(dateOfBirth && { dateOfBirth }),
        })),
      });
      setResults(result);
      toast.success(`${result.created} student${result.created === 1 ? '' : 's'} imported`);
    } catch (cause) {
      setError(cause.message || 'Import failed.');
    }
  }

  return (
    <FormDialog open={open} title="Bulk Upload Students" size="wide"
      description="Upload a CSV or Excel file with Full Name and optional Email, Registration Number, and Date of Birth columns. Direct-link students need registration number and date of birth."
      submitLabel={results ? 'Done' : 'Import students'} busy={create.isPending}
      submitDisabled={Boolean(results)} error={error} onSubmit={results ? close : submit} onClose={close}>
      <Field label="Class/Course">
        {({ id }) => <select id={id} className={select} value={classId} onChange={(e) => setClassId(e.target.value)}>
          <option value="">Select a class/course</option>
          {(classes.data ?? []).map((item) => <option key={item.id} value={item.id}>{item.name} ({item.code})</option>)}
        </select>}
      </Field>
      <Field label="Batch" optional>
        {({ id }) => <select id={id} className={select} value={batch} disabled={!classId} onChange={(e) => setBatch(e.target.value)}>
          <option value="">No batch</option>
          {(batches.data ?? []).map((item) => <option key={item.name} value={item.name}
            disabled={Boolean(item.classIds?.length && !item.classIds.includes(classId))}>{item.name}</option>)}
        </select>}
      </Field>
      <Field label="Student file" hint="CSV or XLSX. Full Name is required. Email is optional only when registration number and date of birth are present.">
        {({ id }) => <input id={id} className={input} type="file" accept=".csv,.xlsx,.xls" onChange={(e) => chooseFile(e.target.files?.[0])} />}
      </Field>
      {fileName && <p>{fileName} · {rows.length} student rows</p>}
      {rows.length > 0 && !results && <div className="max-h-48 overflow-auto border border-border">
        <table className="w-full text-left text-sm"><thead><tr><th className="p-2">Name</th><th className="p-2">Email</th><th className="p-2">Registration number</th><th className="p-2">Date of birth</th></tr></thead>
          <tbody>{rows.slice(0, 100).map((row) => <tr key={row.row} className="border-t border-border"><td className="p-2">{row.fullName}</td><td className="p-2">{row.email}</td><td className="p-2">{row.registrationNumber}</td><td className="p-2">{row.dateOfBirth}</td></tr>)}</tbody>
        </table>{rows.length > 100 && <p className="p-2">Showing first 100 rows.</p>}
      </div>}
      {results && <div className="max-h-48 overflow-auto border border-border p-3">
        <p>{results.created} created · {results.results.length - results.created} failed</p>
        {results.results.some((item) => item.temporaryPassword) && <button type="button" className={button('secondary', 'sm')} onClick={() => {
          const rows = [['Full Name', 'Email', 'Registration Number', 'Temporary Password']];
          for (const item of results.results) {
            if (item.temporaryPassword) rows.push([rows[item.row - 1]?.fullName ?? '', item.email, item.registrationNumber ?? '', item.temporaryPassword]);
          }
          const csv = rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(',')).join('\n');
          const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
          const link = document.createElement('a'); link.href = url; link.download = 'student-credentials.csv'; link.click(); URL.revokeObjectURL(url);
        }}>Download platform credentials</button>}
        {results.results.filter((item) => item.status === 'error').map((item) => <p key={item.row} className={fieldError}>Row {item.row} ({item.email}): {item.message}</p>)}
      </div>}
      <button type="button" className={button('secondary', 'sm')} onClick={() => {
        const csv = 'Full Name,Email,Registration Number,Date of Birth\nAsha Kumar,asha@example.com,STU-1001,2010-04-12\nDiya Patel,,STU-1002,2010-08-26\n';
        const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
        link.download = 'students-template.csv'; link.click(); URL.revokeObjectURL(link.href);
      }}>Download CSV template</button>
    </FormDialog>
  );
}
