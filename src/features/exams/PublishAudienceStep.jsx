import { ArrowLeft } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';

import { api } from '../../api/client.js';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Spinner } from '../../components/Spinner.jsx';
import { useClassCatalog } from '../admin/queries.js';
import { useAssignableBatches } from './queries.js';
import { button, card, cn, input, rowBetween } from '../../lib/ui.js';
import { AudienceStudentList } from './AudienceStudentList.jsx';

function GroupOptions({ label, options, selected, onChange }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1 font-semibold">{label}</legend>
      <div className="grid gap-2">
        {options.length === 0 && <span className="text-text-muted">None available</span>}
        {options.map(({ id, name }) => (
          <label key={id} className="flex items-start gap-2">
            <input
              className="mt-1"
              type="checkbox"
              checked={selected.includes(id)}
              onChange={() =>
                onChange(
                  selected.includes(id)
                    ? selected.filter((value) => value !== id)
                    : [...selected, id],
                )
              }
            />
            <span>{name}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function PublishAudienceStep({
  paper,
  isMock = false,
  platform = false,
  assignedBatches = [],
  currentAudienceReady = true,
  fixedAudience = false,
  audienceCount = 0,
  description,
  busy,
  ready,
  error,
  onPublish,
  onBack,
}) {
  const kind = isMock ? 'mock-exams' : 'exams';
  const initialAudience = paper.organisationAudience;
  const [mode, setMode] = useState(
    fixedAudience
      ? 'current'
      : isMock && !platform
      ? initialAudience?.batches?.length || initialAudience?.classIds?.length
        ? 'groups'
        : 'all'
      : currentAudienceReady
        ? 'current'
        : 'groups',
  );
  const [batchSelection, setBatchSelection] = useState(initialAudience?.batches ?? assignedBatches);
  const [classSelection, setClassSelection] = useState(initialAudience?.classIds ?? []);
  const [excluded, setExcluded] = useState(() => new Set(paper.excludedStudentIds));
  const titleId = useId();
  const modeId = useId();
  const stepRef = useRef(null);
  const titleRef = useRef(null);
  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
    stepRef.current?.scrollIntoView({ block: 'start' });
  }, []);

  const choosingGroups = mode === 'groups';
  const batches = useAssignableBatches({ enabled: choosingGroups });
  const classes = useClassCatalog({ enabled: choosingGroups });
  const classOptions = classes.data ?? [];
  const classCodes = new Set(classOptions.map(({ code }) => code));
  const groups = {
    batches: batchSelection.filter((batch) => !classCodes.has(batch)),
    classIds: [
      ...new Set([
        ...classSelection,
        ...classOptions.filter(({ code }) => batchSelection.includes(code)).map(({ id }) => id),
      ]),
    ],
  };
  const haveOptions = Boolean(batches.data && classes.data);
  const haveGroups = groups.batches.length > 0 || groups.classIds.length > 0;
  const roster = useQuery({
    queryKey: [kind, 'audience-students', groups],
    queryFn: async () => (await api.post(`/${kind}/audience-students`, groups)).data,
    enabled: choosingGroups && haveOptions && haveGroups,
  });

  const students = roster.data;
  const excludedStudentIds =
    students?.filter(({ id }) => excluded.has(id)).map(({ id }) => id) ?? [];
  const eligibleCount =
    students?.filter(({ id, status }) => status === 'active' && !excluded.has(id)).length ?? 0;
  const audienceReady = choosingGroups
    ? haveOptions &&
      haveGroups &&
      roster.isSuccess &&
      !roster.isFetching &&
      (isMock || eligibleCount > 0)
    : mode !== 'current' || currentAudienceReady;

  function toggleStudent(id) {
    setExcluded((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <section
      ref={stepRef}
      className={cn(
        card,
        'scroll-mt-16 lg:h-[calc(100dvh-1.5rem)] lg:min-h-[32rem] lg:scroll-mt-3',
      )}
      aria-labelledby={titleId}
    >
      <header className="grid shrink-0 gap-1">
        <h2 id={titleId} ref={titleRef} tabIndex={-1} className="text-xl font-semibold">
          Choose Audience
        </h2>
        <p className="text-sm text-text-muted">{description}</p>
      </header>
      <fieldset
        className={cn(
          'grid min-h-0 min-w-0 gap-6 text-sm lg:flex-1 lg:grid-rows-[minmax(0,1fr)]',
          choosingGroups && 'lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]',
        )}
        disabled={busy}
      >
        <div className="grid min-w-0 content-start gap-4 lg:overflow-y-auto">
          {fixedAudience ? (
            <div className="grid gap-2">
              <p>
                Students are selected in the <strong>Students</strong> tab. This exam will use the
                saved assignments.
              </p>
              {audienceCount > 0 && (
                <p className="text-text-muted">{audienceCount} students are currently assigned.</p>
              )}
              {!currentAudienceReady && (
                <p className="text-text-muted">
                  No students are assigned yet. Add students in the Students tab before publishing.
                </p>
              )}
            </div>
          ) : platform ? (
            <p>Audience follows the plans and academic eligibility in the Access tab.</p>
          ) : (
            <label className="grid gap-1 font-semibold" htmlFor={modeId}>
              Audience
              <select
                id={modeId}
                className={cn(input, 'w-full max-w-md')}
                value={mode}
                onChange={(event) => setMode(event.target.value)}
              >
                {isMock ? (
                  <option value="all">All organisation students</option>
                ) : (
                  <option value="current">Existing assignments and enrolment settings</option>
                )}
                <option value="groups">Selected batches and classes</option>
              </select>
            </label>
          )}
          {!fixedAudience && mode === 'current' && !currentAudienceReady && (
            <p className="text-text-muted">
              Assign students or choose batches and classes.
            </p>
          )}
          {!fixedAudience && choosingGroups && (
            <>
              {!isMock && (
                <p className="text-text-muted">
                  This replaces existing assignments for this exam.
                </p>
              )}
              <ErrorNotice
                error={batches.error}
                title="Could Not Load Batches"
                onRetry={batches.refetch}
              />
              <ErrorNotice
                error={classes.error}
                title="Could Not Load Classes"
                onRetry={classes.refetch}
              />
              {(batches.isPending || classes.isPending) && (
                <Spinner label="Loading batches and classes" />
              )}
              {haveOptions && (
                <div className="grid grid-cols-2 gap-4">
                  <GroupOptions
                    label="Batches"
                    options={[
                      ...batches.data
                        .filter(({ batch }) => !classCodes.has(batch))
                        .map(({ batch, label }) => ({ id: batch, name: label ?? batch })),
                      ...groups.batches
                        .filter((batch) => !batches.data.some((item) => item.batch === batch))
                        .map((batch) => ({ id: batch, name: batch })),
                    ]}
                    selected={groups.batches}
                    onChange={(selected) => {
                      setBatchSelection(selected);
                      setClassSelection(groups.classIds);
                    }}
                  />
                  <GroupOptions
                    label="Classes"
                    options={[
                      ...classOptions,
                      ...groups.classIds
                        .filter((id) => !classOptions.some((item) => item.id === id))
                        .map((id) => ({ id, name: 'Unavailable class' })),
                    ]}
                    selected={groups.classIds}
                    onChange={(selected) => {
                      setBatchSelection(groups.batches);
                      setClassSelection(selected);
                    }}
                  />
                </div>
              )}
            </>
          )}
        </div>
        {!fixedAudience && choosingGroups && (
          <div className="flex min-h-0 min-w-0 flex-col gap-3 border-t border-border pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
            <h3 className="font-semibold">Students</h3>
            {haveOptions && !haveGroups && (
              <p className="text-text-muted">Select a batch or class to see its students.</p>
            )}
            {haveGroups && haveOptions && roster.isFetching && <Spinner label="Loading students" />}
            <ErrorNotice
              error={roster.error}
              title="Could Not Load Students"
              onRetry={roster.refetch}
            />
            {haveGroups && students && (
              <>
                <p className="text-text-muted" aria-live="polite">
                  {eligibleCount} eligible · {excludedStudentIds.length} banned
                </p>
                <AudienceStudentList
                  students={students}
                  heightClass="max-h-[65dvh] lg:min-h-0 lg:max-h-none lg:flex-1"
                  empty="No students in the selected batches or classes."
                  renderAction={({ id, fullName, email }) => (
                    <label className="flex shrink-0 items-center gap-1.5">
                      <input
                        type="checkbox"
                        aria-label={`Ban ${fullName}${email ? ` (${email})` : ''}`}
                        checked={excluded.has(id)}
                        onChange={() => toggleStudent(id)}
                      />
                      Ban
                    </label>
                  )}
                />
              </>
            )}
          </div>
        )}
      </fieldset>
      <ErrorNotice error={error} title="Could Not Publish" />
      <footer
        className={cn(
          rowBetween,
          'sticky bottom-0 z-10 shrink-0 border-t border-border bg-surface pt-3',
        )}
      >
        <button type="button" className={button('secondary')} disabled={busy} onClick={onBack}>
          <ArrowLeft size={16} aria-hidden="true" />
          Back
        </button>
        <button
          type="button"
          className={button('primary')}
          disabled={!ready || !audienceReady || busy}
          onClick={() => onPublish(fixedAudience
            ? { mode: 'current' }
            : choosingGroups
              ? { mode, ...groups, excludedStudentIds }
              : { mode })}
        >
          {busy ? 'Publishing…' : isMock ? 'Publish mock exam' : 'Publish exam'}
        </button>
      </footer>
    </section>
  );
}
