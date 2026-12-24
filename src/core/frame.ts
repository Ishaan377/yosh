import type { Spot } from './pointer.ts'

export interface Size { width: number; height: number }

/** Where a spot in the camera picture (0 to 1) lands on a screen that the picture covers completely, cropping what doesn't fit. */
export function onScreen(spot: Spot, picture: Size, screen: Size, mirrored: boolean): { x: number; y: number } {
  const known = picture.width > 0 && picture.height > 0
  const scale = known ? Math.max(screen.width / picture.width, screen.height / picture.height) : 1
  const width = known ? picture.width * scale : screen.width, height = known ? picture.height * scale : screen.height
  const x = (screen.width - width) / 2 + spot.x * width
  return { x: mirrored ? screen.width - x : x, y: (screen.height - height) / 2 + spot.y * height }
}
