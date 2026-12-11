export function BatchAudienceFields({
  classes,
  selected,
  onChange,
  disabled,
  audience = 'learners',
}) {
  return (
    <fieldset disabled={disabled} className="min-w-0 border border-border p-3">
      <legend className="px-1 text-sm font-semibold">Who can join this batch?</legend>
      <p className="mb-2 text-sm text-text-muted">Leave all unchecked to allow all {audience}.</p>
      <div className="grid max-h-48 grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] gap-2 overflow-auto">
        {classes.map((item) => (
          <label key={item.id ?? item._id} className="flex min-w-0 items-start gap-2 wrap-anywhere">
            <input
              type="checkbox"
              className="mt-0.5 shrink-0"
              name="classIds"
              value={item.id ?? item._id}
              checked={selected?.includes(item.id ?? item._id)}
              onChange={
                onChange
                  ? (event) => onChange(item.id ?? item._id, event.target.checked)
                  : undefined
              }
            />
            {item.name}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
