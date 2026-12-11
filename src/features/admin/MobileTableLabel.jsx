export function MobileTableLabel({ children }) {
  return (
    <span aria-hidden="true" className="mb-1 block text-xs font-medium text-text-muted md:hidden">
      {children}
    </span>
  );
}
