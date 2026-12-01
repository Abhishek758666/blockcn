/** Where the blockcn shadcn registry is deployed. */
export const REGISTRY_URL = "https://blockcn.dev/r";

/** The shadcn namespace users register in components.json. */
export const REGISTRY_NAMESPACE = "@blockcn";

/** The components.json entry that makes `@blockcn/<item>` resolve. */
export const REGISTRY_CONFIG = `"registries": {
  "${REGISTRY_NAMESPACE}": "${REGISTRY_URL}/{style}/{name}.json"
}`;

export function installCommand(item: string) {
  return `npx shadcn@latest add ${REGISTRY_NAMESPACE}/${item}`;
}
