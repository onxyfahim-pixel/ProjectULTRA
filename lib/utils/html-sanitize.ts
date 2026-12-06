/**
 * Sanitizes generated PDF header/signature preview HTML before rendering via dangerouslySetInnerHTML.
 * Strips dangerous tags (<script>, <iframe>, <object>, <embed>, <link>, <meta>, <base>),
 * inline event handlers (onclick, onerror, onload, etc.), and javascript:/vbscript: URIs
 * while preserving safe layout/styling markup for WYSIWYG previews.
 */
export function sanitizePreviewHtml(rawHtml: string): string {
  if (!rawHtml || typeof rawHtml !== 'string') return '';

  return rawHtml
    // Strip script/iframe/object/embed/applet/form blocks completely
    .replace(/<\s*(script|iframe|object|embed|applet|noscript|template)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    // Strip self-closing or unclosed dangerous tags
    .replace(/<\s*(script|iframe|object|embed|applet|base|meta|link)\b[^>]*\/?>/gi, '')
    // Strip inline event handler attributes (e.g., onerror="...", onclick='...', onload=...)
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    // Neutralize javascript: and vbscript: URLs in href/src/style
    .replace(/(href|src|xlink:href)\s*=\s*(["'])\s*(?:javascript|vbscript|data:text\/html)\s*:[^"']*\2/gi, '$1="#"')
    .replace(/url\s*\(\s*(['"]?)\s*(?:javascript|vbscript)\s*:[^)]*\1\s*\)/gi, 'none');
}
