/**
 * The observer's log page as an email: the home page's desk, paper and lamp
 * colors, in table markup and inline styles because mail apps need both.
 */
const DESK = '#0b1426'
const PAPER = '#efe6cf'
const INK = '#0b1426'
const PENCIL = '#2b3652'
const LAMP = '#f2b544'
const FADED = '#9aa6bd'
const RULE = '#cdc6b5'
const SERIF = "'DM Serif Display',Georgia,'Times New Roman',serif"
const SANS = "'Instrument Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif"
const MONO = "'JetBrains Mono',Menlo,Consolas,monospace"

export type EmailContent = {
  /** Preview line shown next to the subject in the inbox. */
  preheader: string
  heading: string
  paragraphs: string[]
  /** Readings set in the log's data type, one per row. */
  readings?: Array<[label: string, value: string]>
  button?: { label: string; url: string }
  /** Paragraphs under the button. */
  after?: string[]
  footer?: Array<{ label: string; url: string }>
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function paragraph(text: string): string {
  return `<p style="margin:0 0 16px;font-family:${SANS};font-size:16px;line-height:1.6;color:${INK};">${escapeHtml(text)}</p>`
}

function readingsTable(readings: Array<[string, string]>): string {
  const rows = readings
    .map(
      ([label, value]) =>
        `<tr><td style="padding:10px 16px 10px 0;border-top:1px solid ${RULE};font-family:${SANS};font-size:14px;color:${PENCIL};vertical-align:top;">${escapeHtml(label)}</td><td style="padding:10px 0;border-top:1px solid ${RULE};font-family:${MONO};font-size:14px;line-height:1.5;color:${INK};">${escapeHtml(value)}</td></tr>`
    )
    .join('')
  return `<table width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 24px;border-bottom:1px solid ${RULE};">${rows}</table>`
}

function buttonBlock({ label, url }: { label: string; url: string }): string {
  const href = escapeHtml(url)
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 20px;"><tr><td style="background-color:${LAMP};border-radius:4px;"><a href="${href}" style="display:inline-block;padding:14px 26px;font-family:${SANS};font-size:16px;line-height:20px;font-weight:700;color:${INK};text-decoration:none;">${escapeHtml(label)}</a></td></tr></table><p style="margin:0 0 20px;font-family:${SANS};font-size:13px;line-height:1.5;color:${PENCIL};">Button not working? Open this link:<br><a href="${href}" style="color:${PENCIL};word-break:break-all;">${href}</a></p>`
}

export function renderEmailHtml(content: EmailContent): string {
  const { preheader, heading, paragraphs, readings, button, after = [], footer = [] } = content
  const footerLinks = footer
    .map(
      ({ label, url }) =>
        `<a href="${escapeHtml(url)}" style="color:${FADED};text-decoration:underline;">${escapeHtml(label)}</a>`
    )
    .join(' &nbsp;|&nbsp; ')

  return `<!doctype html>
<html lang="en" dir="ltr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(heading)}</title>
</head>
<body style="margin:0;padding:0;background-color:${DESK};">
<div style="display:none;max-height:0;overflow:hidden;">${escapeHtml(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${DESK};">
<tr><td align="center" style="padding:32px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
<tr><td style="padding:0 4px 18px;font-family:${SERIF};font-size:22px;line-height:1.2;color:${PAPER};">Constellation</td></tr>
<tr><td style="background-color:${PAPER};padding:32px 28px 16px;border-radius:2px;">
<h1 style="margin:0 0 18px;font-family:${SERIF};font-size:30px;line-height:1.2;font-weight:400;color:${INK};">${escapeHtml(heading)}</h1>
${paragraphs.map(paragraph).join('\n')}
${readings ? readingsTable(readings) : ''}
${button ? buttonBlock(button) : ''}
${after.map(paragraph).join('\n')}
</td></tr>
<tr><td style="padding:18px 4px 0;font-family:${SANS};font-size:13px;line-height:1.6;color:${FADED};">${footerLinks || 'Constellation, a log for the night sky'}</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`
}
