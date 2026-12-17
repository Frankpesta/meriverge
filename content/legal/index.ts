import type { ComponentType } from "react";
import Aml from "./aml.mdx";
import Complaints from "./complaints.mdx";
import Cookies from "./cookies.mdx";
import Privacy from "./privacy.mdx";
import Risk from "./risk.mdx";
import Terms from "./terms.mdx";
import type { LegalSlug } from "../legal";

export const LEGAL_CONTENT: Record<LegalSlug, ComponentType> = { terms: Terms, privacy: Privacy, risk: Risk, aml: Aml, cookies: Cookies, complaints: Complaints };
