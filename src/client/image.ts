/** 长边上限：超过的图等比缩小后再存，避免几千万像素的原图拖慢读取与渲染。 */
const MAX_EDGE = 2560

/** JPEG 编码质量。 */
const JPEG_QUALITY = 0.85

/** 选中的原始文件大小上限，超过就不解码。 */
const MAX_FILE_BYTES = 40 * 1024 * 1024

/** 选图失败的原因，界面按它取文案。 */
export type ImageFailure = 'notImage' | 'tooLarge' | 'decodeFailed'

/** 选图阶段的失败；后端存取的失败由调用方另行归类。 */
export class ImageError extends Error {
  /**
   * @param reason - 失败原因。
   */
  constructor(readonly reason: ImageFailure) {
    super(reason)
  }
}

/**
 * 把用户选中的图片文件转成可以直接当背景用的 JPEG data URL。
 * @param file - 用户选中的文件。
 * @returns `data:image/jpeg;base64,...`。
 * @throws ImageError - 不是图片、太大或解不开。
 */
export async function toBackgroundDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new ImageError('notImage')
  if (file.size > MAX_FILE_BYTES) throw new ImageError('tooLarge')
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new ImageError('decodeFailed')
  }
  try {
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height))
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) throw new ImageError('decodeFailed')
    // JPEG 没有透明通道：先铺一层黑底，透明图片的透明处不会变成花斑。
    context.fillStyle = '#000'
    context.fillRect(0, 0, width, height)
    context.drawImage(bitmap, 0, 0, width, height)
    return canvas.toDataURL('image/jpeg', JPEG_QUALITY)
  } finally {
    bitmap.close()
  }
}

/**
 * 去掉 data URL 的前缀，留下要交给后端保存的 base64。
 * @param dataUrl - `data:image/jpeg;base64,...`。
 * @returns base64 部分。
 */
export function dataUrlToBase64(dataUrl: string): string {
  const comma = dataUrl.indexOf(',')
  return comma === -1 ? '' : dataUrl.slice(comma + 1)
}

/**
 * 把后端读回的 base64 拼回 data URL。
 * @param base64 - 图片内容的 base64。
 * @returns `data:image/jpeg;base64,...`。
 */
export function base64ToDataUrl(base64: string): string {
  return `data:image/jpeg;base64,${base64}`
}
