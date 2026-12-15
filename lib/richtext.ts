// Post bodies are TipTap (ProseMirror) JSON. Nothing a user typed is ever stored or rendered as HTML:
// `sanitize` keeps only allowlisted nodes, marks and attributes, and `render` builds HTML that escapes every string.

export type RichMark = { type: string; attrs?: Record<string, unknown> };
export type RichNode = { type: string; attrs?: Record<string, unknown>; content?: RichNode[]; marks?: RichMark[]; text?: string };
export type RichDoc = { type: 'doc'; content: RichNode[] };

export const emptyDoc = (): RichDoc => ({ type: 'doc', content: [{ type: 'paragraph' }] });

const BLOCKS = new Set(['paragraph', 'heading', 'bulletList', 'orderedList', 'listItem', 'blockquote', 'codeBlock', 'horizontalRule', 'image']);
const INLINE = new Set(['text', 'hardBreak']);
const MARKS = new Set(['bold', 'italic', 'strike', 'code', 'link']);
/** Only images uploaded here, so a post can't embed tracking pixels or someone else's content. */
export const ASSET_SRC = /^\/api\/assets\/[0-9a-f]{32}$/;

export function safeUrl(href: unknown): string | null {
  if (typeof href !== 'string' || href.length > 2000) return null;
  try {
    const u = new URL(href);
    return ['http:', 'https:', 'mailto:'].includes(u.protocol) ? u.href : null;
  } catch { return null; }
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');

function cleanMarks(marks: unknown): RichMark[] | undefined {
  if (!Array.isArray(marks)) return undefined;
  const out: RichMark[] = [];
  for (const m of marks) {
    if (!m || !MARKS.has(m.type) || out.some((x) => x.type === m.type)) continue;
    if (m.type === 'link') {
      const href = safeUrl(m.attrs?.href);
      if (href) out.push({ type: 'link', attrs: { href } });
    } else out.push({ type: m.type });
  }
  return out.length ? out : undefined;
}

function cleanNode(n: any, depth: number): RichNode | null {
  if (!n || typeof n.type !== 'string' || depth > 12) return null;
  if (n.type === 'text') {
    const text = str(n.text, 20000);
    if (!text) return null;
    const marks = cleanMarks(n.marks);
    return marks ? { type: 'text', text, marks } : { type: 'text', text };
  }
  if (n.type === 'hardBreak' || n.type === 'horizontalRule') return { type: n.type };
  if (n.type === 'image') {
    const src = str(n.attrs?.src, 100);
    return ASSET_SRC.test(src) ? { type: 'image', attrs: { src, alt: str(n.attrs?.alt, 300) } } : null;
  }
  if (!BLOCKS.has(n.type)) return null;
  const node: RichNode = { type: n.type };
  if (n.type === 'heading') node.attrs = { level: n.attrs?.level === 3 ? 3 : 2 };
  if (n.type === 'orderedList') { const s = Number(n.attrs?.start); node.attrs = { start: Number.isInteger(s) && s > 0 && s < 1e4 ? s : 1 }; }
  if (n.type === 'codeBlock') {
    // Code is plain text: keep the characters, drop any marks.
    const text = (Array.isArray(n.content) ? n.content : []).map((c: any) => (c?.type === 'text' ? str(c.text, 20000) : '')).join('').slice(0, 20000);
    return text ? { type: 'codeBlock', content: [{ type: 'text', text }] } : { type: 'codeBlock' };
  }
  const allowInline = n.type === 'paragraph' || n.type === 'heading';
  const kids = (Array.isArray(n.content) ? n.content : [])
    .map((c: any) => cleanNode(c, depth + 1))
    .filter((c: RichNode | null): c is RichNode => !!c && (allowInline ? INLINE.has(c.type) : !INLINE.has(c.type)));
  if (kids.length) node.content = kids;
  if ((n.type === 'bulletList' || n.type === 'orderedList') && !kids.every((k: RichNode) => k.type === 'listItem')) node.content = kids.filter((k: RichNode) => k.type === 'listItem');
  return node;
}

/** Returns a safe document, whatever came in. Throws only when the input is far too large. */
export function sanitize(doc: unknown): RichDoc {
  if (JSON.stringify(doc ?? null).length > 400_000) throw new Error('Post is too long');
  const content = (doc && (doc as any).type === 'doc' && Array.isArray((doc as any).content) ? (doc as any).content : [])
    .map((n: any) => cleanNode(n, 0))
    .filter((n: RichNode | null): n is RichNode => !!n && !INLINE.has(n.type) && n.type !== 'listItem');
  return { type: 'doc', content: content.length ? content : emptyDoc().content };
}

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

function renderText(n: RichNode): string {
  let h = esc(n.text ?? '');
  for (const m of n.marks ?? []) {
    if (m.type === 'bold') h = `<strong>${h}</strong>`;
    else if (m.type === 'italic') h = `<em>${h}</em>`;
    else if (m.type === 'strike') h = `<s>${h}</s>`;
    else if (m.type === 'code') h = `<code>${h}</code>`;
    else if (m.type === 'link') h = `<a href="${esc(String(m.attrs?.href))}" rel="nofollow ugc noopener" target="_blank">${h}</a>`;
  }
  return h;
}

function renderNode(n: RichNode): string {
  const inner = () => (n.content ?? []).map(renderNode).join('');
  switch (n.type) {
    case 'text': return renderText(n);
    case 'hardBreak': return '<br>';
    case 'horizontalRule': return '<hr>';
    case 'paragraph': return `<p>${inner()}</p>`;
    case 'heading': { const l = n.attrs?.level === 3 ? 3 : 2; return `<h${l}>${inner()}</h${l}>`; }
    case 'bulletList': return `<ul>${inner()}</ul>`;
    case 'orderedList': return `<ol${n.attrs?.start !== 1 ? ` start="${Number(n.attrs?.start)}"` : ''}>${inner()}</ol>`;
    case 'listItem': return `<li>${inner()}</li>`;
    case 'blockquote': return `<blockquote>${inner()}</blockquote>`;
    case 'codeBlock': return `<pre><code>${esc(n.content?.[0]?.text ?? '')}</code></pre>`;
    case 'image': return `<figure><img src="${esc(String(n.attrs?.src))}" alt="${esc(String(n.attrs?.alt ?? ''))}" loading="lazy"></figure>`;
    default: return '';
  }
}

/** HTML for a sanitized document. Run `sanitize` first; this trusts the node types it's given. */
export const render = (doc: RichDoc) => doc.content.map(renderNode).join('');

/** Text of the document, blocks separated by newlines (code included). */
export function plainText(doc: RichDoc): string {
  const walk = (n: RichNode): string =>
    n.type === 'text' ? n.text ?? '' : n.type === 'hardBreak' ? ' ' : (n.content ?? []).map(walk).join(BLOCKS.has(n.type) && n.type !== 'paragraph' && n.type !== 'heading' ? '\n' : '');
  return doc.content.map(walk).join('\n').trim();
}

/** First paragraph-ish text, cut at a word boundary. */
export function excerpt(doc: RichDoc, max = 220): string {
  const prose = doc.content.filter((n) => n.type === 'paragraph').map((n) => plainText({ type: 'doc', content: [n] })).join(' ').replace(/\s+/g, ' ').trim();
  if (prose.length <= max) return prose;
  const cut = prose.slice(0, max);
  return cut.slice(0, cut.lastIndexOf(' ') > max * 0.6 ? cut.lastIndexOf(' ') : max).replace(/[\s,.;:]+$/, '') + '…';
}

/** ~230 words a minute, at least one. */
export const readMinutes = (doc: RichDoc) => Math.max(1, Math.round(plainText(doc).split(/\s+/).filter(Boolean).length / 230));

export const isEmpty = (doc: RichDoc) => !plainText(doc) && !doc.content.some((n) => n.type === 'image');

/**
 * Comments are plain text with light formatting: blank lines make paragraphs, ```fences``` make code blocks,
 * `backticks` make inline code, and http(s) links become anchors. Everything else is escaped.
 */
export function renderComment(text: string): string {
  const parts = text.replace(/\r\n?/g, '\n').split(/```(?:[a-z0-9+#-]*\n)?/);
  return parts.map((part, i) => {
    if (i % 2 === 1) return `<pre><code>${esc(part.replace(/\n$/, ''))}</code></pre>`;
    return part.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean).map((p) => {
      const html = p.split(/(`[^`\n]+`)/).map((seg) =>
        seg.startsWith('`') && seg.endsWith('`') && seg.length > 2
          ? `<code>${esc(seg.slice(1, -1))}</code>`
          : seg.split(/(https?:\/\/[^\s<>"'`]*[^\s<>"'`.,;:!?)])/).map((t, j) => {
            const href = j % 2 === 1 ? safeUrl(t) : null;
            return href ? `<a href="${esc(href)}" rel="nofollow ugc noopener" target="_blank">${esc(t)}</a>` : esc(t);
          }).join(''),
      ).join('');
      return `<p>${html.replace(/\n/g, '<br>')}</p>`;
    }).join('');
  }).join('');
}
