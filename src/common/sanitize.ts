import sanitizeHtml from 'sanitize-html';

const opts: sanitizeHtml.IOptions = {
  allowedTags: ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'ul', 'ol', 'li', 'h2', 'h3', 'h4', 'blockquote', 'a', 'img', 'hr', 'span'],
  allowedAttributes: { a: ['href', 'target', 'rel'], img: ['src', 'alt'], span: [] },
  allowedSchemes: ['http', 'https', 'mailto', 'tel'],
  allowedSchemesByTag: { img: ['http', 'https'] },
  allowProtocolRelative: false,
  transformTags: {
    a: (tag, attribs) => ({ tagName: 'a', attribs: { ...attribs, target: '_blank', rel: 'noopener noreferrer' } }),
  },
  exclusiveFilter: undefined,
};
/** Làm sạch HTML rich-text (chống XSS). Ảnh nội bộ dạng /uploads/... được giữ lại. */
export function cleanHtml(html: string): string {
  const keepRelative = html.replace(/<img([^>]*?)src="\/(uploads|assets)\//g, '<img$1src="https://__LOCAL__/$2/');
  const out = sanitizeHtml(keepRelative, opts);
  return out.replace(/https:\/\/__LOCAL__\//g, '/');
}
export const plain = (s: string) => sanitizeHtml(s, { allowedTags: [], allowedAttributes: {} });
