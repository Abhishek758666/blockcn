import { REGISTRY_URL } from "@/lib/registry";
import Link from "next/link";
import { Logo } from "./logo";
import { DOCS_URL, GITHUB_URL } from "@/lib/site";

const linkClass =
  "text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors";

const sections = [
  { href: "/#features", label: "Features" },
  { href: "/#addons", label: "Add-ons" },
  { href: "/#faq", label: "FAQ" },
  { href: "/sponsor", label: "Sponsor" },
];

/** Outside this app: plain links, so the browser loads them. */
const resources = [
  { href: DOCS_URL, label: "Docs" },
  { href: GITHUB_URL, label: "GitHub" },
  { href: `${GITHUB_URL}/blob/main/CHANGELOG.md`, label: "Changelog" },
];

const registryItems = [
  { item: "registry", label: "Registry index" },
  { item: "editor-shell", label: "Editor" },
  { item: "table-toolbar", label: "Tables" },
  { item: "ai-menu", label: "Ask AI" },
  { item: "collaboration", label: "Collaboration" },
];

export const Footer = () => {
  return (
    <footer className="relative border-x w-full">
        <div className="grid grid-cols-1 md:grid-cols-5 p-6 gap-8">
          <div className="col-span-1 md:col-span-2">
            <div className="mb-4 flex items-center gap-2">
                <Logo />
              <h3 className="text-xl font-bold text-gray-900 dark:text-white">
                blockcn
              </h3>
            </div>
            <p className="max-w-sm text-sm text-gray-600 dark:text-gray-400">
              A Notion-style block editor for shadcn/ui — installed into your
              repo, not your node_modules.
            </p>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">
              Product
            </h4>
            <ul className="space-y-2">
              {sections.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className={linkClass}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">
              Resources
            </h4>
            <ul className="space-y-2">
              {resources.map((link) => (
                <li key={link.label}>
                  <a href={link.href} className={linkClass}>
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">
              Registry
            </h4>
            <ul className="space-y-2">
              {registryItems.map(({ item, label }) => (
                <li key={item}>
                  <a
                    href={`${REGISTRY_URL}/${item}.json`}
                    target="_blank"
                    rel="noreferrer"
                    className={linkClass}
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-gray-200 dark:border-gray-800">
          <p className="text-sm text-gray-600 dark:text-gray-400 text-center">
            © {new Date().getFullYear()} blockcn. Built with Tiptap and
            shadcn/ui.
          </p>
        </div>
    </footer>
  );
};
