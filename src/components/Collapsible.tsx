'use client'

import {
  useEffect,
  useLayoutEffect,
  useRef,
  type ReactNode,
} from 'react'
import {
  animateSpring,
  prefersReducedMotion,
  type SpringController,
} from '@/lib/spring'

// 客户端组件仍会被预渲染，useLayoutEffect 在服务端会告警
const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect

interface CollapsibleProps {
  open: boolean
  children: ReactNode
  className?: string
  contentId?: string
}

/**
 * 高度弹簧折叠容器。
 *
 * - 展开/收起从当前屏幕高度与速度续接，动画途中再次点击不会跳变
 * - 打开完成后回到 height:auto，字号/窗口变化时不会被裁切
 * - reduced-motion 下直接切换状态
 * - 收起时设置 inert，避免 Tab 进入不可见内容
 */
export default function Collapsible({
  open,
  children,
  className,
  contentId,
}: CollapsibleProps) {
  const outerRef = useRef<HTMLDivElement | null>(null)
  const innerRef = useRef<HTMLDivElement | null>(null)
  const controllerRef = useRef<SpringController | null>(null)
  const initializedRef = useRef(false)

  useIsomorphicLayoutEffect(() => {
    const outer = outerRef.current
    const inner = innerRef.current
    if (!outer || !inner) return

    inner.inert = !open

    const apply = (height: number, opacity: number) => {
      outer.style.height = `${Math.max(0, height)}px`
      outer.style.opacity = String(Math.min(1, Math.max(0, opacity)))
    }

    const targetHeight = open ? inner.scrollHeight : 0

    if (!initializedRef.current) {
      initializedRef.current = true
      if (open) {
        outer.style.height = 'auto'
        outer.style.opacity = '1'
      } else {
        apply(0, 0)
      }
      return
    }

    // 打断进行中的动画，读走它此刻的速度
    const pendingVelocity = controllerRef.current?.velocity ?? 0
    controllerRef.current?.stop()

    if (prefersReducedMotion()) {
      if (open) {
        outer.style.height = 'auto'
        outer.style.opacity = '1'
      } else {
        apply(0, 0)
      }
      controllerRef.current = null
      return
    }

    const startHeight = outer.getBoundingClientRect().height
    // 透明度跟高度同步推进，避免两条动画各自为政
    const denominator = Math.max(1, open ? targetHeight : startHeight)

    controllerRef.current = animateSpring(
      startHeight,
      targetHeight,
      value => apply(value, value / denominator),
      {
        velocity: pendingVelocity,
        onComplete: () => {
          if (open) {
            outer.style.height = 'auto'
            outer.style.opacity = '1'
          } else {
            apply(0, 0)
          }
          controllerRef.current = null
        },
      },
    )
  }, [open])

  useEffect(() => {
    return () => controllerRef.current?.stop()
  }, [])

  return (
    <div
      ref={outerRef}
      className={className}
      style={{ overflow: 'hidden' }}
      aria-hidden={!open}
    >
      <div ref={innerRef} id={contentId}>
        {children}
      </div>
    </div>
  )
}
