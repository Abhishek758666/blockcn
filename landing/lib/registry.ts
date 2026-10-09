/** Where the blockcn shadcn registry is deployed. */
export const REGISTRY_URL = "https://blockycn.vercel.app/r";

export function installCommand(item: string) {
  return `npx shadcn@latest add ${REGISTRY_URL}/${item}.json`;
}
