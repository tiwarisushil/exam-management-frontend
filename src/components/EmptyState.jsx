export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center gap-2.5 px-6 pt-10 pb-11 text-center">
      {Icon && (
        <span
          className="mb-1 inline-flex size-11 items-center justify-center rounded-full bg-tone-green-bg text-tone-green-fg"
          aria-hidden="true"
        >
          <Icon size={22} />
        </span>
      )}
      <h2 className="text-base font-[650]">{title}</h2>
      {description && <p className="mb-1.5 max-w-[460px] text-text-muted">{description}</p>}
      {action}
    </div>
  );
}
