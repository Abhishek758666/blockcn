import { providers, providerRegistry, type Provider } from "@/lib/editor-setup";
import { PRODUCTION_REGISTRY_URL, registryUrl } from "../../scripts/registry-host.mjs";

/** The components.json entry for `@blockcn`. Staging deploys show that site's registry. */
export function RegistryConfig() {
  const registry = registryUrl();
  const registries: Record<string, string> = { "@blockcn": registry + "/{style}/{name}.json" };
  for (const provider of Object.keys(providers) as Provider[]) {
    const { namespace, url } = providerRegistry(registry, provider);
    registries[namespace] = url;
  }
  const code = JSON.stringify({ registries }, null, 2);

  return (
    <figure className="not-prose my-4">
      <p className="mb-2 text-sm">Use @blockcn for automatic style selection or keep the alias for your UI provider.</p>
      <figcaption className="mb-2 font-mono text-xs text-fd-muted-foreground">components.json</figcaption>
      <pre className="overflow-x-auto rounded-lg border border-fd-border bg-fd-secondary p-4 text-sm">
        <code>{code}</code>
      </pre>
      {registry === PRODUCTION_REGISTRY_URL ? null : (
        <p className="mt-2 text-sm text-fd-muted-foreground">
          This staging site installs from the URL above. Production uses{" "}
          <code>https://blockcn.dev/r/{"{style}"}/{"{name}"}.json</code>.
        </p>
      )}
    </figure>
  );
}
