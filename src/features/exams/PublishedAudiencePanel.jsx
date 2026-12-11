import { useId, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '../../api/client.js';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Spinner } from '../../components/Spinner.jsx';
import { useToast } from '../../components/useToast.js';
import { attemptKeys } from '../attempts/queries.js';
import { button, cn } from '../../lib/ui.js';
import { AudienceStudentList } from './AudienceStudentList.jsx';
import { examKeys } from './queries.js';

const modeLabels = {
  assigned: 'Assigned students, batches and classes',
  self_enrolment: 'Self-enrolment is open to organisation students',
  all: 'All organisation students',
  groups: 'Selected batches and classes',
  platform: 'Learners who meet the mock’s plan and academic requirements',
};

export function PublishedAudiencePanel({ paperId, isMock = false }) {
  const [open, setOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const panelId = useId();
  const toast = useToast();
  const client = useQueryClient();
  const resource = isMock ? 'mock-exams' : 'exams';
  const path = `/${resource}/${paperId}/audience`;
  const queryKey = isMock ? [resource, 'published-audience', paperId] : examKeys.audience(paperId);
  const audience = useQuery({
    queryKey,
    queryFn: async () => (await api.get(path)).data,
    enabled: open,
  });

  function updateSelection(ids, selected) {
    setSelectedIds((previous) => {
      const next = new Set(previous);
      for (const id of ids) {
        if (selected) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  }

  const changeBan = useMutation({
    mutationFn: async ({ studentIds, banned }) =>
      (await api.patch(`${path}/students`, { studentIds, banned })).data,
    onSuccess: async ({ studentIds, banned }, { fullName }) => {
      const changed = new Set(studentIds);
      const updateStudent = (student) =>
        changed.has(student.id) ? { ...student, banned } : student;
      updateSelection(studentIds, false);
      client.setQueryData(
        queryKey,
        (current) =>
          current && {
            ...current,
            students: current.students.map(updateStudent),
            outsideAudience: current.outsideAudience.map(updateStudent),
          },
      );
      const action = banned ? 'banned' : 'unbanned';
      toast.success(
        fullName
          ? `${fullName} was ${action}`
          : `${studentIds.length} ${studentIds.length === 1 ? 'student' : 'students'} ${action}`,
      );

      await Promise.all([
        client.invalidateQueries({ queryKey }),
        client.invalidateQueries({ queryKey: [resource, 'detail', paperId] }),
        client.invalidateQueries({ queryKey: [resource, 'assignments', paperId] }),
        client.invalidateQueries({ queryKey: attemptKeys.mine }),
        client.invalidateQueries({ queryKey: attemptKeys.catalog }),
      ]);
    },
  });

  function banButton(student) {
    const action = student.banned ? 'Unban' : 'Ban';
    return (
      <button
        type="button"
        className={cn(button(student.banned ? 'secondary' : 'danger'), 'shrink-0')}
        disabled={changeBan.isPending}
        aria-label={`${action} ${student.fullName}${student.email ? ` (${student.email})` : ''}`}
        onClick={() =>
          changeBan.mutate({
            studentIds: [student.id],
            banned: !student.banned,
            fullName: student.fullName,
          })
        }
      >
        {action}
      </button>
    );
  }

  const data = audience.data;
  const selectedStudents = data
    ? [...data.students, ...data.outsideAudience].filter(({ id }) => selectedIds.has(id))
    : [];
  const toBan = selectedStudents.filter(({ banned }) => !banned).map(({ id }) => id);
  const toUnban = selectedStudents.filter(({ banned }) => banned).map(({ id }) => id);
  const selection = { ids: selectedIds, disabled: changeBan.isPending, onChange: updateSelection };
  return (
    <div className="grid gap-3">
      <button
        type="button"
        className={cn(button('secondary'), 'justify-self-start')}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
      >
        {open ? 'Hide audience' : 'Manage audience'}
      </button>
      <div id={panelId} hidden={!open}>
        {open && (
          <section
            className="grid gap-3 border border-border p-3 text-sm"
            aria-label="Published audience"
          >
            <ErrorNotice
              error={audience.error}
              title="Could not load audience"
              onRetry={audience.refetch}
            />
            <ErrorNotice error={changeBan.error} title="Could not update student access" />
            {audience.isPending && <Spinner label="Loading audience" />}
            {data && (
              <>
                <div className="grid gap-1">
                  <h3 className="font-semibold">Audience</h3>
                  <p>{modeLabels[data.mode]}</p>
                  {!!data.batches?.length && <p>Batches · {data.batches.join(', ')}</p>}
                  {!!data.classes?.length && (
                    <p>Classes · {data.classes.map(({ name }) => name).join(', ')}</p>
                  )}
                  {!!data.assignedStudentCount && (
                    <p>Direct assignments · {data.assignedStudentCount}</p>
                  )}
                  <p aria-live="polite" className="font-semibold">
                    {
                      data.students.filter(({ banned, status }) => !banned && status === 'active')
                        .length
                    }{' '}
                    eligible ·{' '}
                    {data.students.filter(({ banned }) => banned).length +
                      data.outsideAudience.filter(({ banned }) => banned).length}{' '}
                    banned
                  </p>
                </div>
                {selectedStudents.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 border-y border-border py-2">
                    <span className="font-semibold" role="status">
                      {selectedStudents.length} selected
                    </span>
                    <button
                      type="button"
                      className={button('danger')}
                      disabled={!toBan.length || changeBan.isPending}
                      onClick={() => changeBan.mutate({ studentIds: toBan, banned: true })}
                    >
                      Ban selected ({toBan.length})
                    </button>
                    <button
                      type="button"
                      className={button('secondary')}
                      disabled={!toUnban.length || changeBan.isPending}
                      onClick={() => changeBan.mutate({ studentIds: toUnban, banned: false })}
                    >
                      Unban selected ({toUnban.length})
                    </button>
                    <button
                      type="button"
                      className={button('secondary', 'sm')}
                      disabled={changeBan.isPending}
                      onClick={() => setSelectedIds(new Set())}
                    >
                      Clear selection
                    </button>
                  </div>
                )}
                <AudienceStudentList
                  students={data.students}
                  renderAction={banButton}
                  selection={selection}
                />
                {data.outsideAudience.length > 0 && (
                  <div className="grid gap-2">
                    <h4 className="font-semibold">
                      Active attempts and bans outside the current audience
                    </h4>
                    <AudienceStudentList
                      students={data.outsideAudience}
                      renderAction={banButton}
                      selection={selection}
                    />
                  </div>
                )}
              </>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
