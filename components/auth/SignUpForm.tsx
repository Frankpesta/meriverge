"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import { useClearSession } from "@/hooks/useSession";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { AuthHeading } from "@/components/auth/AuthTabs";
import { CheckboxField, FieldError, FieldLabel, SelectInput, SubmitButton, TextInput } from "@/components/forms/fields";
import { PasswordMeter } from "@/components/forms/PasswordMeter";
import { captchaToken, Turnstile, type TurnstileHandle } from "@/components/forms/Turnstile";
import { errorInfo } from "@/lib/errors";
import { passwordProblem } from "@/lib/password";

type Errors = Partial<Record<"firstName" | "lastName" | "email" | "country" | "phone" | "password" | "terms" | "form", string>>;

export function SignUpForm({
  referralCode,
  countries,
}: {
  referralCode?: string;
  countries: Array<{ code: string; name: string }>;
}) {
  const { signIn } = useAuthActions();
  const clearSession = useClearSession();
  const router = useRouter();
  const turnstile = useRef<TurnstileHandle>(null);
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const get = (k: string) => String(form.get(k) ?? "").trim();
    const next: Errors = {};
    if (!get("firstName")) next.firstName = "Enter your first name.";
    if (!get("lastName")) next.lastName = "Enter your last name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(get("email"))) next.email = "Enter a valid email address.";
    if (!get("country")) next.country = "Choose your country.";
    if (!/^\+?[0-9\s()-]{7,20}$/.test(get("phone"))) next.phone = "Enter your phone number with country code.";
    const pwProblem = passwordProblem(password);
    if (pwProblem) next.password = pwProblem;
    if (form.get("acceptTerms") !== "on") next.terms = "Please accept the Terms and Risk disclosure.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setLoading(true);
    const token = await captchaToken(turnstile);
    if (!token) {
      setErrors({ form: "Please complete the security check." });
      setLoading(false);
      return;
    }
    try {
      const email = get("email").toLowerCase();
      await clearSession(); // D63: never overlap a previous account's session
      await signIn("password", {
        flow: "signUp",
        email,
        password,
        firstName: get("firstName"),
        lastName: get("lastName"),
        country: get("country"),
        phone: get("phone"),
        referralCode: get("referralCode"),
        acceptTerms: "true",
        turnstileToken: token,
      });
      router.push(`/verify-email?email=${encodeURIComponent(email)}`);
    } catch (err) {
      setErrors({ form: errorInfo(err).message });
      turnstile.current?.reset();
      setLoading(false);
    }
  }

  const err = (k: keyof Errors) => (errors[k] ? `${k}-error` : undefined);

  return (
    <form className="mv-in mt-8" onSubmit={onSubmit} noValidate>
      <AuthHeading title="Create your account" subtitle="It takes about two minutes." />
      <div className="mt-7 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <div className="min-w-0">
          <FieldLabel htmlFor="firstName">First name</FieldLabel>
          <TextInput id="firstName" name="firstName" autoComplete="given-name" maxLength={60} invalid={!!errors.firstName} aria-describedby={err("firstName")} />
          <FieldError id="firstName-error" message={errors.firstName} />
        </div>
        <div className="min-w-0">
          <FieldLabel htmlFor="lastName">Last name</FieldLabel>
          <TextInput id="lastName" name="lastName" autoComplete="family-name" maxLength={60} invalid={!!errors.lastName} aria-describedby={err("lastName")} />
          <FieldError id="lastName-error" message={errors.lastName} />
        </div>
        <div className="sm:col-span-2">
          <FieldLabel htmlFor="email">Email</FieldLabel>
          <TextInput id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" invalid={!!errors.email} aria-describedby={err("email")} />
          <FieldError id="email-error" message={errors.email} />
        </div>
        <div className="min-w-0">
          <FieldLabel htmlFor="country">Country</FieldLabel>
          <SelectInput id="country" name="country" autoComplete="country" defaultValue="" invalid={!!errors.country} aria-describedby={err("country")}>
            <option value="" disabled>
              Select…
            </option>
            {countries.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </SelectInput>
          <FieldError id="country-error" message={errors.country} />
        </div>
        <div className="min-w-0">
          <FieldLabel htmlFor="phone">Phone</FieldLabel>
          <TextInput id="phone" name="phone" type="tel" autoComplete="tel" placeholder="+1 …" invalid={!!errors.phone} aria-describedby={err("phone")} />
          <FieldError id="phone-error" message={errors.phone} />
        </div>
        <div className="sm:col-span-2">
          <FieldLabel htmlFor="password">Password</FieldLabel>
          <TextInput
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            placeholder="At least 12 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            invalid={!!errors.password}
            aria-describedby={`password-help ${err("password") ?? ""}`}
          />
          <PasswordMeter password={password} id="password-help" />
          <FieldError id="password-error" message={errors.password} />
        </div>
        <div className="sm:col-span-2">
          <FieldLabel htmlFor="referralCode" hint="(optional)">
            Referral code
          </FieldLabel>
          <TextInput id="referralCode" name="referralCode" defaultValue={referralCode} maxLength={8} autoCapitalize="characters" className="font-mono uppercase placeholder:normal-case" />
        </div>
      </div>
      <CheckboxField
        id="acceptTerms"
        name="acceptTerms"
        className="mt-5"
        aria-describedby={err("terms")}
        label={
          <>
            I agree to the{" "}
            <Link href="/legal/terms" className="text-mv-rose underline-offset-2 hover:underline">
              Terms
            </Link>{" "}
            and{" "}
            <Link href="/legal/risk" className="text-mv-rose underline-offset-2 hover:underline">
              Risk disclosure
            </Link>
            .
          </>
        }
      />
      <FieldError id="terms-error" message={errors.terms} />
      <Turnstile ref={turnstile} action="signUp" className="mt-5" />
      <FieldError id="form-error" message={errors.form} />
      <SubmitButton loading={loading} className="mt-6">
        Create account
      </SubmitButton>
      <p className="mt-4 text-center text-[13px] text-mv-dim">We&apos;ll email a code to confirm it&apos;s you.</p>
    </form>
  );
}
