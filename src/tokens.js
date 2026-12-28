export const token = (name, surface = document.documentElement) =>
  getComputedStyle(surface)
    .getPropertyValue('--' + name)
    .trim()
