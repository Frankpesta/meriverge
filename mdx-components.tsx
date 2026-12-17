import type { ComponentType } from "react";

type MDXComponents = Record<string, ComponentType<Record<string, unknown>>>;

// Required by @next/mdx (App Router). Legal documents are styled by the .mv-legal class (globals.css).
export function useMDXComponents(components: MDXComponents): MDXComponents {
  return { ...components };
}
