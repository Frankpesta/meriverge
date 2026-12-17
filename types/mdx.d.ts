// Minimal MDX module typing (avoids adding @types/mdx). Legal documents export a default component.
declare module "*.mdx" {
  import type { ComponentType } from "react";
  const MDXContent: ComponentType<{ components?: Record<string, ComponentType<Record<string, unknown>>> }>;
  export default MDXContent;
}
