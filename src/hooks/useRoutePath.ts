"use client";

import { usePathname } from "next/navigation";

/**
 * `usePathname()` with the home page always reported as "/".
 *
 * When Vercel regenerates the prerendered home page (it has `revalidate`), the server render sees
 * "/index" while the browser sees "/". Comparing against "/" directly then renders different trees
 * on each side, and React throws the server HTML away and redraws the page.
 */
export default function useRoutePath(): string | null {
  const pathname = usePathname();
  return pathname === "/index" ? "/" : pathname;
}
