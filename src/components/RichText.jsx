import { sanitizeRichText } from '../lib/rich-text.js';

/**
 * Renders question or option rich text. The HTML is re-sanitized here even
 * though the server already did, so a bug or old record can never inject
 * markup into the page.
 */
export function RichText({ html, inline = false, className = '' }) {
  const safe = sanitizeRichText(html, { inline }).html;
  const Tag = inline ? 'span' : 'div';
  return <Tag className={`rich-text ${className}`} dangerouslySetInnerHTML={{ __html: safe }} />;
}
