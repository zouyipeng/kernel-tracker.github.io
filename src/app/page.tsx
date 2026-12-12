'use client'

import { useState, useEffect, type ReactElement } from 'react'
import Link from 'next/link'
import { dayDataApi, type SourceDatesIndex } from '@/lib/api'
import PenguinIcon from '@/components/PenguinIcon'

function MailIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="3.5" y="5.5" width="17" height="13" rx="3" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M4.5 7.5l6.9 5.1a1.2 1.2 0 0 0 1.4 0l6.8-5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function BranchIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="6.5" cy="5" r="2.2" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="6.5" cy="19" r="2.2" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="17.5" cy="7" r="2.2" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M6.5 7.2v9.6M17.5 9.2c0 3.1-2.2 4.1-5.4 4.3-3.3.2-5.6 1.3-5.6 3.4"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  )
}

function ChevronRight({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
      <path
        d="M7.5 4.5L13 10l-5.5 5.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

const SOURCE_CONFIG: {
  name: string
  description: string
  icon: (props: { className?: string }) => ReactElement
  iconTone: string
}[] = [
  {
    name: 'Mailing List',
    description: 'Linux Kernel 邮件列表补丁动态',
    icon: MailIcon,
    iconTone: 'bg-blue-50 text-blue-600',
  },
  {
    name: 'Mainline',
    description: 'Linux Kernel 主线代码合入情况',
    icon: BranchIcon,
    iconTone: 'bg-violet-50 text-violet-600',
  },
]

function sourceNameToFileName(name: string): string {
  return name.toLowerCase().replace(/\s+/g, '-')
}

function formatDate(dateStr: string) {
  const [year, month, day] = dateStr.split('-')
  if (!year || !month || !day) return dateStr
  return `${month}月${day}日`
}

function HomeSkeleton() {
  return (
    <div className="min-h-screen bg-canvas">
      <main className="mx-auto max-w-3xl px-4 py-16 sm:px-6 sm:py-24">
        <div className="flex flex-col items-center">
          <div className="skeleton h-16 w-16 rounded-[20px] border border-hairline-soft bg-white/70" />
          <div className="skeleton mt-6 h-10 w-64 rounded-xl bg-black/[0.06]" />
          <div className="skeleton mt-4 h-4 w-72 max-w-full rounded-full bg-black/[0.05]" />
          <div className="skeleton mt-6 h-7 w-52 rounded-full bg-black/[0.05]" />
        </div>
        <div className="mt-12 space-y-3.5">
          {[0, 1].map(i => (
            <div
              key={i}
              className="skeleton h-[104px] rounded-[20px] border border-hairline-soft bg-white/60"
            />
          ))}
        </div>
      </main>
    </div>
  )
}

export default function HomePage() {
  const [sourceIndex, setSourceIndex] = useState<SourceDatesIndex>({})
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadIndex()
  }, [])

  const loadIndex = async () => {
    try {
      const index = await dayDataApi.getSourceDatesIndex()
      setSourceIndex(index)
    } catch (error) {
      console.error('加载数据源索引失败:', error)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return <HomeSkeleton />
  }

  return (
    <div className="min-h-screen bg-canvas">
      <main className="mx-auto max-w-3xl px-4 py-14 sm:px-6 sm:py-24">
        <header className="animate-rise flex flex-col items-center text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-[20px] border border-hairline-soft bg-white shadow-card">
            <PenguinIcon className="h-9 w-9" />
          </div>
          <h1 className="mt-6 text-[clamp(2rem,7vw,2.9rem)] font-semibold leading-[1.05] tracking-[-0.025em] text-ink">
            Kernel Tracker
          </h1>
          <p className="mt-3 max-w-md text-balance text-[15px] leading-[1.6] text-ink-secondary">
            每日追踪 Linux 内核社区动态，由 AI 聚合为一眼可读的摘要。
          </p>
          <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-hairline-soft bg-white/70 px-3 py-1.5 text-[12px] text-ink-tertiary">
            <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
            </span>
            每日自动抓取 · AI 智能总结
          </div>
        </header>

        <section className="mt-10 sm:mt-14" aria-label="数据源">
          <div className="mb-3 flex items-center justify-between px-1">
            <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-ink-tertiary">
              数据源
            </p>
            <span className="text-[12px] text-ink-tertiary">共 {SOURCE_CONFIG.length} 个</span>
          </div>

          <div className="space-y-3.5">
            {SOURCE_CONFIG.map((source, idx) => {
              const key = sourceNameToFileName(source.name)
              const dates = sourceIndex[key]?.dates || []
              const latestDate = dates[0]
              const count = dates.length
              const Icon = source.icon
              const disabled = !latestDate

              return (
                <Link
                  key={source.name}
                  href={latestDate ? `/${latestDate}/${key}` : '/'}
                  aria-disabled={disabled}
                  tabIndex={disabled ? -1 : undefined}
                  onClick={e => {
                    if (disabled) e.preventDefault()
                  }}
                  className={`pressable animate-rise group flex items-center gap-4 rounded-[20px] border border-hairline-soft bg-white p-4 shadow-card hover:border-black/[0.12] hover:shadow-lift sm:p-5 ${
                    disabled ? 'pointer-events-none opacity-55' : ''
                  }`}
                  style={{ animationDelay: `${120 + idx * 60}ms` }}
                >
                  <div
                    className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-[16px] ${source.iconTone}`}
                  >
                    <Icon className="h-6 w-6" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-ink">
                      {source.name}
                    </h2>
                    <p className="mt-0.5 text-[13.5px] leading-[1.5] text-ink-secondary">
                      {source.description}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-[12.5px] leading-none">
                      {latestDate ? (
                        <>
                          <span className="inline-flex items-center gap-1.5 font-medium text-feature">
                            <span className="h-1.5 w-1.5 rounded-full bg-feature" aria-hidden="true" />
                            最新 {formatDate(latestDate)}
                          </span>
                          {count > 1 && (
                            <>
                              <span className="text-ink-tertiary" aria-hidden="true">·</span>
                              <span className="text-ink-tertiary">共 {count} 天</span>
                            </>
                          )}
                        </>
                      ) : (
                        <span className="text-ink-tertiary">暂无数据</span>
                      )}
                    </div>
                  </div>

                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-black/[0.04] text-ink-tertiary transition-all duration-200 ease-out-apple ${
                      disabled ? '' : 'group-hover:translate-x-0.5 group-hover:bg-ink group-hover:text-white'
                    }`}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </div>
                </Link>
              )
            })}
          </div>
        </section>

        <footer className="mt-12 text-center text-[12px] leading-relaxed text-ink-tertiary">
          数据每日自动抓取 · 摘要由 AI 生成
        </footer>
      </main>
    </div>
  )
}
