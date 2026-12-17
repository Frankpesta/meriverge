"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Bold, Heading2, Heading3, Italic, Link2, List, ListOrdered, Minus, Unlink } from "lucide-react";
import { cn } from "@/lib/utils";

// docs/06 §15 + docs/09 §4: only what emails/lib/tiptapToEmail.tsx renders — H2, H3, bold, italic, https links,
// bullet/numbered lists, divider. Everything else is switched off so the editor can't produce dropped content.
export type DocJson = Record<string, unknown>;

export function RichTextEditor({ value, onChange, labelledBy }: { value: DocJson | null; onChange: (doc: DocJson) => void; labelledBy: string }) {
  const editor = useEditor({
    immediatelyRender: false,
    // Re-render on every transaction so the toolbar's active states stay in sync.
    shouldRerenderOnTransaction: true,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        blockquote: false,
        code: false,
        codeBlock: false,
        strike: false,
        underline: false,
        link: { openOnClick: false, autolink: true, protocols: ["https"], defaultProtocol: "https", isAllowedUri: (url) => /^https:\/\//i.test(url) },
      }),
    ],
    content: value ?? { type: "doc", content: [{ type: "paragraph" }] },
    editorProps: {
      attributes: {
        class: "mv-prose min-h-[220px] px-4 py-3.5 text-[15px] leading-relaxed focus:outline-none",
        "aria-labelledby": labelledBy,
        "aria-multiline": "true",
        role: "textbox",
      },
    },
    onUpdate: ({ editor: e }) => onChange(e.getJSON() as DocJson),
  });
  if (!editor) return <div className="h-[268px] rounded-xl border border-white/12 bg-mv-ink-2" />;
  const state = {
    h2: editor.isActive("heading", { level: 2 }),
    h3: editor.isActive("heading", { level: 3 }),
    bold: editor.isActive("bold"),
    italic: editor.isActive("italic"),
    link: editor.isActive("link"),
    bullet: editor.isActive("bulletList"),
    ordered: editor.isActive("orderedList"),
  };
  const tools = [
    { label: "Heading 2", icon: Heading2, on: state.h2, run: () => editor.chain().focus().toggleHeading({ level: 2 }).run() },
    { label: "Heading 3", icon: Heading3, on: state.h3, run: () => editor.chain().focus().toggleHeading({ level: 3 }).run() },
    { label: "Bold", icon: Bold, on: state.bold, run: () => editor.chain().focus().toggleBold().run() },
    { label: "Italic", icon: Italic, on: state.italic, run: () => editor.chain().focus().toggleItalic().run() },
    {
      label: state.link ? "Remove link" : "Add link",
      icon: state.link ? Unlink : Link2,
      on: state.link,
      run: () => {
        if (state.link) return editor.chain().focus().unsetLink().run();
        const url = window.prompt("Link (https://…)");
        if (url && /^https:\/\/\S+$/i.test(url)) editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
      },
    },
    { label: "Bulleted list", icon: List, on: state.bullet, run: () => editor.chain().focus().toggleBulletList().run() },
    { label: "Numbered list", icon: ListOrdered, on: state.ordered, run: () => editor.chain().focus().toggleOrderedList().run() },
    { label: "Divider", icon: Minus, on: false, run: () => editor.chain().focus().setHorizontalRule().run() },
  ];
  return (
    <div className="overflow-hidden rounded-xl border border-white/12 bg-mv-ink-2 focus-within:border-mv-crimson">
      <div role="toolbar" aria-label="Formatting" className="flex flex-wrap gap-1 border-b border-white/8 p-1.5">
        {tools.map((t) => (
          <button
            key={t.label}
            type="button"
            aria-label={t.label}
            aria-pressed={t.on}
            title={t.label}
            onClick={t.run}
            className={cn("grid size-8 place-items-center rounded-lg text-mv-text-2 hover:bg-white/6", t.on && "bg-mv-crimson/20 text-mv-text")}
          >
            <t.icon className="size-4" aria-hidden="true" />
          </button>
        ))}
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}
