// About page copy (About.dc.html). Journey milestones: replace the bracketed values before launch (docs/07 §2).
export const hero = {
  title: "Trust, experience, expertise — ",
  accent: "and knowledge.",
  sub: "Meriverge is an investment company focused on trading in financial markets and digital-asset exchanges, real estate, stocks and gold — all run by qualified professional traders.",
};
export const words = ["Trust", "Experience", "Expertise", "Knowledge", "Transparency", "Discipline"];
export const who = {
  title: "One platform for wealth across every major market.",
  body: [
    "We give investors access to funds and assets across capital markets — foreign exchange, gold, digital currencies, ETFs and listed equities — alongside portfolio management, retirement planning and long-term cash-flow modelling.",
    "Our job is to make that breadth simple: one account, one dashboard, and reporting you can actually read.",
  ],
};
/** Milestones without a date are hidden, so nothing unconfirmed is published. */
export const timeline: Array<{ date: string; title: string; text: string }> = [
  { date: "", title: "Meriverge is founded", text: "A team of traders and engineers sets out to bring every major market into one well-run account." },
  { date: "", title: "Registered as a company", text: "Incorporated and registered — see the company register on our Legal page." },
  { date: "2026", title: "Platform build & licensing", text: "Secure dashboard, verification flows and custody partners put in place ahead of launch." },
  { date: "", title: "Accounts open", text: "Founding investors onboard." },
];
export const why = [
  { t: "Registered company", d: "A legally registered business, with our details published in full.", icon: "M4 21h16M6 21V9l6-5 6 5v12M10 21v-5h4v5" },
  { t: "High reliability", d: "Infrastructure built for uptime, monitored around the clock.", icon: "M3 12h4l3-8 4 16 3-8h4" },
  { t: "Clear withdrawals", d: "Requests processed from your dashboard with status at every step.", icon: "M4 7h16v12H4zM4 11h16M8 15h3" },
  { t: "Referral programme", d: "Earn a referral reward when people you invite make their first deposit.", icon: "M16 11a4 4 0 10-8 0 4 4 0 008 0zM3 21c1-4 4-6 9-6s8 2 9 6" },
  { t: "Human support", d: "Tickets, email, Telegram and WhatsApp — answered by people.", icon: "M4 14v-2a8 8 0 0116 0v2M4 14h3v5H5a1 1 0 01-1-1zm16 0h-3v5h2a1 1 0 001-1z" },
  { t: "Two-factor security", d: "Authenticator-app codes on sign-in and withdrawals.", icon: "M4 5h16v6H4zM4 13h16v6H4zM8 8h.01M8 16h.01" },
  { t: "TLS encryption", d: "Every page and API call is encrypted in transit.", icon: "M7 11V8a5 5 0 0110 0v3M5 11h14v10H5z" },
  { t: "Verified accounts", d: "Identity checks before any deposit keep the platform clean.", icon: "M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z" },
];
