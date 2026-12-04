import type { AppPreferences } from '@ftai/plugin-sdk/app'
import { base64ToDataUrl, dataUrlToBase64, ImageError, toBackgroundDataUrl, type ImageFailure } from './image.ts'

/** 内容区表面保留的不透明度范围：越小背景图越明显，再小文字就看不清了。 */
export const MIN_SURFACE = 0.2
export const MAX_SURFACE = 1
export const DEFAULT_SURFACE = 0.7

/** 背景图的模糊半径范围（像素）：表面调得很透时靠它保住文字可读性。 */
export const MIN_BLUR = 0
export const MAX_BLUR = 24
export const DEFAULT_BLUR = 0

/** 背景图自身的不透明度范围：调低后图片变淡，露出应用原本的底色。 */
export const MIN_IMAGE_OPACITY = 0
export const MAX_IMAGE_OPACITY = 1
export const DEFAULT_IMAGE_OPACITY = 1

/** 内容区毛玻璃的模糊半径范围（像素）：只虚化内容区背后的图，图片本身不变。 */
export const MIN_FROST = 0
export const MAX_FROST = 40
export const DEFAULT_FROST = 0

/** 根节点上的类名与 CSS 变量：样式表按它们把应用表面改成半透明、把背景图虚化、给内容区加毛玻璃（见 style.css）。 */
const ROOT_CLASS = 'ftai-background-on'
/** 毛玻璃单独一个类：半径为 0 时不挂 backdrop-filter，省掉一层合成。 */
const FROST_CLASS = 'ftai-background-frost'
const SURFACE_VARIABLE = '--ftai-background-surface'
const BLUR_VARIABLE = '--ftai-background-blur'
const IMAGE_OPACITY_VARIABLE = '--ftai-background-image-opacity'
const FROST_VARIABLE = '--ftai-background-frost'

/** 界面要显示的失败原因。 */
export type BackgroundFailure = ImageFailure | 'saveFailed' | 'loadFailed' | 'clearFailed'

export interface BackgroundSnapshot {
  readonly enabled: boolean
  /** 内容区表面的不透明度，MIN_SURFACE..MAX_SURFACE。 */
  readonly surface: number
  /** 背景图的模糊半径（像素），MIN_BLUR..MAX_BLUR。 */
  readonly blur: number
  /** 背景图自身的不透明度，MIN_IMAGE_OPACITY..MAX_IMAGE_OPACITY。 */
  readonly imageOpacity: number
  /** 内容区毛玻璃的模糊半径（像素），MIN_FROST..MAX_FROST。 */
  readonly frost: number
  /** 背景图的 data URL；没设过为 null。 */
  readonly image: string | null
  /** 正在选图、保存或清除。 */
  readonly busy: boolean
  /** 最近一次操作的失败原因；没有失败为 null。 */
  readonly failure: BackgroundFailure | null
}

/** 后端提供的存取能力；Remote 命名空间挂上后才有。 */
export interface BackgroundPort {
  load(): Promise<string | null>
  save(base64: string): Promise<void>
  clear(): Promise<void>
}

/**
 * 把读到的值收进允许的范围；不是有限数时用默认值。
 * @param value - 偏好里读到的值。
 * @param min - 允许的最小值。
 * @param max - 允许的最大值。
 * @param fallback - 不是有限数时用的默认值。
 * @returns 可用的数值。
 */
function clamp(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback
}

/**
 * 每次 apply 独立一份状态；组件只订阅，快照引用在两次发布之间保持不变。
 * 背景层本身由 overlay 插槽画，这里只管状态、存取，以及根节点上的类名和变量。
 */
export function createBackground(saved: AppPreferences) {
  const listeners = new Set<() => void>()
  let snapshot: BackgroundSnapshot = {
    enabled: false,
    surface: DEFAULT_SURFACE,
    blur: DEFAULT_BLUR,
    imageOpacity: DEFAULT_IMAGE_OPACITY,
    frost: DEFAULT_FROST,
    image: null,
    busy: false,
    failure: null,
  }
  let port: BackgroundPort | undefined
  let alive = true
  // 用户做过操作后，启动时的慢读取不再覆盖当前状态。
  let edited = false
  // 每次用户操作加一；旧操作迟到的结果与失败不再写入。
  let revision = 0
  let loading = false
  let writes: Promise<void> = Promise.resolve()

  function publish(next: Partial<BackgroundSnapshot>) {
    snapshot = { ...snapshot, ...next }
    syncDocument()
    for (const listener of listeners) listener()
  }

  /**
   * 应用没有给插件开放背景扩展点：背景层画在内容之下后，页面底板仍会盖住它，
   * 只能借根节点上的类名和变量让样式表把底板改成半透明、把背景图虚化、给内容区加毛玻璃（见 style.css）。
   */
  function syncDocument() {
    const root = document.documentElement
    const on = snapshot.enabled && snapshot.image !== null
    root.classList.toggle(ROOT_CLASS, on)
    root.classList.toggle(FROST_CLASS, on && snapshot.frost > 0)
    root.style.setProperty(SURFACE_VARIABLE, String(snapshot.surface))
    root.style.setProperty(BLUR_VARIABLE, `${snapshot.blur}px`)
    root.style.setProperty(IMAGE_OPACITY_VARIABLE, String(snapshot.imageOpacity))
    root.style.setProperty(FROST_VARIABLE, `${snapshot.frost}px`)
  }

  /**
   * 顺序写入偏好；撤销后跳过尚未开始的写入，旧失败不盖掉新操作。
   * @param key - 偏好键。
   * @param value - 要写的值。
   * @param version - 发起这次写入时的操作序号。
   */
  function persist(key: string, value: unknown, version: number) {
    writes = writes.then(async () => { if (alive) await saved.set(key, value) }).catch(() => {
      if (alive && version === revision) publish({ failure: 'saveFailed' })
    })
  }

  /** 启用而图片还没读进来时，从后端取一次；同一时间只取一次。 */
  async function ensureImage() {
    const current = port
    if (!alive || !current || loading || !snapshot.enabled || snapshot.image !== null) return
    loading = true
    try {
      const base64 = await current.load()
      if (!alive) return
      publish({ image: base64 === null || base64 === '' ? null : base64ToDataUrl(base64) })
    } catch {
      if (alive) publish({ failure: 'loadFailed' })
    } finally {
      loading = false
    }
  }

  return {
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      if (!alive) return () => {}
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    /**
     * Remote 命名空间挂上或换手时调用。
     * @param next - 新的存取端口。
     * @returns 解绑函数；已有更新的端口接手时它什么都不做。
     */
    bind(next: BackgroundPort) {
      if (!alive) return () => {}
      port = next
      void ensureImage()
      return () => {
        if (!alive || port !== next) return
        port = undefined
      }
    },
    setEnabled(value: boolean) {
      if (!alive) return
      edited = true
      const version = ++revision
      publish({ enabled: value, failure: null })
      persist('enabled', value, version)
      if (value) void ensureImage()
    },
    setSurface(value: number) {
      if (!alive) return
      edited = true
      const version = ++revision
      const surface = clamp(value, MIN_SURFACE, MAX_SURFACE, DEFAULT_SURFACE)
      publish({ surface, failure: null })
      persist('surface', surface, version)
    },
    setBlur(value: number) {
      if (!alive) return
      edited = true
      const version = ++revision
      const blur = clamp(value, MIN_BLUR, MAX_BLUR, DEFAULT_BLUR)
      publish({ blur, failure: null })
      persist('blur', blur, version)
    },
    setImageOpacity(value: number) {
      if (!alive) return
      edited = true
      const version = ++revision
      const imageOpacity = clamp(value, MIN_IMAGE_OPACITY, MAX_IMAGE_OPACITY, DEFAULT_IMAGE_OPACITY)
      publish({ imageOpacity, failure: null })
      persist('imageOpacity', imageOpacity, version)
    },
    setFrost(value: number) {
      if (!alive) return
      edited = true
      const version = ++revision
      const frost = clamp(value, MIN_FROST, MAX_FROST, DEFAULT_FROST)
      publish({ frost, failure: null })
      persist('frost', frost, version)
    },
    /** 选图：缩放编码后交给后端保存，成功后立即显示并启用。 */
    async apply(file: File) {
      if (!alive) return
      edited = true
      const version = ++revision
      publish({ busy: true, failure: null })
      try {
        const dataUrl = await toBackgroundDataUrl(file)
        const current = port
        if (!current) throw new Error('ftai-background: remote namespace is not available')
        await current.save(dataUrlToBase64(dataUrl))
        if (!alive || version !== revision) return
        publish({ busy: false, image: dataUrl, enabled: true })
        persist('enabled', true, version)
      } catch (error) {
        if (!alive || version !== revision) return
        publish({ busy: false, failure: error instanceof ImageError ? error.reason : 'saveFailed' })
      }
    },
    /** 清除：删掉后端存的图片并关掉背景，界面回到应用默认底色。 */
    async clear() {
      if (!alive) return
      edited = true
      const version = ++revision
      publish({ busy: true, failure: null })
      try {
        const current = port
        if (!current) throw new Error('ftai-background: remote namespace is not available')
        await current.clear()
        if (!alive || version !== revision) return
        publish({ busy: false, image: null, enabled: false })
        persist('enabled', false, version)
      } catch {
        if (!alive || version !== revision) return
        publish({ busy: false, failure: 'clearFailed' })
      }
    },
    /** 启动钩子由应用运行时持有；慢读取不盖掉用户已经做过的操作。 */
    start() {
      let active = true
      void (async () => {
        const [enabled, surface, blur, imageOpacity, frost] = await Promise.all([
          saved.get('enabled', false),
          saved.get('surface', DEFAULT_SURFACE),
          saved.get('blur', DEFAULT_BLUR),
          saved.get('imageOpacity', DEFAULT_IMAGE_OPACITY),
          saved.get('frost', DEFAULT_FROST),
        ])
        if (!active || !alive || edited) return
        publish({
          enabled: enabled === true,
          surface: clamp(surface, MIN_SURFACE, MAX_SURFACE, DEFAULT_SURFACE),
          blur: clamp(blur, MIN_BLUR, MAX_BLUR, DEFAULT_BLUR),
          imageOpacity: clamp(imageOpacity, MIN_IMAGE_OPACITY, MAX_IMAGE_OPACITY, DEFAULT_IMAGE_OPACITY),
          frost: clamp(frost, MIN_FROST, MAX_FROST, DEFAULT_FROST),
        })
        await ensureImage()
      })().catch(() => {
        if (active && alive) publish({ failure: 'loadFailed' })
      })
      return () => { active = false }
    },
    dispose() {
      alive = false
      port = undefined
      listeners.clear()
      // 插件撤销时把根节点恢复原样，别把应用留在半透明或毛玻璃状态。
      document.documentElement.classList.remove(ROOT_CLASS, FROST_CLASS)
      document.documentElement.style.removeProperty(SURFACE_VARIABLE)
      document.documentElement.style.removeProperty(BLUR_VARIABLE)
      document.documentElement.style.removeProperty(IMAGE_OPACITY_VARIABLE)
      document.documentElement.style.removeProperty(FROST_VARIABLE)
    },
  }
}

export type Background = ReturnType<typeof createBackground>
