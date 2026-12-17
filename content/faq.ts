// Help-centre FAQ (Help.dc.html, docs/07 §2). Answers describe how the platform actually works (D59).
export const faq = {
  Account: [
    ["How do I create my account?", "Click Open account, enter your details and confirm the code we email you. Then complete identity verification from your dashboard — it takes a few minutes."],
    ["Why do I need to verify my identity?", "Verification (KYC) protects you and keeps the platform compliant. You can sign in and contact support straight away; deposits unlock once you are verified."],
    ["How do I turn on two-factor authentication?", "Go to Settings › Security in your dashboard and scan the QR code with an authenticator app. You'll get recovery codes to keep somewhere safe."],
  ],
  Deposits: [
    ["How do I make a deposit?", "Sign in, open Deposit, choose a coin and network, send funds to the address shown in your dashboard, then submit the transaction hash."],
    ["How long until my deposit shows?", "Our team confirms each deposit on-chain before crediting it. The deposit page shows the usual review time, and you get an email as soon as it's credited."],
    ["How many times can I deposit?", "As often as you like. Deposits credit your available balance, which you can then invest in any plan."],
  ],
  Withdrawals: [
    ["How long does a withdrawal take?", "Each request is reviewed and sent by our team. You can follow its status in your dashboard and we email you when it's sent, with the transaction hash."],
    ["Is there a minimum withdrawal?", "Yes — the minimum and network fee for each coin are shown on the withdrawal screen before you confirm."],
    ["Can someone withdraw on my behalf?", "No. Withdrawals can only be requested from your own dashboard, protected by your password and — when enabled — your 2FA code."],
  ],
  Plans: [
    ["Where can I see plan pricing?", "Plans, rates, terms and payout schedules are listed inside your dashboard after you sign in."],
    ["What is an EV charging spot?", "A stake in a charging location. You receive a share of the revenue it generates on the plan’s payout schedule."],
  ],
} as const satisfies Record<string, ReadonlyArray<readonly [string, string]>>;
export type FaqCategory = keyof typeof faq;
