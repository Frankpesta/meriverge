import { Button, Column, Row, Section, Text } from "@react-email/components";
import type { ReactNode } from "react";
import { mail } from "./theme";

export function P({ children }: { children: ReactNode }) {
  return <Text style={{ margin: "0 0 14px", color: mail.text2, fontSize: 15, lineHeight: "24px" }}>{children}</Text>;
}

export function PrimaryButton({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Section style={{ margin: "22px 0 6px" }}>
      <Button
        href={href}
        style={{
          backgroundColor: mail.crimson,
          color: "#FFFFFF",
          borderRadius: 12,
          padding: "14px 24px",
          fontSize: 15,
          fontWeight: 600,
          textDecoration: "none",
          display: "inline-block",
        }}
      >
        {children}
      </Button>
    </Section>
  );
}

/** Large mono one-time code. */
export function CodeBox({ code }: { code: string }) {
  return (
    <Section
      style={{
        backgroundColor: mail.ink,
        border: `1px solid ${mail.border}`,
        borderRadius: 14,
        padding: "18px 0",
        margin: "8px 0 18px",
        textAlign: "center",
      }}
    >
      <Text
        style={{
          margin: 0,
          color: mail.text,
          fontFamily: mail.fontMono,
          fontSize: 32,
          letterSpacing: "0.35em",
          fontWeight: 600,
        }}
      >
        {code}
      </Text>
    </Section>
  );
}

export function InfoTable({ rows }: { rows: Array<[label: string, value: string]> }) {
  return (
    <Section
      style={{ border: `1px solid ${mail.border}`, borderRadius: 14, padding: "6px 16px", margin: "6px 0 18px" }}
    >
      {rows.map(([label, value]) => (
        <Row key={label}>
          <Column style={{ padding: "9px 0", color: mail.muted, fontSize: 13, width: "42%" }}>{label}</Column>
          <Column
            style={{ padding: "9px 0", color: mail.text, fontSize: 13, fontFamily: mail.fontMono, textAlign: "right" }}
          >
            {value}
          </Column>
        </Row>
      ))}
    </Section>
  );
}

const PILL = {
  success: { bg: "rgba(61,220,151,0.14)", fg: "#7DEBB9" },
  pending: { bg: "rgba(232,184,107,0.14)", fg: "#F1D29E" },
  danger: { bg: "rgba(255,107,118,0.14)", fg: "#FF9AA2" },
  info: { bg: "rgba(122,162,255,0.14)", fg: "#B4C8FF" },
} as const;

export function StatusPill({ tone, children }: { tone: keyof typeof PILL; children: ReactNode }) {
  return (
    <Text
      style={{
        display: "inline-block",
        margin: "0 0 16px",
        padding: "4px 12px",
        borderRadius: 999,
        backgroundColor: PILL[tone].bg,
        color: PILL[tone].fg,
        fontSize: 12,
        fontWeight: 600,
      }}
    >
      {children}
    </Text>
  );
}
