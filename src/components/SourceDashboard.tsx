'use client'

import {
  useState,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
} from 'react'
import Link from 'next/link'
import { dayDataApi, type SourceDayData, type Article } from '@/lib/api'
import PenguinIcon from '@/components/PenguinIcon'
import Collapsible from '@/components/Collapsible'
import { prefersReducedMotion } from '@/lib/spring'
import ReactMarkdown from 'react-markdown'

const TYPE_ORDER: Record<string, number> = { feature: 0, bugfix: 1, other: 2 }
const TYPE_LABEL: Record<string, string> = {
  feature: 'Feature',
  bugfix: 'Bugfix',
  other: 'Other',
}

function sortArticles(articles: Article[], isGit: boolean) {
  return [...articles].sort((a, b) => {
    const ta = TYPE_ORDER[a.patchData?.type ?? a.gitCommitData?.type ?? 'other'] ?? 3
    const tb = TYPE_ORDER[b.patchData?.type ?? b.gitCommitData?.type ?? 'other'] ?? 3
    if (ta !== tb) return ta - tb
    if (isGit) {
      return new Date(b.gitCommitData?.date || 0).getTime() - new Date(a.gitCommitData?.date || 0).getTime()
    }
    return new Date(b.patchData?.date || b.fetchedAt).getTime() - new Date(a.patchData?.date || a.fetchedAt).getTime()
  })
}

function sourceNameToFileName(name: string): string {
  return name.toLowerCase().replace(/\s+/g, '-')
}

// 子系统小节的徽章统计：条目数 + 需要一眼看到的 `perf` / `bugfix` 数量。
// 「另有 N 项次要改动」是折叠行，不算条目。
function summarizeBlock(markdown: string) {
  let total = 0
  let perf = 0
  let bugfix = 0
  for (const line of markdown.split('\n')) {
    if (!line.trim().startsWith('- ')) continue
    if (line.includes('另有 ') && line.includes('项次要改动')) continue
    total++
    if (line.includes('`perf`')) perf++
    if (line.includes('`bugfix`')) bugfix++
  }
  return { total, perf, bugfix }
}

// 把任意 ReactNode 摊平成纯文本，用于识别 `perf` / `bugfix` 这类标签
function nodeText(node: ReactNode): string {
  if (node == null || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(nodeText).join('')
  if (typeof node === 'object' && 'props' in node) {
    return nodeText((node as { props?: { children?: ReactNode } }).props?.children)
  }
  return ''
}

function hasCodeTag(node: ReactNode, tag: string): boolean {
  if (node == null || typeof node === 'boolean') return false
  if (typeof node === 'string' || typeof node === 'number') return false
  if (Array.isArray(node)) return node.some(child => hasCodeTag(child, tag))
  if (typeof node === 'object' && 'props' in node) {
    const el = node as { type?: unknown; props?: { children?: ReactNode } }
    if (el.type === 'code' && nodeText(el.props?.children).trim() === tag) return true
    return hasCodeTag(el.props?.children, tag)
  }
  return false
}

function todayString(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

function subsystemCardId(title: string): string {
  return `subsystem-${encodeURIComponent(title)}`
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

function ChevronDown({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
      <path
        d="M5 7.5l5 5 5-5"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function StatPill({
  label,
  value,
  valueClassName,
}: {
  label: string
  value: number | string
  valueClassName?: string
}) {
  return (
    // 移动端两列等宽，桌面端回到自然宽度的胶囊行
    <span className="inline-flex w-full items-center justify-between gap-2 rounded-full border border-hairline-soft bg-white/70 px-3 py-1.5 text-[12.5px] leading-none sm:w-auto sm:justify-start">
      <span className="text-ink-secondary">{label}</span>
      <span className={`font-semibold tabular-nums ${valueClassName || 'text-ink'}`}>{value}</span>
    </span>
  )
}

function DashboardSkeleton() {
  return (
    <div className="min-h-screen bg-canvas">
      <header className="material sticky top-0 z-40 border-b border-hairline-soft">
        <div className="mx-auto flex h-14 max-w-3xl items-center gap-3 px-4 sm:px-6">
          <div className="skeleton h-5 w-5 rounded-full bg-black/[0.06]" />
          <div className="skeleton h-4 w-24 rounded-full bg-black/[0.06]" />
          <div className="skeleton ml-auto h-9 w-28 rounded-full bg-black/[0.06]" />
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <div className="skeleton h-3 w-24 rounded-full bg-black/[0.06]" />
        <div className="skeleton mt-3 h-10 w-56 rounded-xl bg-black/[0.06]" />
        <div className="mt-6 flex flex-wrap gap-2">
          {[0, 1, 2, 3].map(i => (
            <div key={i} className="skeleton h-7 w-24 rounded-full bg-black/[0.05]" />
          ))}
        </div>
        <div className="skeleton mt-9 h-44 rounded-[20px] border border-hairline-soft bg-white/60" />
        <div className="mt-4 space-y-3">
          {[0, 1, 2].map(i => (
            <div key={i} className="skeleton h-14 rounded-[16px] border border-hairline-soft bg-white/60" />
          ))}
        </div>
      </main>
    </div>
  )
}

interface SourceDashboardProps {
  sourceName: string
  initialDate?: string
}

export default function SourceDashboard({ sourceName, initialDate }: SourceDashboardProps) {
  const [sourceData, setSourceData] = useState<SourceDayData | null>(null)
  const [loading, setLoading] = useState(true)
  const [availableDates, setAvailableDates] = useState<string[]>([])
  const [selectedDate, setSelectedDate] = useState<string>(initialDate || '')
  // 子系统详情默认收起，只留一行徽章；点击标题或从总览跳转时展开。
  const [expandedBlocks, setExpandedBlocks] = useState<Record<string, boolean>>({})
  // 快速切换日期时丢弃过期响应
  const requestIdRef = useRef(0)

  const toggleBlock = (title: string) =>
    setExpandedBlocks(prev => ({ ...prev, [title]: !prev[title] }))

  const jumpToAnchor = (id: string) => {
    const behavior: ScrollBehavior = prefersReducedMotion() ? 'auto' : 'smooth'
    const scrollTo = (targetId: string) =>
      document.getElementById(targetId)?.scrollIntoView({ behavior, block: 'start' })

    if (!id.startsWith('subsystem-')) {
      scrollTo(id)
      return
    }
    // 从总览点子系统名时先把目标卡片展开，再滚动，否则跳过去看到的还是收起的一行。
    // 标题在 markdown 里可能是 URL 编码的（中文子系统），统一解码后再还原为 DOM id。
    const title = safeDecode(id.slice('subsystem-'.length))
    setExpandedBlocks(prev => ({ ...prev, [title]: true }))
    requestAnimationFrame(() => scrollTo(subsystemCardId(title)))
  }

  const isGit = sourceData?.sourceType === 'git'

  useEffect(() => {
    loadInitialData()
  }, [sourceName])

  useEffect(() => {
    if (selectedDate) {
      loadData(selectedDate)
    }
  }, [selectedDate, sourceName])

  const loadInitialData = async () => {
    try {
      const index = await dayDataApi.getSourceDatesIndex()
      const key = sourceNameToFileName(sourceName)
      const dates = index[key]?.dates || []
      setAvailableDates(dates)

      if (initialDate && dates.includes(initialDate)) {
        setSelectedDate(initialDate)
      } else if (dates.length > 0) {
        setSelectedDate(dates[0])
      } else {
        // No available data for this source: stop spinner and show empty state.
        setSourceData(null)
        setLoading(false)
      }
    } catch (error) {
      console.error('加载初始数据失败:', error)
      setAvailableDates([])
      setSourceData(null)
      setLoading(false)
    }
  }

  const loadData = async (dateStr: string) => {
    const requestId = ++requestIdRef.current
    setLoading(true)
    try {
      const data = await dayDataApi.getSourceData(sourceName, dateStr)
      if (requestId !== requestIdRef.current) return
      setSourceData(data)
    } catch (error) {
      if (requestId !== requestIdRef.current) return
      console.error('加载数据失败:', error)
      setSourceData(null)
    } finally {
      if (requestId === requestIdRef.current) setLoading(false)
    }
  }

  const articles = useMemo(() => {
    if (!sourceData?.articles) return []
    return sortArticles(sourceData.articles, isGit)
  }, [sourceData, isGit])

  const typeStatsFromArticles = useMemo(() => {
    const stats: Record<string, number> = { feature: 0, bugfix: 0, other: 0 }
    for (const a of articles) {
      const t = a.patchData?.type || a.gitCommitData?.type
      if (t === 'feature' || t === 'bugfix') stats[t]++
      else stats.other++
    }
    return stats
  }, [articles])

  const count = sourceData?.stats?.total ?? articles.length
  const typeStats = {
    feature: sourceData?.stats?.feature ?? typeStatsFromArticles.feature,
    bugfix: sourceData?.stats?.bugfix ?? typeStatsFromArticles.bugfix,
    other: sourceData?.stats?.other ?? typeStatsFromArticles.other,
  }
  const additions = sourceData?.stats?.additions ?? articles.reduce((sum, a) => sum + (a.gitCommitData?.additions || 0), 0)
  const deletions = sourceData?.stats?.deletions ?? articles.reduce((sum, a) => sum + (a.gitCommitData?.deletions || 0), 0)
  const displayName = sourceData?.sourceName || sourceName
  const summary = sourceData?.summary || ''

  const summaryBlocks = useMemo(() => {
    if (!summary.trim()) return []
    const lines = summary.split('\n')
    const blocks: { title: string; markdown: string; isOverview?: boolean }[] = []
    let currentTitle = '总体'
    let currentLines: string[] = []
    let seenFirstH2 = false

    const pushCurrent = () => {
      const md = currentLines.join('\n').trim()
      if (!md) return
      blocks.push({ title: currentTitle, markdown: md, isOverview: !seenFirstH2 && currentTitle === '总体' })
    }

    for (const line of lines) {
      const h2 = line.match(/^##\s+(.+)\s*$/)
      if (h2) {
        pushCurrent()
        currentTitle = h2[1].trim()
        currentLines = [line]
        seenFirstH2 = true
      } else {
        currentLines.push(line)
      }
    }
    pushCurrent()
    return blocks
  }, [summary])

  const overviewBlocks = useMemo(
    () => summaryBlocks.filter(b => b.isOverview),
    [summaryBlocks],
  )
  const detailBlocks = useMemo(
    () => summaryBlocks.filter(b => !b.isOverview),
    [summaryBlocks],
  )

  const subsystemTitles = useMemo(() => {
    return new Set(summaryBlocks.map(b => b.title).filter(t => t && t !== '总体'))
  }, [summaryBlocks])

  const todayStr = todayString()
  const isToday = selectedDate === todayStr

  const formatDateDisplay = (dateStr: string) => {
    const [year, month, day] = dateStr.split('-')
    if (!year || !month || !day) return dateStr
    const date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day))
    const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

    if (dateStr === todayStr) {
      return `今天 · ${month}月${day}日`
    }
    return `${month}月${day}日 ${weekdays[date.getDay()]}`
  }

  const categorySummaryComponents = {
    // Markdown 的 H1 是「模型 | 日期范围」元信息，不是页面标题
    h1: ({ children }: { children?: ReactNode }) => (
      <p className="text-[12.5px] font-medium tracking-wide text-ink-tertiary">{children}</p>
    ),
    h2: ({ children }: { children?: ReactNode }) => (
      <h2 className="mb-2 mt-5 text-[15px] font-semibold text-ink first:mt-0">{children}</h2>
    ),
    h3: ({ children }: { children?: ReactNode }) => {
      const text = nodeText(children).trim()
      const isSubsystemHeading = !!text && subsystemTitles.has(text)

      if (!isSubsystemHeading) {
        return (
          <h3 className="mb-1.5 mt-4 text-[14px] font-semibold text-ink first:mt-0 [&_strong]:text-ink">
            {children}
          </h3>
        )
      }

      return (
        <h3 className="mb-1.5 mt-4 text-[14px] font-semibold text-ink first:mt-0">
          <a
            href={`#${subsystemCardId(text)}`}
            className="inline-flex items-center gap-1 text-accent transition-colors hover:text-accent-hover"
            onClick={e => {
              e.preventDefault()
              jumpToAnchor(subsystemCardId(text))
            }}
            title={`跳转到 ${text} 详情`}
            aria-label={`跳转到 ${text} 详情`}
          >
            <span>{text}</span>
            <span className="translate-y-[1px] text-[12px] leading-none" aria-hidden="true">↧</span>
          </a>
        </h3>
      )
    },
    p: ({ children }: { children?: ReactNode }) => (
      <p className="my-1 text-[14px] leading-[1.7] text-ink-secondary">{children}</p>
    ),
    ul: ({ children }: { children?: ReactNode }) => (
      <ul className="my-1 space-y-0.5">{children}</ul>
    ),
    ol: ({ children }: { children?: ReactNode }) => (
      <ol className="my-1 list-decimal space-y-0.5 pl-4 text-[14px] text-ink-secondary">{children}</ol>
    ),
    li: ({ children }: { children?: ReactNode }) => {
      const isPerf = hasCodeTag(children, 'perf')
      const isBugfix = hasCodeTag(children, 'bugfix')
      const tone = isPerf
        ? 'border-perf/25 bg-perf-soft'
        : isBugfix
          ? 'border-bug/15 bg-bug-soft/50'
          : 'border-transparent hover:bg-black/[0.025]'

      return (
        <li
          className={`my-1 rounded-[10px] border px-3 py-2 text-[14px] leading-[1.7] text-ink-secondary transition-colors duration-150 ${tone}`}
        >
          {children}
        </li>
      )
    },
    strong: ({ children }: { children?: ReactNode }) => (
      <strong className="font-semibold text-ink">{children}</strong>
    ),
    blockquote: ({ children }: { children?: ReactNode }) => (
      <blockquote className="my-2 border-l-2 border-hairline pl-3 text-[14px] leading-[1.7] text-ink-secondary">
        {children}
      </blockquote>
    ),
    code: ({ children }: { children?: ReactNode }) => {
      const text = nodeText(children).trim()
      const tagTone =
        text === 'perf'
          ? 'border-perf/25 bg-perf-soft text-perf'
          : text === 'bugfix'
            ? 'border-bug/20 bg-bug-soft text-bug'
            : text === 'feature'
              ? 'border-feature/20 bg-feature-soft text-feature'
              : ''

      if (tagTone) {
        return (
          <code
            className={`mx-0.5 inline-flex items-center rounded-md border px-1.5 py-0.5 align-[1px] font-sans text-[11px] font-semibold leading-none ${tagTone}`}
          >
            {children}
          </code>
        )
      }

      return (
        <code className="mx-0.5 rounded-md border border-hairline-soft bg-black/[0.04] px-1.5 py-0.5 font-mono text-[11.5px] text-ink-secondary">
          {children}
        </code>
      )
    },
    pre: ({ children }: { children?: ReactNode }) => (
      <pre className="my-2 overflow-x-auto rounded-xl border border-hairline-soft bg-black/[0.03] p-3 font-mono text-[12px] leading-relaxed text-ink-secondary">
        {children}
      </pre>
    ),
    hr: () => <hr className="my-4 border-hairline-soft" />,
    a: ({ href, children }: { href?: string; children?: ReactNode }) => {
      if (href?.startsWith('#')) {
        const id = href.slice(1)
        const labelText = nodeText(children).trim() || '跳转到补丁'
        return (
          <a
            href={href}
            className="font-medium text-accent decoration-accent/30 underline-offset-2 transition-colors hover:text-accent-hover hover:underline"
            title={labelText}
            aria-label={labelText}
            onClick={e => {
              e.preventDefault()
              jumpToAnchor(id)
            }}
          >
            {children}
          </a>
        )
      }

      const external = href?.startsWith('http')
      const childText = nodeText(children).trim()
      const isIconOnly = childText === '🔗' || childText === '↗'

      return (
        <a
          href={href}
          className={
            isIconOnly
              ? 'ml-0.5 inline-flex h-5 w-5 translate-y-[1px] items-center justify-center rounded-full bg-black/[0.04] text-[11px] leading-none text-ink-tertiary no-underline transition-colors hover:bg-accent-soft hover:text-accent'
              : 'font-medium text-accent decoration-accent/30 underline-offset-2 transition-colors hover:text-accent-hover hover:underline'
          }
          {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
        >
          {isIconOnly ? '↗' : children}
        </a>
      )
    },
  }

  const overviewSummaryComponents = {
    ...categorySummaryComponents,
    // 总览保持紧凑中性，perf 高亮只留给子系统详情
    ul: ({ children }: { children?: ReactNode }) => (
      <ul className="mt-4 space-y-1.5">{children}</ul>
    ),
    li: ({ children }: { children?: ReactNode }) => (
      <li className="rounded-[10px] px-3 py-2 text-[14px] leading-[1.7] text-ink-secondary transition-colors duration-150 hover:bg-black/[0.02]">
        {children}
      </li>
    ),
  }

  if (loading) {
    return <DashboardSkeleton />
  }

  const dateLabel = selectedDate ? formatDateDisplay(selectedDate) : displayName

  return (
    <div className="min-h-screen bg-canvas">
      <header className="material sticky top-0 z-40 border-b border-hairline-soft">
        <div className="mx-auto flex h-14 max-w-3xl items-center gap-2 px-3 sm:px-6">
          <Link
            href="/"
            aria-label="返回首页"
            className="pressable -ml-1 flex h-9 shrink-0 items-center gap-1 rounded-full pl-1 pr-2 text-ink-secondary hover:text-ink"
          >
            <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4" aria-hidden="true">
              <path
                d="M12.5 4.5L7 10l5.5 5.5"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className="hidden text-[13px] font-medium sm:inline">首页</span>
          </Link>

          <span className="mx-1 hidden h-4 w-px shrink-0 bg-hairline sm:block" aria-hidden="true" />

          <div className="flex min-w-0 items-center gap-2">
            <PenguinIcon className="h-5 w-5 shrink-0" />
            <span className="truncate text-[13.5px] font-semibold text-ink">{displayName}</span>
          </div>

          {availableDates.length > 0 && (
            <div className="relative ml-auto shrink-0">
              <select
                value={selectedDate}
                onChange={e => setSelectedDate(e.target.value)}
                aria-label="选择日期"
                className="pressable h-9 w-[9.25rem] cursor-pointer appearance-none truncate rounded-full border border-hairline bg-white/80 pl-3.5 pr-8 text-[13px] font-medium text-ink shadow-sm outline-none hover:border-black/[0.14] focus-visible:ring-2 focus-visible:ring-accent/30"
              >
                {availableDates.map(date => (
                  <option key={date} value={date}>
                    {formatDateDisplay(date)}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-tertiary" />
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pb-16 pt-8 sm:px-6 sm:pt-12">
        <section className="animate-rise">
          <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-ink-tertiary">
            {isToday ? '今日社区动态' : '社区动态'}
          </p>
          <h1 className="mt-2 text-[clamp(2rem,7vw,2.75rem)] font-semibold leading-[1.06] tracking-[-0.02em] text-ink">
            {dateLabel}
          </h1>
          <p className="mt-3 text-[15px] text-ink-secondary">{displayName} · AI 聚合摘要</p>

          <div className="mt-5 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
            <StatPill label="全部" value={count} />
            <StatPill label="Feature" value={typeStats.feature} valueClassName="text-feature" />
            <StatPill label="Bugfix" value={typeStats.bugfix} valueClassName="text-bug" />
            <StatPill label="Other" value={typeStats.other} valueClassName="text-ink-secondary" />
            {isGit && (
              <span className="col-span-2 inline-flex items-center justify-between gap-1.5 rounded-full border border-hairline-soft bg-white/70 px-3 py-1.5 text-[12.5px] leading-none tabular-nums sm:col-auto sm:justify-start">
                <span className="text-ink-secondary">变更</span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="font-semibold text-feature">+{additions.toLocaleString()}</span>
                  <span className="text-ink-tertiary">/</span>
                  <span className="font-semibold text-bug">-{deletions.toLocaleString()}</span>
                </span>
              </span>
            )}
          </div>
        </section>

        {overviewBlocks.map((block, idx) => (
          <div
            key={`${block.title}-${idx}`}
            className="animate-rise mt-8 rounded-[20px] border border-hairline-soft bg-white p-5 shadow-card sm:mt-10 sm:p-6"
            style={{ animationDelay: '70ms' }}
          >
            <ReactMarkdown components={overviewSummaryComponents}>{block.markdown}</ReactMarkdown>
          </div>
        ))}

        {summaryBlocks.length === 0 && summary && (
          <div className="animate-rise mt-8 rounded-[20px] border border-hairline-soft bg-white p-5 shadow-card sm:mt-10 sm:p-6">
            <ReactMarkdown components={categorySummaryComponents}>{summary}</ReactMarkdown>
          </div>
        )}

        {detailBlocks.length > 0 && (
          <section className="mt-9 sm:mt-11">
            <h2 className="mb-3 px-1 text-[12px] font-semibold uppercase tracking-[0.16em] text-ink-tertiary">
              子系统动态
            </h2>
            <div className="space-y-3">
              {detailBlocks.map((block, idx) => {
                const isOpen = !!expandedBlocks[block.title]
                const stats = summarizeBlock(block.markdown)
                // 标题由卡片头渲染，正文里去掉重复的 "## xxx"
                const body = block.markdown.replace(/^##\s+.*\n?/, '')
                const panelId = `${subsystemCardId(block.title)}-panel`

                return (
                  <div
                    key={`${block.title}-${idx}`}
                    id={subsystemCardId(block.title)}
                    className="animate-rise scroll-mt-20 overflow-hidden rounded-[16px] border border-hairline-soft bg-white shadow-card"
                    style={{ animationDelay: `${Math.min(idx, 6) * 40}ms` }}
                  >
                    <button
                      type="button"
                      onClick={() => toggleBlock(block.title)}
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      className="group flex w-full items-center gap-2.5 px-4 py-3.5 text-left transition-colors duration-150 hover:bg-black/[0.02] active:bg-black/[0.04] sm:px-5"
                    >
                      <span className="text-[14.5px] font-semibold text-ink">{block.title}</span>
                      <span className="shrink-0 whitespace-nowrap rounded-full bg-black/[0.04] px-2 py-0.5 text-[11.5px] font-medium tabular-nums text-ink-secondary">
                        {stats.total} 条
                      </span>
                      {stats.perf > 0 && (
                        <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-perf/25 bg-perf-soft px-2 py-0.5 text-[11px] font-semibold text-perf">
                          <span aria-hidden="true">⚡</span>
                          {stats.perf}
                        </span>
                      )}
                      {stats.bugfix > 0 && (
                        <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-bug/20 bg-bug-soft px-2 py-0.5 text-[11px] font-semibold text-bug">
                          <span aria-hidden="true">🐛</span>
                          {stats.bugfix}
                        </span>
                      )}
                      <span className="ml-auto flex shrink-0 items-center gap-1.5 text-[12px] text-ink-tertiary">
                        <span className="hidden sm:inline">{isOpen ? '收起' : '展开'}</span>
                        <ChevronDown
                          className={`h-4 w-4 transition-transform duration-300 ease-out-apple ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </span>
                    </button>

                    <Collapsible open={isOpen} contentId={panelId}>
                      <div className="border-t border-hairline-soft px-4 pb-4 pt-3 sm:px-5">
                        <ReactMarkdown components={categorySummaryComponents}>{body}</ReactMarkdown>
                      </div>
                    </Collapsible>
                  </div>
                )
              })}
            </div>
          </section>
        )}

        {count === 0 ? (
          <div className="mt-10 rounded-[20px] border border-dashed border-hairline bg-white/60 px-6 py-16 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-black/[0.04] text-2xl">
              📭
            </div>
            <h3 className="mt-4 text-[15px] font-semibold text-ink">暂无内容</h3>
            <p className="mt-1 text-[13.5px] text-ink-secondary">还没有抓取到数据</p>
          </div>
        ) : (
          <p className="mt-9 text-center text-[12px] leading-relaxed text-ink-tertiary">
            补丁明细列表已隐藏，仅展示摘要与统计信息。
          </p>
        )}
      </main>
    </div>
  )
}
