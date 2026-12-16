import { Download, FileText } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../api/client.js';
import { Spinner } from '../../components/Spinner.jsx';
import { useToast } from '../../components/useToast.js';
import { button, cn } from '../../lib/ui.js';

import { PaperPdfDialog } from './PaperPdfDialog.jsx';
import { PrintHeaderDialog, defaultPrintHeader } from './PrintHeaderDialog.jsx';

const PAPER_ACTIONS = [
  { id: 'view', label: 'View PDF', icon: FileText },
  { id: 'download', label: 'Download PDF', icon: Download },
];

const HEADER_FIELDS = ['title', 'subtitle', 'time', 'maxMarks', 'note'];

function headerValues(header) {
  return Object.fromEntries(HEADER_FIELDS.map((name) => [name, header?.[name] ?? '']));
}

export function usePaperPdfActions(resource) {
  const toast = useToast();
  const [preparing, setPreparing] = useState(null);
  const [preview, setPreview] = useState(null);
  // { exam, action, paper, firstTime } while the print header form is open.
  const [headerRequest, setHeaderRequest] = useState(null);
  const [savingHeader, setSavingHeader] = useState(false);
  const [headerError, setHeaderError] = useState(null);

  async function output(exam, action, paper) {
    const { createPaperPdf } = await import('../../features/exams/paper-pdf.js');
    const pdf = await createPaperPdf(paper);
    if (action === 'view') {
      setPreview({ blob: pdf.blob, title: exam.title, exam, paper });
      return;
    }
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

  async function preparePaper(exam, action) {
    setPreparing({ id: exam.id, action });
    // Start loading the PDF renderer while the paper is fetched.
    import('../../features/exams/paper-pdf.js').catch(() => {});
    try {
      const { data } = await api.get(`/${resource}/${exam.id}`, { query: { view: 'paper' } });
      if (!data.printHeader) {
        setHeaderRequest({ exam, action, paper: data, firstTime: true });
        return;
      }
      await output(exam, action, data);
    } catch (error) {
      toast.error(`Could not ${action} the paper PDF`, error.message);
    } finally {
      setPreparing(null);
    }
  }

  async function saveHeader(values) {
    const { exam, action, paper } = headerRequest;
    setSavingHeader(true);
    setHeaderError(null);
    let printHeader;
    try {
      ({ data: printHeader } = await api.patch(`/${resource}/${exam.id}/print-header`, values));
    } catch (error) {
      setHeaderError(error.message);
      setSavingHeader(false);
      return;
    }
    setHeaderRequest(null);
    setSavingHeader(false);
    setPreparing({ id: exam.id, action });
    try {
      await output(exam, action, { ...paper, printHeader });
    } catch (error) {
      toast.error(`Could not ${action} the paper PDF`, error.message);
    } finally {
      setPreparing(null);
    }
  }

  function closeHeader() {
    setHeaderRequest(null);
    setHeaderError(null);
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
    dialog: (
      <>
        {preview && !headerRequest && (
          <PaperPdfDialog
            preview={preview}
            onClose={() => setPreview(null)}
            onEditHeader={() =>
              setHeaderRequest({
                exam: preview.exam,
                action: 'view',
                paper: preview.paper,
                firstTime: false,
              })
            }
          />
        )}
        {headerRequest && (
          <PrintHeaderDialog
            initial={
              headerRequest.paper.printHeader
                ? headerValues(headerRequest.paper.printHeader)
                : defaultPrintHeader(headerRequest.paper, headerRequest.exam)
            }
            firstTime={headerRequest.firstTime}
            busy={savingHeader}
            error={headerError}
            onSubmit={saveHeader}
            onClose={closeHeader}
          />
        )}
      </>
    ),
  };
}
