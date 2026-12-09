import { createContext, useContext, useEffect } from 'react';
import { useLocation } from 'react-router';

export const BreadcrumbTitleContext = createContext(null);

export function useBreadcrumbTitle(label, parentTitle) {
  const { pathname } = useLocation();
  const setTitle = useContext(BreadcrumbTitleContext)?.setTitle;

  useEffect(() => {
    const text = label?.trim();
    if (!text || !setTitle) return;
    const title = { pathname, label: text, parentTitle };
    setTitle(title);
    return () => setTitle((current) => (current === title ? null : current));
  }, [label, parentTitle, pathname, setTitle]);
}
