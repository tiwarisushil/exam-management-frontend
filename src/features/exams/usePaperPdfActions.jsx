import { Download, FileText } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../api/client.js';
import { Spinner } from '../../components/Spinner.jsx';
import { useToast } from '../../components/useToast.js';
import { button, cn } from '../../lib/ui.js';

import { PaperPdfDialog } from './PaperPdfDialog.jsx';

const PAPER_ACTIONS = [
  { id: 'view', label: 'View PDF', icon: FileText },
  { id: 'download', label: 'Download PDF', icon: Download },
];

export function usePaperPdfActions(resource) {
  const toast = useToast();
  const [preparing, setPreparing] = useState(null);
  const [preview, setPreview] = useState(null);
  async function preparePaper(exam, action) {
    setPreparing({ id: exam.id, action });
    try {
      const [{ createPaperPdf }, { data }] = await Promise.all([
        import('../../features/exams/paper-pdf.js'),
        api.get(`/${resource}/${exam.id}`, { query: { view: 'paper' } }),
      ]);
      const pdf = await createPaperPdf(data);
      if (action === 'view') {
        setPreview({ blob: pdf.blob, title: exam.title });
      } else {
        const url = URL.createObjectURL(pdf.blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = pdf.filename;
        document.body.append(link);
        try {
          link.click();
        } finally {
          link.remove();
          window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
        }
      }
    } catch (error) {
      toast.error(`Could not ${action} the paper PDF`, error.message);
    } finally {
      setPreparing(null);
    }
  }

  function buttons(exam, { fillOnMobile = false } = {}) {
    return (
      <div className={cn('flex flex-wrap gap-2', fillOnMobile && 'max-md:grid max-md:grid-cols-2')}>
        {PAPER_ACTIONS.map(({ id, label, icon: Icon }) => {
          const busy = preparing?.id === exam.id && preparing.action === id;
          return (
            <button
              key={id}
              className={cn(
                button('secondary', 'sm'),
                'whitespace-nowrap',
                fillOnMobile && 'max-md:h-11 max-md:gap-1 max-md:px-1',
              )}
              type="button"
              disabled={!exam.questionCount || preparing !== null}
              aria-busy={busy}
              onClick={(event) => {
                event.stopPropagation();
                void preparePaper(exam, id);
              }}
            >
              {busy ? <Spinner size={14} /> : <Icon size={16} aria-hidden="true" />}
              {label}
            </button>
          );
        })}
      </div>
    );
  }
  return {
    buttons,
    dialog: preview && <PaperPdfDialog preview={preview} onClose={() => setPreview(null)} />,
  };
}
