import { useMemo } from 'react'
import { splitFrontmatter } from '../utils/wikilinks'

const FRONTMATTER_FENCE_RE = /^---\r?\n|\r?\n?---\r?\n?$/g

/** 取出 frontmatter 去掉首尾 `---` 后的 YAML 正文;没有或为空时返回 null。 */
function extractFrontmatterYaml(markdown: string): string | null {
  const [frontmatter] = splitFrontmatter(markdown)
  if (!frontmatter) return null
  const yaml = frontmatter.replace(FRONTMATTER_FENCE_RE, '')
  return yaml.trim() ? yaml.replace(/\r\n/g, '\n') : null
}

/**
 * 在富文本表面顶部只读展示 YAML frontmatter(Typora 风格的灰框)。
 * frontmatter 不进 BlockNote 文档 —— 保存时由序列化层原样拼回,
 * 这里仅做展示,因此三种模式都不会把它重复写回文件。
 */
export function FrontmatterBlock({ markdown }: { markdown: string }) {
  const yaml = useMemo(() => extractFrontmatterYaml(markdown), [markdown])
  if (!yaml) return null

  return (
    <div className="markdown-frontmatter">
      <pre className="markdown-frontmatter__code">
        <span className="markdown-frontmatter__fence">---</span>
        {'\n'}
        {yaml}
        {'\n'}
        <span className="markdown-frontmatter__fence">---</span>
      </pre>
    </div>
  )
}
