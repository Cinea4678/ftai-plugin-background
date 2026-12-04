/**
 * 插件后端：把背景图片存进插件自己的数据目录，并经 Remote 命名空间 `ftaiBackground` 交给前端。
 * 插件停用或卸载时 Remote 服务随插件一起撤销；已存的图片留在数据目录里，重装后接着用。
 *
 * 前端直接调用这里标注了 `@Remote` 的方法，参数与返回值只能是 JSON；构建时 `ftai-plugin-remote` 生成前端用的
 * 调用描述与类型（`lib/remote.*`）。图片固定存成 JPEG（前端选图时统一缩放并编码），所以这里只有一个固定文件名，不记 MIME。
 * `cordis` 与 `@ftai/plugin-sdk` 写在 devDependencies：运行时由 FtAi 的插件运行时把它们解析到应用自带的那一份，不打进产物。
 * @module ftai-plugin-background
 */
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { Context } from 'cordis'
import { Remote, RemoteError, TypertRemoteService } from '@ftai/plugin-sdk/host'

declare module 'cordis' {
  interface Context {
    ftaiBackground: FtaiBackground
  }
}

/** 图片在数据目录里的文件名。 */
const IMAGE_FILE = 'background.jpg'

/** 前端传来的 base64 长度上限（约 12 MiB 原始字节）：前端已把长边缩到 2560，正常远小于它，超过就不收。 */
const MAX_BASE64_LENGTH = 16 * 1024 * 1024

/** 插件本体，同时是 `ctx.remote.ftaiBackground` 背后的服务。 */
export class FtaiBackground extends TypertRemoteService {
  static inject = ['localInstall']

  private readonly imagePath: string

  /**
   * @param ctx - 插件上下文。
   */
  constructor(ctx: Context) {
    // 服务名同时是 remote 命名空间，由插件 id 派生，所有插件里唯一
    super(ctx, 'ftaiBackground')
    this.imagePath = join(ctx.localInstall.dataDir, IMAGE_FILE)
  }

  /**
   * 读出已存的图片。
   * @returns base64（不含 `data:` 前缀）；还没存过图片时为 null。
   */
  @Remote
  async load(): Promise<string | null> {
    try {
      return (await readFile(this.imagePath)).toString('base64')
    } catch (error) {
      // 只有「文件不存在」是正常情况：用户还没设过背景，或刚清掉。其余错误照实抛给前端。
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
      throw error
    }
  }

  /**
   * 覆盖保存一张图片。
   * @param base64 - 图片内容的 base64（不含 `data:` 前缀），由前端编码成 JPEG 后传来。
   */
  @Remote
  async save(base64: string): Promise<void> {
    if (typeof base64 !== 'string' || base64.length === 0 || base64.length > MAX_BASE64_LENGTH) {
      throw new RemoteError('remote/bad-request', 'background image must be a non-empty base64 string within the size limit', {})
    }
    // 数据目录可能还不存在（首次使用），父目录一并建好。
    await mkdir(dirname(this.imagePath), { recursive: true })
    // 先写临时文件再改名：中途退出时不会留下半张图把原来的背景弄坏。
    const temporary = `${this.imagePath}.tmp`
    await writeFile(temporary, Buffer.from(base64, 'base64'))
    await rename(temporary, this.imagePath)
  }

  /** 删掉已存的图片；本来就没有时什么都不做。 */
  @Remote
  async clear(): Promise<void> {
    await rm(this.imagePath, { force: true })
  }
}

export default FtaiBackground
