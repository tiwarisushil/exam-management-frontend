import JoditEditor from 'jodit-react';
import { useMemo } from 'react';

/**
 * Question and option text editor, built on Jodit (jodit-react).
 *
 * The toolbar only offers formatting the sanitizer keeps (bold, italic,
 * underline, sub/superscript for formulas such as H₂O or x², lists and
 * Jodit's symbol palette). Jodit's raw HTML is passed up unchanged so the
 * caret never jumps; it is sanitized when the question is saved
 * (question-model.js) and again on the server, which is the authority.
 *
 * Contract: HTML string in via `value`, HTML string out via `onChange`.
 */

const BLOCK_BUTTONS = [
  'bold',
  'italic',
  'underline',
  '|',
  'subscript',
  'superscript',
  '|',
  'ul',
  'ol',
  '|',
  'symbols',
  '|',
  'eraser',
  'undo',
  'redo',
];

const INLINE_BUTTONS = ['bold', 'italic', 'subscript', 'superscript', 'symbols'];

// Everything that could put markup the sanitizer drops into the editor.
const DISABLED_PLUGINS = [
  'image',
  'image-processor',
  'image-properties',
  'video',
  'file',
  'media',
  'link',
  'iframe',
  'table',
  'table-keyboard-navigation',
  'select-cells',
  'resize-cells',
  'drag-and-drop',
  'drag-and-drop-element',
  'resizer',
  'source',
  'xpath',
  'about',
  'print',
  'speech-recognize',
  'ai-assistant',
].join(',');

export function RichTextEditor({
  value,
  onChange,
  placeholder,
  inline = false,
  readOnly = false,
  minRows = 4,
  id,
  'aria-describedby': describedBy,
  'aria-invalid': invalid,
  label,
}) {
  // Jodit re-initialises when the config object changes, so it is memoised.
  const config = useMemo(
    () => ({
      readonly: readOnly,
      placeholder: placeholder ?? '',
      language: 'en',
      toolbarAdaptive: false,
      toolbarSticky: false,
      buttons: inline ? INLINE_BUTTONS : BLOCK_BUTTONS,
      showCharsCounter: false,
      showWordsCounter: false,
      showXPathInStatusbar: false,
      statusbar: false,
      minHeight: inline ? 40 : Math.round(minRows * 24 + 24),
      height: 'auto',
      enter: inline ? 'BR' : 'P',
      disablePlugins: DISABLED_PLUGINS,
      // Pastes from Word or web pages arrive as plain formatting, not their styles.
      askBeforePasteHTML: false,
      askBeforePasteFromWord: false,
      defaultActionOnPaste: 'insert_clear_html',
      spellcheck: true,
      tabIndex: 0,
    }),
    [readOnly, placeholder, inline, minRows],
  );

  return (
    <div
      id={id}
      className={`rte ${inline ? 'rte-inline' : ''} ${invalid ? 'is-invalid' : ''}`}
      role="group"
      aria-label={label}
      aria-describedby={describedBy}
      aria-invalid={invalid}
    >
      <JoditEditor
        value={value ?? ''}
        config={config}
        onChange={(html) => {
          // Jodit also fires on init; only real edits should mark the form dirty.
          if (html !== (value ?? '')) onChange(html);
        }}
      />
    </div>
  );
}
