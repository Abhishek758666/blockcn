import { siteUrl, docsRoute } from '@/lib/shared';
import { EditorInstaller, Preview } from './editor-installer';
import { registryUrl } from '../../scripts/registry-host.mjs';
import defaultMdxComponents from 'fumadocs-ui/mdx';
import { Accordion, Accordions as BaseAccordions } from 'fumadocs-ui/components/accordion';
import { Callout as BaseCallout } from 'fumadocs-ui/components/callout';
import { File, Files, Folder } from 'fumadocs-ui/components/files';
import { Step, Steps } from 'fumadocs-ui/components/steps';
import { Tab, Tabs as BaseTabs } from 'fumadocs-ui/components/tabs';
import { TypeTable } from 'fumadocs-ui/components/type-table';
import {
  BookOpen,
  Code2,
  Package,
  PenTool,
  Rocket,
  Save,
  Server,
  Sparkles,
  Table2,
  Users,
  Wrench,
} from "../../editor/src/components/editor/icons";
import type { ComponentProps } from 'react';
import type { MDXComponents } from 'mdx/types';
import { cn } from '@/lib/cn';
import { RegistryConfig } from '@/components/registry-config';

// Icons available inside MDX, e.g. <Card icon={<Rocket />} … />
const icons = { BookOpen, Code2, Package, PenTool, Rocket, Save, Server, Sparkles, Table2, Users, Wrench };

// Panels share the `bc-surface` inset defined in app/global.css.
function Callout({ className, ...props }: ComponentProps<typeof BaseCallout>) {
  return <BaseCallout className={cn('bc-surface', className)} {...props} />;
}

function Tabs({ className, ...props }: ComponentProps<typeof BaseTabs>) {
  return <BaseTabs className={cn('bc-surface', className as string)} {...props} />;
}

function Accordions({ className, ...props }: ComponentProps<typeof BaseAccordions>) {
  return <BaseAccordions className={cn('bc-surface', className as string)} {...props} />;
}

export function getMDXComponents(components?: MDXComponents) {
  return {
    ...defaultMdxComponents,
    ...icons,
    Callout,
    Accordion,
    Accordions,
    File,
    Files,
    Folder,
    Step,
    Steps,
    Tab,
    Tabs,
    TypeTable,
    RegistryConfig,
    Preview,
    Installer: () => <EditorInstaller registry={registryUrl()} docs={siteUrl + docsRoute} />,
    ...components,
  } satisfies MDXComponents;
}

export const useMDXComponents = getMDXComponents;

declare global {
  type MDXProvidedComponents = ReturnType<typeof getMDXComponents>;
}
