export function hasCustomBrand(channel: string | undefined) {
  return channel === 'custom' || channel === 'preview'
}
