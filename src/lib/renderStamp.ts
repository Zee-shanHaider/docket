export type StampRenderOptions = {
  subject: string
  author: string
  /** Subtitle date string already formatted for display (e.g. "9:36 PM, 18 May 2026"). */
  dateLabel: string
  /** Hex color used for border + text. */
  color: string
}

const DPR = 2
const PADDING_X = 22
const PADDING_Y = 14
const RADIUS = 10
const BORDER_WIDTH = 3
const SUBJECT_FONT = '700 28px "Inter", system-ui, sans-serif'
const SUBTITLE_FONT = '400 14px "Inter", system-ui, sans-serif'
const SUBTITLE_GAP = 6

/** Pre-renders a stamp design to a PNG data URL so it can be inserted as a Fabric image. */
export function renderStampDataUrl(opts: StampRenderOptions): string {
  const subject = opts.subject.trim() || "Stamp"
  const subtitle = `By ${opts.author.trim() || "Author"} at ${opts.dateLabel}`
  const color = opts.color || "#15803d"

  const measure = document.createElement("canvas")
  const mctx = measure.getContext("2d")!
  mctx.font = SUBJECT_FONT
  const subjectWidth = mctx.measureText(subject).width
  mctx.font = SUBTITLE_FONT
  const subtitleWidth = mctx.measureText(subtitle).width

  const contentWidth = Math.ceil(Math.max(subjectWidth, subtitleWidth))
  const contentHeight = Math.ceil(28 + SUBTITLE_GAP + 14)

  const cssW = contentWidth + PADDING_X * 2
  const cssH = contentHeight + PADDING_Y * 2

  const canvas = document.createElement("canvas")
  canvas.width = Math.ceil(cssW * DPR)
  canvas.height = Math.ceil(cssH * DPR)
  const ctx = canvas.getContext("2d")!
  ctx.scale(DPR, DPR)

  ctx.clearRect(0, 0, cssW, cssH)

  const half = BORDER_WIDTH / 2
  const rx = half
  const ry = half
  const rw = cssW - BORDER_WIDTH
  const rh = cssH - BORDER_WIDTH
  ctx.beginPath()
  ctx.moveTo(rx + RADIUS, ry)
  ctx.lineTo(rx + rw - RADIUS, ry)
  ctx.quadraticCurveTo(rx + rw, ry, rx + rw, ry + RADIUS)
  ctx.lineTo(rx + rw, ry + rh - RADIUS)
  ctx.quadraticCurveTo(rx + rw, ry + rh, rx + rw - RADIUS, ry + rh)
  ctx.lineTo(rx + RADIUS, ry + rh)
  ctx.quadraticCurveTo(rx, ry + rh, rx, ry + rh - RADIUS)
  ctx.lineTo(rx, ry + RADIUS)
  ctx.quadraticCurveTo(rx, ry, rx + RADIUS, ry)
  ctx.closePath()

  ctx.fillStyle = "#ffffff"
  ctx.fill()
  ctx.lineWidth = BORDER_WIDTH
  ctx.strokeStyle = color
  ctx.stroke()

  ctx.fillStyle = color
  ctx.textBaseline = "top"
  ctx.font = SUBJECT_FONT
  ctx.fillText(subject, PADDING_X, PADDING_Y)
  ctx.font = SUBTITLE_FONT
  ctx.fillText(subtitle, PADDING_X, PADDING_Y + 28 + SUBTITLE_GAP)

  return canvas.toDataURL("image/png")
}

export function formatStampDateLabel(d: Date): string {
  const time = d.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  })
  const day = d.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
  return `${time}, ${day}`
}
