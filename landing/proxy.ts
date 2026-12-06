import { postHogMiddleware, withPostHogProxy } from "@posthog/next";

export const proxy = withPostHogProxy(postHogMiddleware({ proxy: true }));

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
