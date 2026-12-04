import { useRef, useSyncExternalStore } from 'react'
import { Button, SettingsGroup, SettingsPage, SettingsRow, Switch, useMessages } from '@ftai/plugin-sdk/app'
import type { MessageScope } from '@ftai/plugin-sdk/features'
import type { Background } from './background.ts'
import { MAX_BLUR, MAX_FROST, MAX_IMAGE_OPACITY, MAX_SURFACE, MIN_BLUR, MIN_FROST, MIN_IMAGE_OPACITY, MIN_SURFACE } from './background.ts'

/** 组件在 apply 中只创建一次；订阅函数与不可变快照在这一代内稳定。 */
export function createViews(messages: MessageScope, background: Background) {
  function Page() {
    const { t, n } = useMessages(messages)
    const { enabled, surface, blur, imageOpacity, frost, image, busy, failure } = useSyncExternalStore(background.subscribe, background.getSnapshot, background.getSnapshot)
    const fileInput = useRef<HTMLInputElement>(null)
    return <SettingsPage title={t('page.title')} description={t('page.description')}>
      <SettingsGroup>
        <SettingsRow title={t('enable.title')} description={t('enable.description')}
          action={<Switch checked={enabled} onCheckedChange={background.setEnabled} aria-label={t('enable.title')} />} />
        <SettingsRow title={t('image.title')} description={t('image.description')}
          action={<div className="ftai-background-actions">
            {/* 真正的文件选择框藏起来，由「选择图片」按钮触发；选完把值清空，同一张图可以再选一次。 */}
            <input ref={fileInput} type="file" accept="image/*" className="ftai-background-file"
              onChange={event => {
                const file = event.target.files?.[0]
                event.target.value = ''
                if (file) void background.apply(file)
              }} />
            <Button variant="outline" size="sm" disabled={busy} onClick={() => { fileInput.current?.click() }}>{busy ? t('image.busy') : t('image.choose')}</Button>
            <Button variant="ghost" size="sm" disabled={busy || image === null} onClick={() => { void background.clear() }}>{t('image.clear')}</Button>
          </div>}>
          {image && <img className="ftai-background-preview" src={image} alt={t('image.previewAlt')} />}
          {failure && <p className="ftai-background-note" role="alert">{t(`failure.${failure}`)}</p>}
        </SettingsRow>
        <SettingsRow title={t('imageOpacity.title')} description={t('imageOpacity.description')}
          action={<span className="ftai-background-value">{n(imageOpacity, { style: 'percent', maximumFractionDigits: 0 })}</span>}
          content={<input type="range" className="ftai-background-range" min={MIN_IMAGE_OPACITY} max={MAX_IMAGE_OPACITY} step={0.01} value={imageOpacity}
            onChange={event => { background.setImageOpacity(Number(event.target.value)) }} aria-label={t('imageOpacity.title')} />} />
        <SettingsRow title={t('blur.title')} description={t('blur.description')}
          action={<span className="ftai-background-value">{t('blur.value', { value: n(blur, { maximumFractionDigits: 0 }) })}</span>}
          content={<input type="range" className="ftai-background-range" min={MIN_BLUR} max={MAX_BLUR} step={1} value={blur}
            onChange={event => { background.setBlur(Number(event.target.value)) }} aria-label={t('blur.title')} />} />
        <SettingsRow title={t('surface.title')} description={t('surface.description')}
          action={<span className="ftai-background-value">{n(surface, { style: 'percent', maximumFractionDigits: 0 })}</span>}
          content={<input type="range" className="ftai-background-range" min={MIN_SURFACE} max={MAX_SURFACE} step={0.02} value={surface}
            onChange={event => { background.setSurface(Number(event.target.value)) }} aria-label={t('surface.title')} />} />
        <SettingsRow title={t('frost.title')} description={t('frost.description')}
          action={<span className="ftai-background-value">{t('frost.value', { value: n(frost, { maximumFractionDigits: 0 }) })}</span>}
          content={<input type="range" className="ftai-background-range" min={MIN_FROST} max={MAX_FROST} step={1} value={frost}
            onChange={event => { background.setFrost(Number(event.target.value)) }} aria-label={t('frost.title')} />} />
      </SettingsGroup>
    </SettingsPage>
  }
  /** 背景层：没有图片或没启用时不占位，也不拦截任何指针事件。 */
  function Backdrop() {
    const { enabled, image } = useSyncExternalStore(background.subscribe, background.getSnapshot, background.getSnapshot)
    if (!enabled || image === null) return null
    return <div className="ftai-background-layer" style={{ backgroundImage: `url("${image}")` }} aria-hidden="true" />
  }
  return { Page, Backdrop }
}
