import { Heading, Hr, Link, Text } from "@react-email/components";
import type { ReactNode } from "react";
import { mail } from "../components/theme";

// docs/09 §4: TipTap JSON → React Email blocks. Supported: paragraph, heading 2/3, bold, italic, link (https),
// bullet/ordered list, horizontal rule, hard break. Anything else is dropped. Merge fields are replaced in text
// nodes before React renders them, so values are always HTML-escaped.

export type TipTapNode = {
  type?: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: Array<{ type?: string; attrs?: Record<string, unknown> }>;
  content?: TipTapNode[];
};

export type MergeData = { firstName: string; lastName: string; email: string };
export const MERGE_FIELDS = ["firstName", "lastName", "email"] as const;

export function applyMerge(text: string, data: MergeData): string {
  return text.replace(/\{\{\s*(firstName|lastName|email)\s*\}\}/g, (_, k: keyof MergeData) => data[k] ?? "");
}

const isHttps = (u: unknown): u is string => typeof u === "string" && /^https:\/\/[^\s]+$/i.test(u);

function inline(nodes: TipTapNode[] | undefined, data: MergeData, keyBase: string): ReactNode[] {
  return (nodes ?? []).map((n, i) => {
    const key = `${keyBase}-${i}`;
    if (n.type === "hardBreak") return <br key={key} />;
    if (n.type !== "text" || typeof n.text !== "string") return null;
    let node: ReactNode = applyMerge(n.text, data);
    for (const m of n.marks ?? []) {
      if (m.type === "bold") node = <strong key={`${key}b`}>{node}</strong>;
      else if (m.type === "italic") node = <em key={`${key}i`}>{node}</em>;
      else if (m.type === "link" && isHttps(m.attrs?.href)) {
        node = (
          <Link key={`${key}l`} href={m.attrs.href as string} style={{ color: mail.rose, textDecoration: "underline" }}>
            {node}
          </Link>
        );
      }
    }
    return <span key={key}>{node}</span>;
  });
}

const pStyle = { margin: "0 0 16px", color: mail.text2, fontSize: 15, lineHeight: "24px" } as const;

function block(n: TipTapNode, data: MergeData, key: string): ReactNode {
  switch (n.type) {
    case "paragraph":
      return (
        <Text key={key} style={pStyle}>
          {inline(n.content, data, key)}
        </Text>
      );
    case "heading": {
      const level = n.attrs?.level === 3 ? 3 : 2;
      return (
        <Heading
          key={key}
          as={level === 3 ? "h3" : "h2"}
          style={{ margin: "22px 0 10px", color: mail.text, fontFamily: mail.fontHeading, fontSize: level === 3 ? 17 : 20, lineHeight: level === 3 ? "24px" : "28px", fontWeight: 700 }}
        >
          {inline(n.content, data, key)}
        </Heading>
      );
    }
    case "bulletList":
    case "orderedList": {
      const Tag = n.type === "bulletList" ? "ul" : "ol";
      return (
        <Tag key={key} style={{ margin: "0 0 16px", paddingLeft: 22, color: mail.text2, fontSize: 15, lineHeight: "24px" }}>
          {(n.content ?? [])
            .filter((li) => li.type === "listItem")
            .map((li, i) => (
              <li key={`${key}-${i}`} style={{ margin: "0 0 6px" }}>
                {(li.content ?? []).map((c, j) => (c.type === "paragraph" ? <span key={j}>{inline(c.content, data, `${key}-${i}-${j}`)}</span> : block(c, data, `${key}-${i}-${j}`)))}
              </li>
            ))}
        </Tag>
      );
    }
    case "horizontalRule":
      return <Hr key={key} style={{ borderColor: mail.border, margin: "22px 0" }} />;
    default:
      return null;
  }
}

export function tiptapToEmail(doc: unknown, data: MergeData): ReactNode[] {
  const root = (doc ?? {}) as TipTapNode;
  return (root.content ?? []).map((n, i) => block(n, data, `b${i}`));
}

/** Plain text of a doc (for in-app notifications and validation). */
export function tiptapToText(doc: unknown): string {
  const walk = (n: TipTapNode): string => {
    if (n.type === "text") return n.text ?? "";
    if (n.type === "hardBreak") return "\n";
    const inner = (n.content ?? []).map(walk).join(n.type === "doc" || n.type?.endsWith("List") ? "\n" : "");
    return inner;
  };
  return walk((doc ?? {}) as TipTapNode).replace(/\n{3,}/g, "\n\n").trim();
}
