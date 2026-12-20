import { registryUrl } from "../../scripts/registry-host.mjs";

/**
 * Where the blockcn shadcn registry is deployed.
 * Pass the public env vars in here so Next can inline them for client components.
 * Production is https://blockcn.dev/r. A staging deploy sets NEXT_PUBLIC_REGISTRY_URL,
 * or NEXT_PUBLIC_SITE_URL to that site, and these commands install from staging.
 */
export const REGISTRY_URL = registryUrl({
  NEXT_PUBLIC_REGISTRY_URL: process.env.NEXT_PUBLIC_REGISTRY_URL,
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
});

/** The shadcn namespace users register in components.json. */
export const REGISTRY_NAMESPACE = "@blockcn";

/** The components.json entry that makes `@blockcn/<item>` resolve. */
export const REGISTRY_CONFIG = `"registries": {
  "${REGISTRY_NAMESPACE}": "${REGISTRY_URL}/{style}/{name}.json"
}`;

export function installCommand(item: string) {
  return `npx shadcn@latest add ${REGISTRY_NAMESPACE}/${item}`;
}
