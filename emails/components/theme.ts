// Email colours mirror docs/08-design-system.md tokens. Emails can't use CSS variables, so values are inlined.
export const mail = {
  ink: "#07080C",
  surface: "#0E1118",
  border: "#1A1E28",
  text: "#F4F5F7",
  text2: "#C9CED8",
  muted: "#9AA3B2",
  dim: "#7E8799",
  crimson: "#D7263D",
  ember: "#FF4D5E",
  rose: "#FF8A94",
  signal: "#3DDC97",
  gold: "#E8B86B",
  danger: "#FF6B76",
  fontHeading: "Sora, Inter, Arial, sans-serif",
  fontBody: "Inter, Arial, sans-serif",
  fontMono: "'JetBrains Mono', Menlo, Consolas, monospace",
} as const;

/** Values every email needs from platform settings + env. Resolved once per send in convex/emails/send.ts. */
export type EmailBrand = {
  siteUrl: string;
  contactEmail: string;
  contactPhone: string;
  companyLine: string; // "Meriverge Solutions Ltd · RC 123456 · Lagos, Nigeria"
};

export const previewBrand: EmailBrand = {
  siteUrl: "https://merivergesolutions.com",
  contactEmail: "support@merivergesolutions.com",
  contactPhone: "",
  companyLine: "",
};
