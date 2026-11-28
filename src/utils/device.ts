export function isTabletLandscape(): boolean {
  if (typeof window === 'undefined') return false

  const width = window.innerWidth
  const height = window.innerHeight
  const ratio = width / Math.max(height, 1)
  const isLandscape = width > height
  const isReferenceSize = width >= 1000 && width <= 2200 && height >= 600 && height <= 1400
  const isSixteenTen = ratio >= 1.45 && ratio <= 1.75
  const userAgent = navigator.userAgent.toLowerCase()
  const tabletUserAgent = /ipad|tablet|android(?!.*mobile)/.test(userAgent)
  const touchDevice = navigator.maxTouchPoints > 0
  const coarsePointer = window.matchMedia('(pointer: coarse)').matches

  return isLandscape && isReferenceSize && isSixteenTen &&
    (tabletUserAgent || (touchDevice && coarsePointer))
}
