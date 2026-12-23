import { people, type PersonKey } from "@/lib/content"
import { cn } from "@/lib/utils"

/** Round initials avatar for the in-product mockups. */
export function Face({
  who,
  size = 40,
  className,
  ring,
}: {
  who: PersonKey
  size?: number
  className?: string
  ring?: string
}) {
  const p = people[who]
  return (
    <span
      className={cn("relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full text-white", ring, className)}
      style={{ width: size, height: size, background: p.color, fontSize: Math.max(9, size * 0.34) }}
      aria-hidden
    >
      {p.initials}
    </span>
  )
}

export function FaceStack({
  who,
  size = 32,
  ringClass = "ring-2 ring-panel",
  overlap = 10,
}: {
  who: PersonKey[]
  size?: number
  ringClass?: string
  overlap?: number
}) {
  return (
    <span className="flex items-center">
      {who.map((k, i) => (
        <span key={k} className="relative flex" style={{ marginLeft: i === 0 ? 0 : -overlap, zIndex: i + 1 }}>
          <Face who={k} size={size} ring={ringClass} />
        </span>
      ))}
    </span>
  )
}
