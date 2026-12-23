"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

type PixelFieldProps = {
  className?: string
  /** Size of one pixel cell; matches the grid overlay. */
  cell?: number
  /** Grid offset so cells sit exactly inside the grid lines. */
  offset?: [number, number]
  /** Radius of the lit area around the pointer, in cells. */
  radius?: number
}

/** The four flat shades a lit cell can take (multiplied by --pixel-strength). */
const SHADES = [0.22, 0.45, 0.7, 1]

/**
 * Look of a lit box, like a tile: a thin accent line around it, a pale rim on
 * all four sides just inside the line, and a flat colour block in the middle
 * with soft edges. A fine static grain sits on top.
 */
const LOOK = {
  light: { line: 0.62, rim: 0.42, inset: 1.2, soft: 0.8, grain: 0.07 },
  dark: { line: 0.55, rim: 0.42, inset: 1.2, soft: 0.8, grain: 0.06 },
}

/**
 * Fade over the three outer rings of boxes. The outermost ring is nearly
 * invisible: each box goes from EDGE_INNER on its inner side (towards the
 * middle) to nothing on its outer side, with no lines of its own. The next two
 * rings follow at EDGE_FADE strength; everything further in is at full strength.
 */
const EDGE_INNER = 0.3
const EDGE_FADE = [0.3, 0.6]

/** Pre-rendered directions for the outermost ring's gradient boxes. */
const EDGE_DIRECTIONS = 16
/** Pre-rendered grain variants for ordinary boxes, so the grain does not visibly repeat. */
const FILL_VARIANTS = 4

/** Stable per-cell noise: the same cell always gets the same value, so nothing flickers. */
function hash(x: number, y: number) {
  let h = (x * 374761393 + y * 668265263) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h ^= h >>> 16
  return (h >>> 0) / 4294967295
}

/** A square of fixed random grain (same for a given seed, so it never flickers). */
function makeGrain(size: number, seed: number) {
  const c = document.createElement("canvas")
  c.width = size
  c.height = size
  const g = c.getContext("2d")
  if (!g) return null
  const img = g.createImageData(size, size)
  let s = seed | 0
  const rand = () => {
    s = (Math.imul(s, 1103515245) + 12345) | 0
    return ((s >>> 0) % 100000) / 100000
  }
  for (let p = 0; p < img.data.length; p += 4) {
    const v = rand() > 0.5 ? 255 : 0
    img.data[p] = v
    img.data[p + 1] = v
    img.data[p + 2] = v
    img.data[p + 3] = Math.round(rand() * 255)
  }
  g.putImageData(img, 0, 0)
  return c
}

type Box = { x0: number; y0: number; x1: number; y1: number } // in cells, inclusive

/**
 * Pixel grid for the hero and the CTA.
 * Only active while the pointer is over its section. Cells around the pointer
 * fade in and hold steady while the pointer rests. Each lit cell looks like a
 * tile: a thin accent line around it, a pale rim inside the line on all four
 * sides, and a flat colour block in the middle, all under a fine static grain.
 * The three outer rings of boxes fade out towards the edge of the patch.
 *
 * Performance: every box look is pre-rendered once per theme (grain and edge
 * gradients included), only the cells near the pointer are updated, the canvas
 * only covers the lit patch and moves with it (hidden when nothing is lit), and
 * the loop stops as soon as everything has settled.
 */
export function PixelField({ className, cell = 28, offset = [6, 1], radius = 8.5 }: PixelFieldProps) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null)
  const [ox, oy] = offset

  React.useEffect(() => {
    const canvas = canvasRef.current
    const host = canvas?.parentElement
    if (!canvas || !host) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return

    let w = 0
    let h = 0
    let dpr = 1
    let cols = 0
    let rows = 0
    let level = new Float32Array(0) // shown shade of each cell, 0–1
    let presence = new Float32Array(0) // 0–1: drives the lines around the cell
    let outer = new Float32Array(0) // 0–1: eased "is in the outermost ring"
    let goal = new Float32Array(0) // this frame's target shade per cell
    let ring = new Uint8Array(0) // 1–3 = outer rings (1 outermost), 4 = further in
    let reachNoise = new Float32Array(0) // fixed per-cell reach, for an uneven outline
    let mix = new Float32Array(0) // fixed per-cell shade variation
    let variant = new Uint8Array(0) // fixed per-cell grain variant
    let glow = "#4f8ff7"
    let strength = 0.5
    let dark = false
    let fills: HTMLCanvasElement[] = []
    let edges: HTMLCanvasElement[] = []
    let raf = 0
    let last = 0
    let hovering = false
    let pointer: { x: number; y: number } | null = null // client coords
    let center = { x: -1e6, y: -1e6 } // pointer in cells (last known)
    let hostRect = host.getBoundingClientRect() // refreshed at most once per frame
    let rectFrame = -1 // frame the rect was last read in
    let frameNo = 0
    let inView = true // sections off screen skip all pointer work
    canvas.style.display = "none"
    let active: Box | null = null // cells that are lit or still fading
    let view: Box | null = null // cells the (small, moving) canvas currently covers
    let viewX = 0 // canvas origin in device pixels (whole numbers, so boxes land on pixels)
    let viewY = 0

    /* ---------- pre-rendered boxes (once per theme / size) ---------- */
    const makeTile = (paint: (g: CanvasRenderingContext2D, s: number) => void) => {
      const s = cell - 1
      const c = document.createElement("canvas")
      c.width = Math.ceil(s * dpr)
      c.height = Math.ceil(s * dpr)
      const g = c.getContext("2d")
      if (!g) return null
      g.scale(dpr, dpr)
      paint(g, s)
      return c
    }

    const buildSprites = () => {
      const look = dark ? LOOK.dark : LOOK.light
      const px = Math.ceil((cell - 1) * dpr)

      // the box itself: pale rim on all four sides + flat block with soft edges
      const paintBox = (g: CanvasRenderingContext2D, s: number) => {
        g.fillStyle = glow
        g.globalAlpha = look.rim
        g.fillRect(0, 0, s, s)
        g.globalAlpha = 1
        g.shadowColor = glow
        g.shadowBlur = look.soft * dpr
        const k = look.inset
        g.fillRect(k, k, s - k * 2, s - k * 2)
        g.shadowBlur = 0
      }
      // fine grain, only where the box has colour
      const paintGrain = (g: CanvasRenderingContext2D, seed: number) => {
        const grain = makeGrain(px, seed)
        if (!grain) return
        g.save()
        g.setTransform(1, 0, 0, 1, 0, 0)
        g.globalCompositeOperation = "source-atop"
        g.globalAlpha = look.grain
        g.drawImage(grain, 0, 0)
        g.restore()
      }

      fills = []
      for (let v = 0; v < FILL_VARIANTS; v++) {
        const t = makeTile((g, s) => {
          paintBox(g, s)
          paintGrain(g, 1234567 + v * 7919)
        })
        if (t) fills.push(t)
      }

      // outermost ring: the same box, fading from its inner side (towards the
      // middle) to nothing on its outer side, one per direction
      edges = []
      for (let d = 0; d < EDGE_DIRECTIONS; d++) {
        const a = (d / EDGE_DIRECTIONS) * Math.PI * 2
        const dx = Math.cos(a)
        const dy = Math.sin(a)
        const t = makeTile((g, s) => {
          paintBox(g, s)
          paintGrain(g, 7654321 + d * 104729)
          const gr = g.createLinearGradient(s / 2 - (dx * s) / 2, s / 2 - (dy * s) / 2, s / 2 + (dx * s) / 2, s / 2 + (dy * s) / 2)
          gr.addColorStop(0, "rgba(0,0,0,1)")
          gr.addColorStop(1, "rgba(0,0,0,0)")
          g.globalCompositeOperation = "destination-in"
          g.fillStyle = gr
          g.fillRect(0, 0, s, s)
          g.globalCompositeOperation = "source-over"
        })
        if (t) edges.push(t)
      }
    }

    const readTokens = () => {
      const s = getComputedStyle(document.documentElement)
      glow = s.getPropertyValue("--brand-glow").trim() || glow
      strength = parseFloat(s.getPropertyValue("--pixel-strength")) || strength
      dark = document.documentElement.classList.contains("dark")
      buildSprites()
      draw()
    }

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = host.clientWidth
      h = host.clientHeight
      cols = Math.ceil((w - ox) / cell) + 1
      rows = Math.ceil((h - oy) / cell) + 1
      const n = cols * rows
      level = new Float32Array(n)
      presence = new Float32Array(n)
      outer = new Float32Array(n)
      goal = new Float32Array(n)
      ring = new Uint8Array(n)
      reachNoise = new Float32Array(n)
      mix = new Float32Array(n)
      variant = new Uint8Array(n)
      for (let gy = 0; gy < rows; gy++) {
        for (let gx = 0; gx < cols; gx++) {
          const i = gy * cols + gx
          reachNoise[i] = hash(gx, gy)
          mix[i] = hash(gx + 101, gy + 57)
          variant[i] = Math.floor(hash(gx + 31, gy + 17) * FILL_VARIANTS) % FILL_VARIANTS
        }
      }
      active = null
      setView(null)
      buildSprites()
    }

    /**
     * The canvas only covers the lit patch (plus some headroom) and is moved
     * into place, instead of spanning the whole section. Far fewer pixels are
     * uploaded and composited each frame, which matters most when the browser
     * draws canvas in software. With nothing lit, the canvas is hidden.
     */
    const VIEW_PAD = 4 // cells of headroom around the patch
    function setView(next: Box | null) {
      view = next
      if (!next) {
        canvas!.style.display = "none"
        return
      }
      viewX = Math.round((ox + next.x0 * cell - 1) * dpr)
      viewY = Math.round((oy + next.y0 * cell - 1) * dpr)
      const dw = Math.ceil(((next.x1 - next.x0 + 1) * cell + 3) * dpr)
      const dh = Math.ceil(((next.y1 - next.y0 + 1) * cell + 3) * dpr)
      canvas!.width = dw
      canvas!.height = dh
      canvas!.style.width = `${dw / dpr}px`
      canvas!.style.height = `${dh / dpr}px`
      canvas!.style.transform = `translate3d(${viewX / dpr}px, ${viewY / dpr}px, 0)`
      canvas!.style.display = "block"
    }
    /** Make sure the canvas covers the active cells; grow or shrink it if needed. */
    function fitView(need: Box) {
      const area = (b: Box) => (b.x1 - b.x0 + 1) * (b.y1 - b.y0 + 1)
      const covers =
        view && need.x0 >= view.x0 && need.y0 >= view.y0 && need.x1 <= view.x1 && need.y1 <= view.y1
      if (covers && area(view!) <= area(need) * 3) return
      setView(
        clampBox({ x0: need.x0 - VIEW_PAD, y0: need.y0 - VIEW_PAD, x1: need.x1 + VIEW_PAD, y1: need.y1 + VIEW_PAD })
      )
    }

    const start = () => {
      if (!raf) {
        last = 0 // first frame after a restart uses a standard frame time
        raf = requestAnimationFrame(tick)
      }
    }

    /** Read the section's position, but never more than once per animation frame. */
    const refreshRect = () => {
      // frameNo only advances while the draw loop is running. If the loop is
      // idle, a cached rect would freeze at the last read — often the section's
      // off-screen position — and the hover would never start.
      if (raf && rectFrame === frameNo) return
      rectFrame = frameNo
      hostRect = host.getBoundingClientRect()
    }

    /** Is the pointer over the section right now? Re-checked on scroll too. */
    const updateHover = () => {
      if (!pointer) return (hovering = false)
      refreshRect()
      const rect = hostRect
      // Use the live box, not a cached intersection flag: the observer can lag
      // a scroll, and a stale "off screen" value would swallow the hover.
      inView = rect.bottom > 0 && rect.top < window.innerHeight && rect.right > 0 && rect.left < window.innerWidth
      hovering =
        inView &&
        pointer.x >= rect.left &&
        pointer.x <= rect.right &&
        pointer.y >= rect.top &&
        pointer.y <= rect.bottom
      return hovering
    }

    const onPointerMove = (e: PointerEvent) => {
      pointer = { x: e.clientX, y: e.clientY }
      const was = hovering
      updateHover()
      if (hovering || was) start()
    }

    const onPointerLeaveWindow = () => {
      pointer = null
      if (hovering) {
        hovering = false
        start()
      }
    }

    const onScroll = () => {
      if (!pointer) return
      const was = hovering
      updateHover()
      if (hovering || was) start()
    }

    const clampBox = (b: Box): Box => ({
      x0: Math.max(0, b.x0),
      y0: Math.max(0, b.y0),
      x1: Math.min(cols - 1, b.x1),
      y1: Math.min(rows - 1, b.y1),
    })
    const union = (a: Box | null, b: Box | null): Box | null => {
      if (!a) return b
      if (!b) return a
      return { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) }
    }

    function draw() {
      const c = ctx!
      const paint = active
      if (!paint || !fills.length) {
        if (view) setView(null)
        return
      }
      fitView(paint)
      c.setTransform(1, 0, 0, 1, 0, 0)
      c.clearRect(0, 0, canvas!.width, canvas!.height)
      // lines: section coordinates, shifted to the canvas's position
      c.setTransform(dpr, 0, 0, dpr, -viewX, -viewY)

      const look = dark ? LOOK.dark : LOOK.light

      // 1. thin accent lines between cells: each cell owns its top and left
      //    line, as strong as the more present of the two cells it splits
      c.fillStyle = glow
      const lx1 = Math.min(cols - 1, paint.x1 + 1)
      const ly1 = Math.min(rows - 1, paint.y1 + 1)
      for (let gy = paint.y0; gy <= ly1; gy++) {
        for (let gx = paint.x0; gx <= lx1; gx++) {
          const i = gy * cols + gx
          const p = presence[i]
          const top = Math.max(p, gy > 0 ? presence[i - cols] : 0)
          const left = Math.max(p, gx > 0 ? presence[i - 1] : 0)
          if (top <= 0.01 && left <= 0.01) continue
          const x = ox + gx * cell
          const y = oy + gy * cell
          if (top > 0.01) {
            c.globalAlpha = top * look.line
            c.fillRect(x, y, cell + 1, 1)
          }
          if (left > 0.01) {
            c.globalAlpha = left * look.line
            c.fillRect(x, y + 1, 1, cell - 1)
          }
        }
      }

      // 2. the boxes, from the pre-rendered tiles, copied 1:1 onto whole device
      //    pixels (no rescaling per box)
      c.setTransform(1, 0, 0, 1, 0, 0)
      for (let gy = paint.y0; gy <= paint.y1; gy++) {
        for (let gx = paint.x0; gx <= paint.x1; gx++) {
          const i = gy * cols + gx
          const v = level[i]
          if (v < 0.01) continue
          const x = Math.round((ox + gx * cell + 1) * dpr) - viewX
          const y = Math.round((oy + gy * cell + 1) * dpr) - viewY
          const a = v * strength
          const e = outer[i]
          if (e < 0.99) {
            c.globalAlpha = a * (1 - e)
            c.drawImage(fills[variant[i]], x, y)
          }
          if (e > 0.01) {
            const ang = Math.atan2(gy + 0.5 - center.y, gx + 0.5 - center.x)
            const d = ((Math.round((ang / (Math.PI * 2)) * EDGE_DIRECTIONS) % EDGE_DIRECTIONS) + EDGE_DIRECTIONS) % EDGE_DIRECTIONS
            c.globalAlpha = a * e
            c.drawImage(edges[d], x, y)
          }
        }
      }
      c.globalAlpha = 1
    }

    function tick(now: number) {
      raf = 0
      frameNo++
      // the section may have moved (scroll, content above changing height)
      if (pointer) updateHover()
      // rAF timestamps can be slightly behind performance.now(), so never let
      // the frame time go to zero or below
      const dt = last ? Math.min(64, Math.max(1, now - last)) : 16.67
      last = now
      const step = (rate: number) => 1 - Math.pow(1 - rate, dt / 16.67)
      // quick to light up; boxes near the pointer fade gently, boxes left behind
      // fade faster, so a fast sweep does not leave a long (costly) trail
      const rise = step(0.16)
      const fallNear = step(0.05)
      const fallFar = step(0.17)
      const fallLeave = step(0.08)

      // cells that can change this frame: around the pointer, plus anything
      // still lit or fading from earlier frames
      let region: Box | null = active
      if (hovering && pointer) {
        center = { x: (pointer.x - hostRect.left - ox) / cell, y: (pointer.y - hostRect.top - oy) / cell }
        const r = Math.ceil(radius) + 1
        region = union(region, {
          x0: Math.floor(center.x) - r,
          y0: Math.floor(center.y) - r,
          x1: Math.floor(center.x) + r,
          y1: Math.floor(center.y) + r,
        })
      }
      if (!region) {
        draw()
        return
      }
      region = clampBox(region)
      const { x0, y0, x1, y1 } = region
      const r2 = radius * radius

      // 1. which cells are lit, and their shade
      for (let gy = y0; gy <= y1; gy++) {
        for (let gx = x0; gx <= x1; gx++) {
          const i = gy * cols + gx
          goal[i] = 0
          ring[i] = 0
          if (!hovering) continue
          const dx = gx + 0.5 - center.x
          const dy = gy + 0.5 - center.y
          const d2 = dx * dx + dy * dy
          // uneven outline: each cell has its own fixed reach; inside is solid
          const reach = r2 * (0.72 + 0.28 * reachNoise[i])
          if (d2 < reach) {
            // mostly a fixed random mix of the four shades (so neighbours
            // contrast), leaning brighter towards the pointer
            const t = 0.4 * (1 - d2 / reach) + 0.6 * mix[i]
            goal[i] = SHADES[Math.min(3, Math.floor(t * 4))]
            ring[i] = 4
          }
        }
      }

      // 2. the three outer rings: a lit cell touching an unlit cell (any of its
      //    8 neighbours) is ring 1; one touching ring 1 is ring 2, and so on
      if (hovering) {
        for (let pass = 1; pass <= 3; pass++) {
          const want = pass - 1
          for (let gy = y0; gy <= y1; gy++) {
            for (let gx = x0; gx <= x1; gx++) {
              const i = gy * cols + gx
              if (ring[i] !== 4) continue
              let hit = false
              for (let yy = gy - 1; yy <= gy + 1 && !hit; yy++) {
                for (let xx = gx - 1; xx <= gx + 1; xx++) {
                  if (xx === gx && yy === gy) continue
                  const outside = xx < x0 || yy < y0 || xx > x1 || yy > y1
                  const v = outside ? 0 : ring[yy * cols + xx]
                  if (v === want) {
                    hit = true
                    break
                  }
                }
              }
              if (hit) ring[i] = pass
            }
          }
        }
      }

      // 3. ease every cell towards its goal, faded in the outer rings
      let changed = false
      let nx0 = Infinity
      let ny0 = Infinity
      let nx1 = -Infinity
      let ny1 = -Infinity
      for (let gy = y0; gy <= y1; gy++) {
        for (let gx = x0; gx <= x1; gx++) {
          const i = gy * cols + gx
          const r = ring[i]
          const fade = r === 0 ? 0 : r === 1 ? EDGE_INNER : r <= 3 ? EDGE_FADE[r - 2] : 1
          const l0 = level[i]
          const p0 = presence[i]
          const o0 = outer[i]
          let fall = fallLeave
          if (hovering) {
            const dx = gx + 0.5 - center.x
            const dy = gy + 0.5 - center.y
            // 0 at the patch edge, 1 from 4 boxes beyond it
            const beyond = Math.min(1, Math.max(0, (Math.sqrt(dx * dx + dy * dy) - radius) / 4))
            fall = fallNear + (fallFar - fallNear) * beyond
          }
          level[i] = ease(l0, goal[i] * fade, rise, fall)
          // the outermost ring draws no lines of its own
          presence[i] = ease(p0, r === 1 ? 0 : fade, rise, fall)
          outer[i] = ease(o0, r === 1 ? 1 : 0, rise, fall)
          if (level[i] !== l0 || presence[i] !== p0 || outer[i] !== o0) changed = true
          if (level[i] > 0 || presence[i] > 0) {
            if (gx < nx0) nx0 = gx
            if (gy < ny0) ny0 = gy
            if (gx > nx1) nx1 = gx
            if (gy > ny1) ny1 = gy
          }
        }
      }
      const prevActive = active
      active = nx0 === Infinity ? null : { x0: nx0, y0: ny0, x1: nx1, y1: ny1 }

      // redraw only if something actually changed
      if (changed || !prevActive !== !active) draw()

      // keep going while anything is still moving; stop once settled
      if (changed) raf = requestAnimationFrame(tick)
    }

    function ease(cur: number, target: number, rise: number, fall: number) {
      let next = cur + (target - cur) * (target > cur ? rise : fall)
      if (Math.abs(target - next) < 0.004) next = target // settle exactly: no creeping changes
      return next < 0.005 ? 0 : next
    }

    readTokens()
    resize()

    const ro = new ResizeObserver(() => {
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2)
      // Observing fires once up front, and subpixel noise can fire again.
      // Rebuilding the grid clears every lit cell, so skip no-op resizes.
      if (host.clientWidth === w && host.clientHeight === h && nextDpr === dpr && cols > 0) {
        rectFrame = -1
        return
      }
      rectFrame = -1
      resize()
      if (pointer) updateHover()
      start()
    })
    ro.observe(host)
    const mo = new MutationObserver(readTokens)
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-accent", "style"] })
    const io = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting
      if (!inView) {
        if (hovering) {
          hovering = false
          start()
        }
        return
      }
      // The section just came back on screen. If the pointer is already over
      // it, light the cells without waiting for another move.
      const was = hovering
      updateHover()
      if (hovering || was) start()
    })
    io.observe(host)
    window.addEventListener("pointermove", onPointerMove, { passive: true })
    window.addEventListener("scroll", onScroll, { passive: true })
    document.documentElement.addEventListener("pointerleave", onPointerLeaveWindow)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      mo.disconnect()
      io.disconnect()
      window.removeEventListener("pointermove", onPointerMove)
      window.removeEventListener("scroll", onScroll)
      document.documentElement.removeEventListener("pointerleave", onPointerLeaveWindow)
    }
  }, [cell, ox, oy, radius])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className={cn("pointer-events-none absolute top-0 left-0 hidden will-change-transform", className)}
    />
  )
}
