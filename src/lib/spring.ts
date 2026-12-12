/**
 * 极小的弹簧动画引擎（无依赖）。
 *
 * 为什么不用 CSS transition：折叠面板在动画途中被再次点击时，应该从
 * 当前屏幕上的真实高度继续，并带走当前速度。CSS 无法把速度交给下一段
 * 过渡，会留下一个速度断点；这里用固定步长的半隐式欧拉积分，天然支持
 * 中途改目标（interruptible）和速度继承（velocity handoff）。
 *
 * 默认参数对应 Apple 的临界阻尼（damping ratio 1.0、response ≈ 0.34s）：
 * 不产生回弹，安静地停住。
 */

export interface SpringConfig {
  /** 刚度，越大越快 */
  stiffness?: number
  /** 阻尼，临界阻尼 ≈ 2 * sqrt(stiffness * mass) */
  damping?: number
  mass?: number
  /** 起始速度（单位/秒），用于手势释放或打断续接 */
  velocity?: number
  /** 距目标小于该值且速度足够小则停止 */
  restDelta?: number
  restSpeed?: number
  onComplete?: () => void
}

export interface SpringController {
  /** 立刻停止动画，保留当前 value / velocity 供下一次接续 */
  stop: () => void
  value: number
  velocity: number
}

const DEFAULT_STIFFNESS = 340
const DEFAULT_DAMPING = 38 // 2 * sqrt(340) ≈ 36.9，略微过阻尼，绝不回弹
const DEFAULT_MASS = 1
const MAX_FRAME = 1 / 30
const SUB_STEP = 1 / 120

export function animateSpring(
  from: number,
  to: number,
  onUpdate: (value: number, velocity: number) => void,
  config: SpringConfig = {},
): SpringController {
  const {
    stiffness = DEFAULT_STIFFNESS,
    damping = DEFAULT_DAMPING,
    mass = DEFAULT_MASS,
    velocity: initialVelocity = 0,
    restDelta = 0.5,
    restSpeed = 0.5,
    onComplete,
  } = config

  let raf = 0
  let last = typeof performance !== 'undefined' ? performance.now() : 0
  let finished = false

  const controller: SpringController = {
    value: from,
    velocity: initialVelocity,
    stop: () => {
      finished = true
      if (raf) cancelAnimationFrame(raf)
      raf = 0
    },
  }

  const tick = (now: number) => {
    if (finished) return

    const elapsed = Math.min(Math.max((now - last) / 1000, 0), MAX_FRAME)
    last = now

    // 固定子步长，避免不同刷新率下积分结果漂移
    const steps = Math.max(1, Math.ceil(elapsed / SUB_STEP))
    const dt = elapsed / steps

    for (let i = 0; i < steps; i++) {
      const springForce = -stiffness * (controller.value - to)
      const dampingForce = -damping * controller.velocity
      const acceleration = (springForce + dampingForce) / mass
      controller.velocity += acceleration * dt
      controller.value += controller.velocity * dt
    }

    if (
      Math.abs(controller.value - to) < restDelta &&
      Math.abs(controller.velocity) < restSpeed
    ) {
      controller.value = to
      controller.velocity = 0
      finished = true
      onUpdate(to, 0)
      onComplete?.()
      return
    }

    onUpdate(controller.value, controller.velocity)
    raf = requestAnimationFrame(tick)
  }

  raf = requestAnimationFrame(tick)
  return controller
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
