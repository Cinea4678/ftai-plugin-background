export default {
  page: { title: '背景图片', description: '给 FtAi Desktop 铺一张背景图，并决定内容区盖住多少。' },
  enable: { title: '启用背景', description: '关掉后恢复应用默认的底色。' },
  image: { title: '背景图片', description: '选一张图片后会立即生效并自动启用。图片会等比缩小后保存在本机。', choose: '选择图片', busy: '处理中', clear: '清除', previewAlt: '当前背景图片的预览' },
  surface: { title: '内容区不透明度', description: '调低后背景图更明显，调得太低文字会看不清。' },
  blur: { title: '背景模糊', description: '把背景图虚化，不透明度调低时文字仍然看得清。', value: '{value} 像素' },
  imageOpacity: { title: '图片不透明度', description: '调低后背景图变淡，露出应用原本的底色；调到 0% 就完全看不见图片。' },
  frost: { title: '内容区虚化', description: '给内容区加毛玻璃：只虚化内容区背后的图，图片本身不变，文字更好认。', value: '{value} 像素' },
  failure: {
    notImage: '请选择图片文件。',
    tooLarge: '图片太大，请换一张小于 40 MB 的图片。',
    decodeFailed: '这张图片无法解码，请换一张。',
    saveFailed: '保存失败，请重试。',
    loadFailed: '读取已保存的背景图片失败。',
    clearFailed: '清除失败，请重试。',
  },
}
