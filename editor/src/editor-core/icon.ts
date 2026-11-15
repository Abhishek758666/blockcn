/**
 * A core icon id (`"heading1"`), or a component the React menus render.
 * The core stores ids so it does not import a component library.
 */
export type BlockIcon = string | ((props: { className?: string }) => unknown);
