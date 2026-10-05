Design and build interfaces in the Aceternity UI aesthetic — dark gradient canvases, spotlight and aurora light, glass surfaces, animated gradient borders, bento grids, scroll-driven reveals — using React, Tailwind CSS v4 and Motion. Use when the user asks for an Aceternity-style page, a modern animated landing page, hero section, SaaS marketing site, dark-mode product page, or names Aceternity UI, spotlight/aurora/lamp/meteors/bento/glowing-border effects.

326 lines · 20,217 characters
View source
Aceternity Design System
Aceternity UI is a copy-paste React component library (Tailwind CSS + Motion, shadcn-compatible) built for landing pages. This skill teaches its visual language so you can design anything in that style — not just reproduce its components.

The thesis
An Aceternity page is a dark room with a controlled light source. Nearly everything follows from that:

The canvas is near-black and mostly empty. It is not decorated; it is lit.
Light is soft, large, and low-opacity — a 560×1380px spotlight at 8% alpha, not a bright glow.
Surfaces are thin: a 1px hairline border at ~20% white, a dark fill, sometimes backdrop blur. No heavy shadows.
Motion is the product. Every element earns its place by responding to hover, pointer, or scroll.
Color is monochrome plus one accent hue family. The accent appears in light and in gradient text — rarely in fills.
If a design reads as "flat dark page with a colorful blob behind the headline," it has missed. The blob must be huge, dim, and off-center, and the surfaces on top of it must be almost transparent.

Setup (non-negotiable)

````bash

npm i motion clsx tailwind-merge
npx shadcn@latest add @aceternity/<component>   # e.g. @aceternity/aurora-background
```ts

// lib/utils.ts
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
export function cn(...inputs: ClassValue[]) { return twMerge(clsx(inputs)); }
Rules that break the build or the look if ignored:

Import from motion/react, not framer-motion. (Motion is the current package name.)
Any component with hooks, pointer handlers, or Motion needs "use client" at the top.
Declare custom animations CSS-first, in globals.css inside @theme inline — the animation name becomes the utility (--animate-aurora → animate-aurora). A JS config still works in v4 via @config, but don't reach for it. The inline keyword is load-bearing: without it the shorthand resolves nested vars at :root, and per-element overrides like --animation-duration silently stop working.
v4 renamed the gradient utilities. Use bg-linear-to-r, bg-conic-[from_70deg_at_center_top], bg-radial. bg-gradient-to-* still works as a legacy alias, but bg-gradient-conic and bg-gradient-radial do not exist in v4 — porting Aceternity's older v3 source (the Lamp especially) breaks silently on this.
Compose classes through cn() and always accept a className prop so callers can override.
Effects are pointer-events-none absolute inset-0 and content sits above them with an explicit z- value. Forgetting pointer-events-none is the single most common bug — it makes the whole hero unclickable.
```css

/* globals.css */
@import "tailwindcss";

@theme inline {
  --animate-aurora: aurora 60s linear infinite;
  --animate-meteor-effect: meteor 5s linear infinite;
  --animate-scroll: scroll var(--animation-duration, 40s) var(--animation-direction, forwards) linear infinite;

  @keyframes aurora {
    from { background-position: 50% 50%, 50% 50%; }
    to   { background-position: 350% 50%, 350% 50%; }
  }
  @keyframes meteor {
    0%   { transform: rotate(215deg) translateX(0); opacity: 1; }
    70%  { opacity: 1; }
    100% { transform: rotate(215deg) translateX(-500px); opacity: 0; }
  }
  @keyframes scroll {
    to { transform: translate(calc(-50% - 0.5rem)); }
  }
}
Color
Build every page from three layers of neutral plus one accent family.

| Role | Value | Notes | | --- | --- | --- | | Canvas | bg-black, bg-neutral-950, bg-zinc-900, bg-slate-950 | Pick one and keep it. Pure black reads sharper; neutral-950 is safer with photos. | | Surface | bg-neutral-900, bg-slate-900/[0.8], bg-[linear-gradient(180deg,#27272a,#18181b)] | The vertical two-stop gradient is the signature card fill. | | Hairline | border-white/[0.2], border-neutral-800, border-slate-800 | 1px, never more. Brighten to border-slate-700 / border-white/[0.3] on hover. | | Heading text | text-white, text-neutral-100, text-zinc-100 | | | Body text | text-neutral-300, text-zinc-400, text-neutral-500 | Three steps of dimming = three levels of hierarchy. Don't use size alone. | | Accent | one family only | Blue/indigo (#3b82f6 #60a5fa #6366f1 #a5b4fc), cyan (cyan-400/500), violet (#8b5cf6 #ddd6fe), or emerald. |

Light-mode parity is expected: mirror every dark token (bg-white / border-neutral-200 / text-neutral-600 / bg-neutral-100) and let dark: carry the dark values. Aceternity components ship both.

Accent discipline. The accent belongs in: ambient light, gradient text, the beam of a scroll indicator, one primary button. It does not belong in card fills, borders on every element, or three different hues at once. The multi-hue conic pointer glow (#dd7bbb #d79f1e #5a922c #4c7894) is a deliberate exception — one component per page, max.

Depth: the four-layer stack
Every Aceternity section is composed of the same four layers, back to front. Skipping the ambient layer is what makes a dark page look cheap.

Canvas — solid near-black.
Ambient light — one large, blurred, low-alpha gradient. Absolutely positioned, pointer-events-none, usually masked so it fades before the section edge.
Texture (optional) — dot or grid pattern, or noise at opacity-10, masked radially so it dissolves at the edges: [mask-image:radial-gradient(#fff,transparent_75%)]. (Note the underscore — Aceternity's own source writes transparent,75%, which is invalid CSS: a bare percentage can't end a color-stop list, so the browser drops the declaration and the texture stays hard-edged.)
Surfaces & content — thin-bordered cards and text on z-20+.
Ambient light recipes
Spotlight — the default hero light. Two mirrored, rotated, blurred radial gradients drifting sideways.

```tsx

"use client";
import { motion } from "motion/react";

export const Spotlight = ({
  gradientFirst = "radial-gradient(68.54% 68.72% at 55.02% 31.46%, hsla(210, 100%, 85%, .08) 0, hsla(210, 100%, 55%, .02) 50%, hsla(210, 100%, 45%, 0) 80%)",
  translateY = -350, width = 560, height = 1380, smallWidth = 240,
  duration = 7, xOffset = 100,
}) => (
  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.5 }}
    className="pointer-events-none absolute inset-0 h-full w-full">
    <motion.div
      animate={{ x: [0, xOffset, 0] }}
      transition={{ duration, repeat: Infinity, repeatType: "reverse", ease: "easeInOut" }}
      className="absolute top-0 left-0 z-40 h-screen w-screen pointer-events-none">
      <div style={{ transform: `translateY(${translateY}px) rotate(-45deg)`, background: gradientFirst, width: `${width}px`, height: `${height}px` }}
        className="absolute top-0 left-0" />
      {/* mirror with rotate(45deg), translate(-5%, -50%) and smallWidth for the right side */}
    </motion.div>
  </motion.div>
);
The numbers matter: alpha .08 / .06 / .04, hue 210, translateY(-350px), ±45° rotation, a 7s repeatType: "reverse" drift. Raising the alpha past ~0.12 is the fastest way to ruin it.

Aurora — two stacked repeating linear gradients at 100°, blurred, scrolled for 60s, masked to one corner.

```tsx

<div className="absolute inset-0 overflow-hidden">
  <div className={cn(
    "after:animate-aurora pointer-events-none absolute -inset-[10px] opacity-50 blur-[10px] invert will-change-transform",
    "[--aurora:repeating-linear-gradient(100deg,#3b82f6_10%,#a5b4fc_15%,#93c5fd_20%,#ddd6fe_25%,#60a5fa_30%)]",
    "[--dark-gradient:repeating-linear-gradient(100deg,#000_0%,#000_7%,transparent_10%,transparent_12%,#000_16%)]",
    "[--white-gradient:repeating-linear-gradient(100deg,#fff_0%,#fff_7%,transparent_10%,transparent_12%,#fff_16%)]",
    "[background-image:var(--white-gradient),var(--aurora)] [background-size:300%,_200%] [background-position:50%_50%,50%_50%]",
    'after:absolute after:inset-0 after:[background-image:var(--white-gradient),var(--aurora)] after:[background-size:200%,_100%] after:[background-attachment:fixed] after:mix-blend-difference after:content-[""]',
    "dark:[background-image:var(--dark-gradient),var(--aurora)] dark:invert-0",
    "[mask-image:radial-gradient(ellipse_at_100%_0%,black_10%,transparent_70%)]",
  )} />
</div>
The stripe gradient + mix-blend-difference is what produces the ribboned aurora instead of a smear.

Lamp — a light bar above the fold. Two mirrored conic gradients (bg-conic-[from_70deg_at_center_top] and bg-conic-[from_290deg_at_center_top], cyan-500 → transparent), plus a blur-3xl cyan-500 disc and a blur-2xl cyan-400 core, over bg-slate-950. Animate widths 15rem → 30rem and 8rem → 16rem with duration: 0.8, delay: 0.3, ease: "easeInOut" on whileInView.

Meteors — sparse diagonal streaks for empty corners. A h-0.5 w-0.5 rotate-[45deg] rounded-full bg-slate-500 shadow-[0_0_0_1px_#ffffff10] dot with a before: tail (1px × 50px, bg-linear-to-r from-[#64748b] to-transparent), animated by animate-meteor-effect with per-element animationDelay: Math.random() * 5 + "s" and animationDuration: 5–10s. Randomized timing is essential — synchronized meteors look like a screensaver.

Grid / dot texture — bg-[radial-gradient(#404040_1px,transparent_1px)] [background-size:16px_16px], always masked. For an interactive version, drive the mask from the pointer: radial-gradient(200px circle at ${x}px ${y}px, black 0%, transparent 100%) via useMotionValue + useMotionTemplate, with a brighter dot color underneath (#404040 → #8183f4) revealed on group-hover.

Surfaces
The Aceternity card is deliberately unremarkable so the effects can carry the page.

```tsx

<div className="group/card relative rounded-xl border border-white/[0.2] bg-black p-4
                transition duration-200 hover:shadow-xl hover:border-slate-700">
Radii: rounded-xl (12px) for grid cards, rounded-2xl (16px) for feature and testimonial cards, rounded-3xl (24px) for hover backdrops, rounded-full for pills and buttons. Nested elements step down one.
Fills: solid bg-black, or the linear-gradient(180deg,#27272a,#18181b) two-stop, or translucent bg-slate-900/[0.8] with backdrop-blur-xl when it sits over ambient light.
Shadows: dark mode uses dark:shadow-none and lets the border do the work. Light mode uses a layered ambient stack, not one blurry drop: 0 10px 32px rgba(34,42,53,0.12), 0 1px 1px rgba(0,0,0,0.05), 0 0 0 1px rgba(34,42,53,0.05), 0 4px 6px rgba(34,42,53,0.08), 0 24px 108px rgba(47,48,55,0.10).
Inner highlight for a lit-from-above feel: [background-image:radial-gradient(88%_100%_at_top,rgba(255,255,255,0.5),rgba(255,255,255,0))].
Animated borders
Three canonical techniques — pick one per page.

| Technique | How | Values | | --- | --- | --- | | Moving border | p-[1px] wrapper; an SVG <rect>'s getTotalLength() / getPointAtLength() drives a translateX/Y on a glowing dot | bg-[radial-gradient(#0ea5e9_40%,transparent_60%)] opacity-[0.8], duration: 3000, radius 1.75rem, inner radius 96% | | Hover border gradient | p-px rounded-full wrapper cycling a directional radial gradient TOP→LEFT→BOTTOM→RIGHT on an interval; inner surface at inset-[2px] | radial-gradient(20.7% 50% at 50% 0%, hsl(0,0%,100%) 0%, rgba(255,255,255,0) 100%), 1s per step, hover highlight #3275F8 | | Pointer conic glow | after: pseudo-element with a conic gradient whose --start angle tracks the pointer, masked so only the border shows | --spread: 20, --blur: 0, borderWidth: 1, inactiveZone: 0.7, movementDuration: 2 |

The ring geometry, not mask-composite alone, is what makes the glow a border: the pseudo-element sits at after:inset-[calc(-1*var(--border-width))] with border: <w> solid transparent, and the two mask layers must line up in order with mask-clip — transparent linear-gradient(#0000,#0000) ↔ padding-box, the conic ↔ border-box — composited with after:[mask-composite:intersect]. Unprefixed mask-composite / mask-clip are fine in every current browser (Safari 15.4+); if you must support older Safari, the portable idiom is two opaque layers with mask-composite: exclude.

Pointer angle math for the conic glow:

```ts

// +90 puts 0° at 12 o'clock, matching conic-gradient's frame
const target = (180 * Math.atan2(mouseY - cy, mouseX - cx)) / Math.PI + 90;
const diff = ((((target - current) % 360) + 540) % 360) - 180;  // shortest rotation
const next = current + diff;
Aceternity ships ((target - current + 180) % 360) - 180 here, which is subtly wrong: JS % keeps the dividend's sign, so once the accumulated angle drifts past target + 180 the glow spins the long way round. Use the double-modulo form above.

Motion
Timings are grounded in the real library — reuse them rather than inventing.

| Interaction | Duration | Easing / shape | | --- | --- | --- | | Hover state, border, opacity | 150–200ms | transition duration-200 | | Card transform on pointer move | 100ms | transform 0.1s ease-out | | Layout crossfade (layoutId) | 150ms in, 150ms out + 200ms delay | Set explicitly — Motion's own layout default is 450ms, too slow here | | Entrance (fade/rise) | 500–800ms | easeInOut, delay: 0.3 | | Section reveal | 800ms | whileInView, viewport={{ once: true }} | | Ambient drift | 7s | repeat: Infinity, repeatType: "reverse", ease: "easeInOut" | | Marquee / aurora | 20s / 40s / 80s / 60s | linear infinite |

Doctrine:

Pointer-tracked, not click-triggered. The characteristic Aceternity feel is useMotionValue + useMotionTemplate reacting continuously to onMouseMove. Compute mouse position relative to the element's center and divide it down: x = (clientX - (rect.left + rect.width / 2)) / 20. Reset to 0 on mouse leave.
Ambient motion is slow and never resolves. Anything under ~4s reads as a loading spinner.
Stagger text, don't fade blocks. Word-by-word reveal: animate opacity: 0 → 1 and filter: blur(10px) → blur(0px) with delay: stagger(0.2) and duration: 0.5–1 via useAnimate.
Scroll-drive long sections. useScroll({ target: ref, offset: ["start 10%", "end 50%"] }) → useTransform(scrollYProgress, [0, 1], [0, height]) for a growing beam (w-[2px] bg-linear-to-t from-purple-500 via-blue-500 to-transparent from-[0%] via-[10%]), and [0, 0.1] → [0, 1] for its opacity.
Use layoutId for shared-element transitions instead of hand-animating position.
Respect prefers-reduced-motion. Gate ambient loops and stagger behind useReducedMotion(); keep static gradients and instant states.
Never animate width/height/top/left on scroll or hover. Animate transform, opacity, filter, background-position, background-size. Add will-change-transform to elements in a permanent loop.
Typography
One geometric sans throughout (Inter, Geist, or font-sans). No serif pairing, no third face.
Hero: text-4xl md:text-7xl font-bold tracking-tight leading-tight, max 6–8 words, often broken across two lines.
Section heading: text-lg md:text-4xl font-bold. Body: text-sm md:text-base leading-relaxed. Card title: text-base font-bold. Card body: text-xs–text-sm.
Constrain measure hard: max-w-4xl for headings, max-w-sm/max-w-lg for body.
Gradient text for the one phrase that matters: bg-linear-to-br from-slate-300 to-slate-500 bg-clip-text text-transparent, or accent-tinted from-indigo-500 to-purple-500. One per section.
Highlight sweep instead of a static marker — animate backgroundSize: "0% 100%" → "100% 100%" with duration: 2, ease: "linear", delay: 0.5 over bg-linear-to-r from-indigo-500 to-purple-500 and bg-no-repeat [background-position:0_100%] [background-size:0%_100%].
tracking-wide on small caps-ish labels, tracking-tight on large display text. antialiased on button text.
Layout & composition
Page width max-w-7xl mx-auto, gutters px-4 md:px-8 lg:px-10.
Vertical rhythm: py-20 standard, py-40 for the hero, gap-4 inside grids.
Bento grid is the default feature layout: grid grid-cols-1 gap-4 md:auto-rows-[18rem] md:grid-cols-3, with a few items taking md:col-span-2. Each item is flex flex-col justify-between space-y-4 — visual header on top, icon → title → description at the bottom, sliding group-hover/bento:translate-x-2.
Section order for a landing page: hero (with ambient light) → logo strip → bento features → scroll-driven showcase → testimonial marquee → pricing → FAQ → CTA with a second, dimmer light.
One hero effect per page, one signature effect per section. Spotlight and aurora and meteors and a moving border in the same viewport is the failure mode this system is most prone to.
Marquees for social proof: duplicate the children with cloneNode(true), animate the track linearly, set --animation-duration (20s fast / 40s normal / 80s slow), fade both edges with [mask-image:linear-gradient(to_right,transparent,white_20%,white_80%,transparent)], and pause on hover with hover:[animation-play-state:paused].
Mobile: disable pointer-tracked 3D and heavy canvas effects below md, keep the ambient gradient (cheap), collapse bento to one column, and drop hero type to text-4xl.
Choosing an effect
| Job | Reach for | | --- | --- | | Hero backdrop | Spotlight, Aurora, Lamp, Background Beams, Vortex, Wavy Background | | Headline emphasis | Text Generate, Typewriter, Flip Words, Hero Highlight, Colourful Text | | Feature overview | Bento Grid, Feature Sections, Card Hover Effect, Focus Cards, Wobble Card | | Product showcase | Container Scroll, Macbook Scroll, Hero Parallax, Compare, Lens, Apple Cards Carousel | | Social proof | Infinite Moving Cards, Animated Testimonials, Animated Tooltip avatars | | Narrative / long scroll | Timeline, Tracing Beam, Sticky Scroll Reveal, Google Gemini Effect | | Buttons & CTAs | Moving Border, Hover Border Gradient, Stateful Button, Magnetic Button | | Card decoration | Glowing Effect, Card Spotlight, Meteors, Evervault Card, Glare Card, 3D Card Effect | | Navigation | Resizable Navbar, Floating Navbar, Floating Dock, Navbar Menu, Sidebar | | Empty-space filler | Grid & Dot Backgrounds, Background Boxes, Shooting Stars, Sparkles (@tsparticles, density 120, size 1–3, #ffffff) |

Install with npx shadcn@latest add @aceternity/<name> rather than retyping from memory when the exact component exists; hand-build only when the design needs something the library doesn't have.

Anti-patterns
Bright, small, saturated glows. Real ones are huge and under 10% alpha.
More than one accent hue, or accent used as a card fill.
Borders thicker than 1px, or border-white/50+ hairlines.
Every card animated. Stillness is what makes one animated element read as intentional.
Ambient loops under 4s, or entrance animations over 1s.
pointer-events left enabled on effect layers; content without an explicit z-index.
Pure #000 text on pure #fff in light mode — use neutral-950 / neutral-50 families.
Skipping light mode, or hardcoding dark values instead of dark: variants.
Effects that ignore prefers-reduced-motion.
Before you finish
Layers — canvas, one ambient light, optional masked texture, surfaces on z-20+.
Interactivity — click every link and button; no effect layer is swallowing pointer events.
Both themes — toggle dark on <html>; check border, text, and gradient legibility in each.
Reduced motion — enable the OS setting; the page must still be usable and not jarring.
Restraint check — count the animated elements in the first viewport. More than two signature effects means cut one.
Responsive — 375px, 768px, 1440px. Hero type scales, bento collapses, no horizontal scroll.
Performance — only transform/opacity/filter in loops; will-change-transform on perpetual animations; canvas/particle effects lazy or md:-gated.
````
