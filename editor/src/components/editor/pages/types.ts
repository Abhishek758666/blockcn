export interface PageItem {
  id: string;
  title: string;
  /** A short label, usually an emoji. An http(s) URL is shown as an image. */
  icon?: string;
}

export type FetchPages = (query: string) => PageItem[] | Promise<PageItem[]>;

export type CreatePage = (title: string) => PageItem | Promise<PageItem>;

export interface PagesOptions {
  /** The app's page search. The editor does not own the page tree. */
  fetchPages: FetchPages;
  /** When set, a query with no exact title offers to create a page. */
  createPage?: CreatePage;
  /** The app routes. The editor only reports which page was opened. */
  onNavigate?: (pageId: string) => void;
}

export interface PageChoice extends PageItem {
  /** The "create this title" row, not a page that already exists. */
  create?: boolean;
}

export interface PagesStorage {
  fetchPages: FetchPages;
  createPage?: CreatePage;
  onNavigate?: (pageId: string) => void;
  /** The next `[[` choice inserts a block instead of an inline mention. */
  asBlock: boolean;
}

declare module "@tiptap/core" {
  interface Storage {
    pages: PagesStorage;
  }
}
