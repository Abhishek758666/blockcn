/** Star count for the navbar. Cached for an hour; null if GitHub is unreachable. */
export async function getGithubStars(): Promise<number | null> {
  try {
    const res = await fetch("https://api.github.com/repos/Abhishek758666/blockcn", {
      headers: { Accept: "application/vnd.github+json" },
      next: { revalidate: 3600 },
    })
    if (!res.ok) return null
    const data = (await res.json()) as { stargazers_count?: unknown }
    return typeof data.stargazers_count === "number" ? data.stargazers_count : null
  } catch {
    return null
  }
}

export function formatStars(count: number) {
  if (count < 1000) return String(count)
  if (count < 10_000) return `${(count / 1000).toFixed(1).replace(/\.0$/, "")}k`
  return `${Math.round(count / 1000)}k`
}
