import defaultMdxComponents from 'fumadocs-ui/mdx';
import { Accordion, Accordions } from 'fumadocs-ui/components/accordion';
import { File, Files, Folder } from 'fumadocs-ui/components/files';
import { Step, Steps } from 'fumadocs-ui/components/steps';
import { Tab, Tabs } from 'fumadocs-ui/components/tabs';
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
} from 'lucide-react';
import type { MDXComponents } from 'mdx/types';

// Icons available inside MDX, e.g. <Card icon={<Rocket />} … />
const icons = { BookOpen, Code2, Package, PenTool, Rocket, Save, Server, Sparkles, Table2, Users, Wrench };

export function getMDXComponents(components?: MDXComponents) {
  return {
    ...defaultMdxComponents,
    ...icons,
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
    ...components,
  } satisfies MDXComponents;
}

export const useMDXComponents = getMDXComponents;

declare global {
  type MDXProvidedComponents = ReturnType<typeof getMDXComponents>;
}
