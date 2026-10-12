"use client"

import React, { useEffect, useRef } from "react"

import { cn } from "@/lib/utils"

interface FlickeringGridProps extends React.HTMLAttributes<HTMLDivElement> {
  squareSize?: number
  gridGap?: number
  flickerChance?: number
  color?: string
  darkColor?: string
  width?: number
  height?: number
  className?: string
  maxOpacity?: number
}

function colorPrefix(color: string) {
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = 1
  const ctx = canvas.getContext("2d", { willReadFrequently: true })
  if (!ctx) return "rgba(0, 0, 0,"
  ctx.fillStyle = color
  ctx.fillRect(0, 0, 1, 1)
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
  return `rgba(${r}, ${g}, ${b},`
}

export const FlickeringGrid: React.FC<FlickeringGridProps> = ({
  squareSize = 4,
  gridGap = 6,
  flickerChance = 0.3,
  color = "rgb(0, 0, 0)",
  darkColor,
  width,
  height,
  className,
  maxOpacity = 0.3,
  ...props
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const container = containerRef.current
    if (!canvas || !container) return

    const ctx = canvas.getContext("2d")
    if (!ctx) return

    const lightPrefix = colorPrefix(color)
    const darkPrefix = darkColor ? colorPrefix(darkColor) : lightPrefix
    const colorRef = { current: lightPrefix }

    let animationFrameId: number | null = null
    let lastTime = 0
    let running = true
    let grid: {
      cols: number
      rows: number
      squares: Float32Array
      dpr: number
    } | null = null

    const applyTheme = () => {
      const isDark = document.documentElement.classList.contains("dark")
      colorRef.current = isDark ? darkPrefix : lightPrefix
    }

    const drawAll = () => {
      if (!grid) return
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const { cols, rows, squares, dpr } = grid
      const step = squareSize + gridGap
      for (let i = 0; i < cols; i++) {
        for (let j = 0; j < rows; j++) {
          const opacity = squares[i * rows + j]
          if (opacity <= 0) continue
          ctx.fillStyle = `${colorRef.current}${opacity})`
          ctx.fillRect(i * step * dpr, j * step * dpr, squareSize * dpr, squareSize * dpr)
        }
      }
    }

    const drawCell = (index: number, opacity: number) => {
      if (!grid) return
      const { rows, dpr } = grid
      const col = Math.floor(index / rows)
      const row = index % rows
      const step = (squareSize + gridGap) * dpr
      const size = squareSize * dpr
      const x = col * step
      const y = row * step
      ctx.clearRect(x, y, size, size)
      if (opacity <= 0) return
      ctx.fillStyle = `${colorRef.current}${opacity})`
      ctx.fillRect(x, y, size, size)
    }

    const setupCanvas = (cssWidth: number, cssHeight: number) => {
      const dpr = window.devicePixelRatio || 1
      canvas.width = Math.max(1, Math.floor(cssWidth * dpr))
      canvas.height = Math.max(1, Math.floor(cssHeight * dpr))
      canvas.style.width = `${cssWidth}px`
      canvas.style.height = `${cssHeight}px`
      const cols = Math.ceil(cssWidth / (squareSize + gridGap))
      const rows = Math.ceil(cssHeight / (squareSize + gridGap))
      const squares = new Float32Array(cols * rows)
      for (let i = 0; i < squares.length; i++) {
        squares[i] = Math.random() * maxOpacity
      }
      grid = { cols, rows, squares, dpr }
      applyTheme()
      drawAll()
    }

    const updateCanvasSize = () => {
      const nextWidth = width || container.clientWidth
      const nextHeight = height || container.clientHeight
      if (nextWidth <= 0 || nextHeight <= 0) return
      setupCanvas(nextWidth, nextHeight)
    }

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)")

    const loop = (time: number) => {
      animationFrameId = null
      if (!running || !grid || reducedMotion.matches) return

      if (lastTime === 0) {
        lastTime = time
        animationFrameId = requestAnimationFrame(loop)
        return
      }

      const deltaTime = Math.min((time - lastTime) / 1000, 0.05)
      lastTime = time
      const chance = flickerChance * deltaTime
      const squares = grid.squares
      for (let i = 0; i < squares.length; i++) {
        if (Math.random() < chance) {
          const next = Math.random() * maxOpacity
          squares[i] = next
          drawCell(i, next)
        }
      }
      animationFrameId = requestAnimationFrame(loop)
    }

    const start = () => {
      if (!running || animationFrameId !== null || reducedMotion.matches) return
      lastTime = 0
      animationFrameId = requestAnimationFrame(loop)
    }

    const stop = () => {
      if (animationFrameId !== null) {
        cancelAnimationFrame(animationFrameId)
        animationFrameId = null
      }
    }

    updateCanvasSize()

    const resizeObserver = new ResizeObserver(() => {
      updateCanvasSize()
    })
    resizeObserver.observe(container)

    const intersectionObserver = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) start()
        else stop()
      },
      { threshold: 0 },
    )
    intersectionObserver.observe(container)

    const onMotionChange = () => {
      if (reducedMotion.matches) stop()
      else start()
    }
    reducedMotion.addEventListener("change", onMotionChange)

    const themeObserver = new MutationObserver(() => {
      applyTheme()
      drawAll()
    })
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    })

    return () => {
      running = false
      stop()
      resizeObserver.disconnect()
      intersectionObserver.disconnect()
      themeObserver.disconnect()
      reducedMotion.removeEventListener("change", onMotionChange)
    }
  }, [squareSize, gridGap, flickerChance, color, darkColor, width, height, maxOpacity])

  return (
    <div
      ref={containerRef}
      aria-hidden
      className={cn("pointer-events-none h-full w-full", className)}
      {...props}
    >
      <canvas ref={canvasRef} className="block" />
    </div>
  )
}
