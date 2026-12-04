import type { Context } from 'cordis'
import type {} from '@ftai/plugin-sdk/features'
import type {} from '@ftai/plugin-sdk/remote'
import type {} from 'ftai-plugin-background/remote'
import { preferences } from '@ftai/plugin-sdk/app'
import { IconPhoto } from '@tabler/icons-react'
import { createBackground } from './background.ts'
import { createViews } from './Views.tsx'
import zhCN from './i18n/zh-CN.ts'
import enUS from './i18n/en-US.ts'
import zhMeta from '../../locale/zh-CN.json'
import enMeta from '../../locale/en.json'
import './style.css'

export const name = 'ftai-plugin-background'
export const inject = ['ftaiFeatures', 'remote']

/** 注册、私有文案与状态均由调用方作用域持有；组件不持有 Context，也不自行挂 React root。 */
export function apply(ctx: Context) {
  const messages = ctx.ftaiFeatures.createMessageScope({ 'zh-CN': zhCN, 'en-US': enUS })
  const background = createBackground(preferences('ftai-background'))
  ctx.effect(() => () => { background.dispose() }, 'ftai-background: state')
  const { Page, Backdrop } = createViews(messages, background)
  const label = () => (messages.locale() === 'zh-CN' ? zhMeta : enMeta).meta
  ctx.ftaiFeatures.register({
    id: 'ftai-background', name: () => label().title, description: () => label().description,
    settings: { label: () => messages.t('page.title'), icon: IconPhoto, group: 'personal', order: 99, component: Page },
    // 背景层挂在应用根节点下、画在所有内容之后；撤销时应用卸载它，根节点上的类名由 dispose 清掉。
    overlay: Backdrop,
    setup: background.start,
  })
  // 命名空间由宿主一半自动提供；撤销时解绑本次登记，不覆盖后来接手的调用端口。
  ctx.inject(['remote.ftaiBackground'], remoteCtx => {
    const remote = remoteCtx.remote.ftaiBackground
    remoteCtx.effect(() => background.bind({
      load: async () => {
        const result = await remote.load()
        if (!result.ok) throw new Error(result.error.code)
        return result.value
      },
      save: async base64 => {
        const result = await remote.save(base64)
        if (!result.ok) throw new Error(result.error.code)
      },
      clear: async () => {
        const result = await remote.clear()
        if (!result.ok) throw new Error(result.error.code)
      },
    }), 'ftai-background: remote')
  })
}
