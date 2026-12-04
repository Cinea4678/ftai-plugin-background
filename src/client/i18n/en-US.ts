export default {
  page: { title: 'Background image', description: 'Set a background image for FtAi Desktop and choose how much the content area covers it.' },
  enable: { title: 'Enable background', description: 'Turn it off to restore the default app background.' },
  image: { title: 'Image', description: 'Picking an image applies it right away and turns the background on. The image is scaled down and stored on this machine.', choose: 'Choose image', busy: 'Working', clear: 'Clear', previewAlt: 'Preview of the current background image' },
  surface: { title: 'Content opacity', description: 'Lower values show more of the image. Very low values make text hard to read.' },
  blur: { title: 'Background blur', description: 'Blurs the image so text stays readable when the opacity is low.', value: '{value} px' },
  imageOpacity: { title: 'Image opacity', description: 'Lower values fade the image toward the app background. At 0% the image is hidden.' },
  frost: { title: 'Content blur', description: 'Frosts the content area: only what is behind it is blurred, the image itself stays sharp, so text is easier to read.', value: '{value} px' },
  failure: {
    notImage: 'Please choose an image file.',
    tooLarge: 'That image is too large. Choose one under 40 MB.',
    decodeFailed: 'That image could not be decoded. Try another one.',
    saveFailed: 'Saving failed. Please try again.',
    loadFailed: 'Could not read the saved background image.',
    clearFailed: 'Clearing failed. Please try again.',
  },
}
