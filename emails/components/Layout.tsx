import {
  Body,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Img,
  Link,
  Preview,
  Section,
  Text,
} from "@react-email/components";
import type { ReactNode } from "react";
import { mail, type EmailBrand } from "./theme";

// docs/09-emails.md §2 — dark, on-brand, table-based via React Email components.
export function Layout(props: {
  brand: EmailBrand;
  preview: string;
  eyebrow?: string;
  title: string;
  children: ReactNode;
  securityNote?: boolean;
  unsubscribeUrl?: string;
}) {
  const { brand } = props;
  const year = new Date().getUTCFullYear();
  return (
    <Html lang="en">
      <Head />
      <Preview>{props.preview}</Preview>
      <Body style={{ backgroundColor: mail.ink, margin: 0, padding: "32px 12px", fontFamily: mail.fontBody }}>
        <Container style={{ maxWidth: 600, width: "100%", margin: "0 auto" }}>
          <Section style={{ padding: "0 4px 18px" }}>
            <Img
              src={`${brand.siteUrl}/email/logo@2x.png`}
              width="160"
              height="36"
              alt="Meriverge"
              style={{ display: "block" }}
            />
          </Section>
          <Section style={{ height: 3, backgroundColor: mail.crimson, borderRadius: 3 }} />
          <Section
            style={{
              backgroundColor: mail.surface,
              border: `1px solid ${mail.border}`,
              borderRadius: 20,
              padding: "32px 28px",
              marginTop: 18,
            }}
          >
            {props.eyebrow ? (
              <Text
                style={{
                  margin: "0 0 10px",
                  color: mail.ember,
                  fontSize: 12,
                  letterSpacing: "0.18em",
                  textTransform: "uppercase",
                  fontWeight: 600,
                }}
              >
                {props.eyebrow}
              </Text>
            ) : null}
            <Heading
              as="h1"
              style={{
                margin: "0 0 16px",
                color: mail.text,
                fontFamily: mail.fontHeading,
                fontSize: 26,
                lineHeight: "32px",
                fontWeight: 700,
                letterSpacing: "-0.02em",
              }}
            >
              {props.title}
            </Heading>
            {props.children}
            {props.securityNote ? (
              <>
                <Hr style={{ borderColor: mail.border, margin: "26px 0 16px" }} />
                <Text style={{ margin: 0, color: mail.dim, fontSize: 13, lineHeight: "20px" }}>
                  Meriverge will never ask for your password or 2FA code. If you didn&apos;t request this, contact
                  support right away.
                </Text>
              </>
            ) : null}
          </Section>
          <Section style={{ padding: "22px 6px 0" }}>
            <Text style={{ margin: "0 0 6px", color: mail.muted, fontSize: 12, lineHeight: "18px" }}>
              {[brand.contactEmail, brand.contactPhone].filter(Boolean).join(" · ")}
            </Text>
            {brand.companyLine ? (
              <Text style={{ margin: "0 0 6px", color: mail.dim, fontSize: 12, lineHeight: "18px" }}>
                {brand.companyLine}
              </Text>
            ) : null}
            <Text style={{ margin: "0 0 6px", color: mail.dim, fontSize: 12, lineHeight: "18px" }}>
              Investing involves risk. The value of investments can go down as well as up.
            </Text>
            <Text style={{ margin: "0 0 6px", fontSize: 12, lineHeight: "18px" }}>
              <Link href={`${brand.siteUrl}/dashboard`} style={{ color: mail.rose }}>
                Dashboard
              </Link>
              <span style={{ color: mail.dim }}> · </span>
              <Link href={`${brand.siteUrl}/help`} style={{ color: mail.rose }}>
                Help
              </Link>
              <span style={{ color: mail.dim }}> · </span>
              <Link href={`${brand.siteUrl}/legal`} style={{ color: mail.rose }}>
                Legal
              </Link>
            </Text>
            {props.unsubscribeUrl ? (
              <Text style={{ margin: "0 0 6px", color: mail.dim, fontSize: 12, lineHeight: "18px" }}>
                You&apos;re receiving this because you have a Meriverge account.{" "}
                <Link href={props.unsubscribeUrl} style={{ color: mail.rose }}>
                  Unsubscribe from announcements
                </Link>
              </Text>
            ) : null}
            <Text style={{ margin: 0, color: mail.dim, fontSize: 12 }}>© {year} Meriverge</Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}
