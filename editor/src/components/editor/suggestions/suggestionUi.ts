import { createElement, type ComponentType, type ReactNode } from "react";

let registered: ComponentType | null = null;

/** The sidebar reads this so comments does not import the suggestions UI. */
export function registerSuggestionCards(component: ComponentType) {
  registered = component;
}

/** The registered card list, or null when the add-on is absent. */
export function suggestionCards(): ReactNode {
  return registered ? createElement(registered) : null;
}
