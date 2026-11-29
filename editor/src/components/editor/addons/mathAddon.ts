import type { ReactNode } from "react";
import { defineAddon, type BlockcnAddon } from "../../../editor-core/addon";
import { createMathExtensions, MATH_SLASH_CATEGORY, type MathOptions } from "./math";
import { mathSerializers } from "./mathSerialize";

export type { MathOptions };

/** KaTeX block and inline math. */
export function math(options?: MathOptions): BlockcnAddon<ReactNode> {
  return defineAddon<ReactNode>({
    id: "math",
    extensions: createMathExtensions(options),
    slash: MATH_SLASH_CATEGORY,
    serializers: mathSerializers,
  });
}
