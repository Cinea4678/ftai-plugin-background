# ftai-plugin-background 开发说明

这份是给开发者看的，不随插件发布（不在 package.json 的 `files` 里）。插件市场的详情页显示的是 `README.md`。

FtAi Desktop 插件：前端提供设置页与画在内容之下的背景层，后端把图片存进插件自己的数据目录。

```bash
pnpm install
pnpm build
```

构建依次执行后端 `tsc`、`ftai-plugin-remote`、前端 `tsc` 和 `vite build`。前端继承 `@ftai/plugin-sdk/tsconfig.client.json`，使用 `defineClientConfig`；产物 `lib/client.js` 由应用加载，不是独立网页。

| 位置 | 内容 |
|---|---|
| `src/index.ts` | 后端：经 Remote 命名空间 `ftaiBackground` 存取数据目录里的 `background.jpg` |
| `src/client/index.ts` | 前端入口：注册功能、私有文案、状态和 remote 连接 |
| `src/client/background.ts` | 状态快照、偏好与图片存取，以及根节点上的类名和变量 |
| `src/client/image.ts` | 选中的文件缩放并编码成 JPEG data URL |
| `src/client/Views.tsx` | `SettingsPage`、`SettingsGroup`、`SettingsRow` 组成的设置页，以及背景层 |
| `src/client/i18n/` | 简体中文和英文，键一致、私有作用域、跟随应用语言 |
| `locale/` | 「插件」页的名称与说明，以及卸载时说明的数据（`meta.data`） |
| `src/client/style.css` | 背景层与设置页样式，以及让图片透出来的规则（页面底板半透明、主内容区是另一个元素时去掉它自己的底色）、内容区毛玻璃、底部输入框的毛玻璃底衬，以及新对话空态下改由卡片与项目栏各自虚化 |

应用组件从 `@ftai/plugin-sdk/app` 具名引用，插槽类型和注册服务在 `/features`，通过 `ctx.ftaiFeatures` 注册。React 和 ReactDOM 18.3.1 由 `@ftai/client-react` 共享，`@ftai/client-app` 提供组件和 hook；`ftai.client.external` 必须声明这两行，不要自行创建 React root。`cordis` 和 SDK 写在 `devDependencies`，由应用提供同一份运行时。前后端不互相引用运行时代码。

生命周期由 `ctx.effect` 和组件 effect 管理；停用、卸载、热替换会撤掉插槽、文案、样式和资源，并清掉根节点上的类名与变量。已发出的 remote 调用会跑完，但旧结果不再写入新代。前端不要 `$mount` 调用描述，等 `remote.ftaiBackground` 挂上后再使用。

## 发布与安装

推 `v*` 标签后由 GitHub Actions（`.github/workflows/publish.yml`）构建并用可信发布（OIDC）发到 npm，不需要令牌；标签与 `package.json` 的版本不一致时不会发布。日常发版：

```bash
npm version patch -m "chore: 发布 v%s"
git push --follow-tags origin main
```

装法是在 FtAi 的「插件」页右上角「添加」→「按包名安装」。刚发布的版本有 24 小时冷却，马上测试时请写「包名@版本」。发布前想在本机试装，可以起一个本机 npm 源，启动应用时设 `FTAI_PLUGIN_REGISTRY=<本机源地址>`。

开发文档见 <https://ftai.chat/desktop/docs/plugins/>。
