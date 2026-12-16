import { Check, Search, Users } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { PERMISSIONS, useAuth } from '../../auth/useAuth.js';
import { api } from '../../api/client.js';
import { ChipSelect } from '../../components/ChipSelect.jsx';
import { DetailEditToggle } from '../../components/DetailEditToggle.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Spinner } from '../../components/Spinner.jsx';
import { useToast } from '../../components/useToast.js';
import { initials, pluralize } from '../../lib/format.js';
import {
  avatar,
  button,
  card,
  cardHead,
  cn,
  field,
  fieldHintInline,
  fieldLabel,
  muted,
  personName,
  personText,
  pickCheck,
  pickList,
  pickRow,
  rowBetween,
  searchField,
  searchIcon,
  searchInput,
  sectionTitle,
  small,
  strong,
} from '../../lib/ui.js';
import { useDebouncedValue } from '../../lib/useDebouncedValue.js';
import { useUsers } from '../admin/queries.js';
import { AudienceStudentList } from './AudienceStudentList.jsx';
import { useAssignableBatches, useSetExamAssignments } from './queries.js';

/** Batches for most cases, plus individual students for admins (who can list accounts). */
export function AssignmentsPanel({ exam, assignments, canEdit = false, editable }) {
  const allowed = canEdit || editable;
  const { can } = useAuth();
  const toast = useToast();
  const batches = useAssignableBatches();
  const save = useSetExamAssignments(exam.id);
  const [editing, setEditing] = useState(false);
  const isEditing = allowed && editing;

  const [selectedBatches, setSelectedBatches] = useState(() =>
    assignments.batches.map((entry) => entry.batch),
  );
  const [students, setStudents] = useState(
    () => new Map(assignments.students.map((student) => [student.id, student])),
  );
  const [excludedStudentIds, setExcludedStudentIds] = useState(
    () => new Set(assignments.excludedStudentIds ?? []),
  );
  const batchRoster = useQuery({
    queryKey: ['exams', exam.id, 'assignment-roster', selectedBatches],
    queryFn: async () => (await api.post('/exams/audience-students', {
      batches: selectedBatches,
      classIds: [],
    })).data,
    enabled: isEditing && selectedBatches.length > 0,
  });

  function cancelEditing() {
    setSelectedBatches(assignments.batches.map((entry) => entry.batch));
    setStudents(new Map(assignments.students.map((student) => [student.id, student])));
    setExcludedStudentIds(new Set(assignments.excludedStudentIds ?? []));
    setEditing(false);
  }

  const original = [
    assignments.batches
      .map((entry) => entry.batch)
      .sort()
      .join(),
    assignments.students
      .map((student) => student.id)
      .sort()
      .join(),
  ].join('|');
  const current = [[...selectedBatches].sort().join(), [...students.keys()].sort().join()].join(
    '|',
  );
  const originalExclusions = [...(assignments.excludedStudentIds ?? [])].sort().join();
  const currentExclusions = [...excludedStudentIds].sort().join();
  const dirty = original !== current || originalExclusions !== currentExclusions;
  const currentReachedIds = new Set([
    ...[...students.values()]
      .filter((student) => student.status === 'active')
      .map((student) => student.id),
    ...(batchRoster.data ?? [])
      .filter((student) => student.status === 'active')
      .map((student) => student.id),
  ]);
  const currentReachedCount = [...currentReachedIds].filter(
    (studentId) => !excludedStudentIds.has(studentId),
  ).length;

  // Batches assigned earlier may since have emptied out; keep them visible so they can be removed.
  const batchOptions = [
    ...(batches.data ?? []).map((entry) => ({
      value: entry.batch,
      label: entry.label ?? entry.batch,
      meta: entry.studentCount,
    })),
    ...assignments.batches
      .filter((entry) => !(batches.data ?? []).some((option) => option.batch === entry.batch))
      .map((entry) => ({ value: entry.batch, label: entry.batch, meta: 0 })),
  ];

  async function submit() {
    try {
      const result = await save.mutateAsync({
        batches: selectedBatches,
        studentIds: [...students.keys()],
        excludedStudentIds: [...excludedStudentIds],
      });
      toast.success(
        'Students assigned',
        `${pluralize(result.reachableStudents, 'student')} can sit this exam.`,
      );
      setEditing(false);
    } catch (error) {
      const empty = error.details?.emptyBatches;
      toast.error(
        'Could not save assignments',
        empty?.length
          ? `These batches have no active students: ${empty.join(', ')}`
          : error.message,
      );
    }
  }

  return (
    <section className={card} aria-labelledby="assign-heading">
      <div className={cardHead}>
        <h2 id="assign-heading" className={sectionTitle}>
          <Users size={18} aria-hidden="true" />
          Who Can Sit This Exam
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          <span className="whitespace-nowrap text-text-muted">
            <span className={strong} aria-live="polite">
              {isEditing ? currentReachedCount : assignments.reachableStudents}
            </span>{' '}
            students reached
          </span>
          <DetailEditToggle
            editing={editing}
            onEdit={() => setEditing(true)}
            onCancel={cancelEditing}
            canEdit={allowed}
            editLabel="Edit assignments"
            hint={
              allowed
                ? undefined
                : 'Assignments are closed because the exam window has ended or the exam is archived.'
            }
          />
        </div>
      </div>
      <p className={cn(muted, small)}>
        Assign batches or individual students who may sit this exam.
      </p>

      <div className={field}>
        <span className={fieldLabel}>
          Batches{' '}
          <span className={fieldHintInline}>
            Every active student in the batch, including later joiners
          </span>
        </span>
        {batches.isPending ? (
          <Spinner />
        ) : (
          <ChipSelect
            label="Batches"
            options={batchOptions}
            value={selectedBatches}
            onChange={setSelectedBatches}
            disabled={!isEditing}
            emptyText="No batches yet. Students get a batch when their account is created."
          />
        )}
      </div>

      {can(PERMISSIONS.USER_MANAGE) ? (
        <StudentPicker students={students} setStudents={setStudents} editable={isEditing} />
      ) : (
        assignments.students.length > 0 && (
          <p className={cn(muted, small)}>
            Plus {pluralize(assignments.students.length, 'individually assigned student')}. Ask an
            admin to change those.
          </p>
        )
      )}

      {isEditing && selectedBatches.length > 0 && (
        <div className={field}>
          <span className={fieldLabel}>Students in selected batches</span>
          <p className={cn(muted, small)}>
            Ban individual students here while keeping the rest of their batch assigned.
          </p>
          <ErrorNotice error={batchRoster.error} title="Could Not Load Batch Students" />
          {batchRoster.isPending ? (
            <Spinner label="Loading selected batch students" />
          ) : batchRoster.data?.length ? (
            <AudienceStudentList
              students={batchRoster.data.map((student) => ({
                ...student,
                banned: excludedStudentIds.has(student.id),
              }))}
              renderAction={(student) => {
                const banned = excludedStudentIds.has(student.id);
                return (
                  <button
                    type="button"
                    className={button(banned ? 'secondary' : 'danger', 'sm')}
                    disabled={save.isPending}
                    onClick={() => setExcludedStudentIds((currentIds) => {
                      const next = new Set(currentIds);
                      if (banned) next.delete(student.id);
                      else next.add(student.id);
                      return next;
                    })}
                  >
                    {banned ? 'Unban' : 'Ban'}
                  </button>
                );
              }}
            />
          ) : (
            <p className={cn(muted, small)}>No students found in the selected batches.</p>
          )}
        </div>
      )}

      {isEditing && (
        <div className={rowBetween}>
          <span className={cn(muted, small)}>{dirty ? 'Unsaved changes' : 'Saved'}</span>
          <div className="flex gap-2">
            <button type="button" className={button('secondary')} onClick={cancelEditing}>
              Cancel
            </button>
            <button
              type="button"
              className={button('primary')}
              onClick={submit}
              disabled={!dirty || save.isPending}
            >
              {save.isPending ? 'Saving…' : 'Save assignments'}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

function StudentPicker({ students, setStudents, editable }) {
  const [search, setSearch] = useState('');
  const debounced = useDebouncedValue(search.trim(), 300);
  const results = useUsers(
    { role: 'student', status: 'active', limit: 10, search: debounced || undefined },
    { enabled: debounced.length >= 2 },
  );

  function toggle(student) {
    setStudents((current) => {
      const next = new Map(current);
      if (next.has(student.id)) next.delete(student.id);
      else next.set(student.id, student);
      return next;
    });
  }

  const list = debounced.length >= 2 ? (results.data?.data ?? []) : [];

  return (
    <div className={field}>
      <span className={fieldLabel}>
        Individual students{' '}
        <span className={fieldHintInline}>For students outside an assigned batch</span>
      </span>

      {students.size > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="Selected students">
          {[...students.values()].map((student) => (
            <li key={student.id}>
              <button
                type="button"
                className="inline-flex h-[30px] items-center gap-1.5 border border-primary-soft-border bg-primary-soft px-2.5 text-[13px] font-semibold text-primary-ink hover:not-disabled:border-primary"
                onClick={() => toggle(student)}
                disabled={!editable}
              >
                {student.fullName}
                {student.batch && <span className={muted}> · {student.batch}</span>}
                <span aria-hidden="true">×</span>
                <span className="sr-only">Remove</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {editable && (
        <>
          <label className={searchInput}>
            <Search size={16} className={searchIcon} aria-hidden="true" />
            <span className="sr-only">Search students</span>
            <input
              className={searchField}
              type="search"
              placeholder="Type at least 2 characters of a name or email"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <ErrorNotice error={results.error} title="Couldn't Search Students" />
          {list.length > 0 && (
            <ul className={pickList}>
              {list.map((student) => {
                const on = students.has(student.id);
                return (
                  <li key={student.id}>
                    <button
                      type="button"
                      className={pickRow(on)}
                      onClick={() => toggle(student)}
                      aria-pressed={on}
                    >
                      <span className={pickCheck(on)} aria-hidden="true">
                        {on && <Check size={14} strokeWidth={3} />}
                      </span>
                      <span className={avatar.sm} aria-hidden="true">
                        {initials(student.fullName)}
                      </span>
                      <span className={cn(personText, 'flex-1')}>
                        <span className={personName}>{student.fullName}</span>
                        <span className={cn(muted, small)}>{student.email}</span>
                      </span>
                      <span className="whitespace-nowrap text-xs text-text-subtle">
                        {student.batch}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {debounced.length >= 2 && results.data && list.length === 0 && (
            <p className={cn(muted, small)}>No active students match.</p>
          )}
        </>
      )}
    </div>
  );
}
