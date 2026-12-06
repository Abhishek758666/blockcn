import { createElement, type ComponentType, type ReactNode } from "react";

let registered: ComponentType<{ embedded?: boolean }> | null = null;

/** The sidebar reads this so comments does not import the suggestions UI. */
export function registerSuggestionCards(component: ComponentType<{ embedded?: boolean }>) {
  registered = component;
}

/** The registered card list, or null when the add-on is absent. `embedded` hides the heading, for the comments sidebar tab. */
export function suggestionCards(props?: { embedded?: boolean }): ReactNode {
  return registered ? createElement(registered, props) : null;
}
