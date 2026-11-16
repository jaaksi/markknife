// 从 ChatGPT / VS Code / Typora 等处复制时,剪贴板同时带 HTML 与 Markdown 纯文本。
// BlockNote 默认优先用 HTML,常丢掉标题层级、引用、列表编号等结构;
// 当纯文本明显是结构化 Markdown 时,改为按 Markdown 粘贴(移植自上游 Tolaria 96f99ed6)。

const BLOCKNOTE_CLIPBOARD_TYPE = 'blocknote/html'
const HTML_MIME_TYPE = 'text/html'
const MARKDOWN_BLOCK_SIGNAL_RE = /^(?: {0,3}#{1,6}| {0,3}>| {0,3}(?:[-+*]|\d+[.)]))[ \t]+\S/mu
const MARKDOWN_REFERENCE_LINK_RE = /\[[^\]\n]+\]\[[^\]\n]+\]/u
const LONG_MARKDOWN_STRONG_RE = /(\*\*|__)(?!\s)[\s\S]{1,2000}?\S\1/u

export function structuredPlainTextMarkdown(clipboardData: DataTransfer | null): string | null {
  if (!clipboardData) return null
  // 编辑器内部复制有自己的块级载荷,保持默认行为
  if (Array.from(clipboardData.types).includes(BLOCKNOTE_CLIPBOARD_TYPE)) return null
  // 只有纯文本时 BlockNote 默认就会按 Markdown 处理,无需介入
  if (!clipboardData.getData(HTML_MIME_TYPE)) return null

  const plainText = clipboardData.getData('text/plain')
  return MARKDOWN_BLOCK_SIGNAL_RE.test(plainText)
    || MARKDOWN_REFERENCE_LINK_RE.test(plainText)
    || LONG_MARKDOWN_STRONG_RE.test(plainText)
    ? plainText
    : null
}

type StructuredPasteContext = {
  event: ClipboardEvent
  editor: { pasteMarkdown: (markdown: string) => void | Promise<void> }
  defaultPasteHandler: (context?: { prioritizeMarkdownOverHTML?: boolean; plainTextAsMarkdown?: boolean }) => boolean | undefined
}

export function handleStructuredMarkdownPaste({ event, editor, defaultPasteHandler }: StructuredPasteContext): boolean | undefined {
  const markdown = structuredPlainTextMarkdown(event.clipboardData)
  if (!markdown) return defaultPasteHandler()
  void editor.pasteMarkdown(markdown)
  return true
}
