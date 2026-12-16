"use client";

import { passwordProblem, passwordScore } from "@/lib/password";
import { cn } from "@/lib/utils";

const BAR = ["bg-mv-crimson", "bg-mv-gold", "bg-mv-signal", "bg-mv-signal"];
const LABEL = ["", "Weak", "Fair", "Good", "Strong"];

export function PasswordMeter({ password, id }: { password: string; id: string }) {
  const score = passwordScore(password);
  const problem = password ? passwordProblem(password) : null;
  return (
    <div className="mt-2.5">
      <div className="flex gap-1" aria-hidden="true">
        {BAR.map((color, i) => (
          <span key={i} className={cn("h-1 flex-1 rounded-sm transition-colors", i < score ? color : "bg-white/10")} />
        ))}
      </div>
      <p id={id} className="mt-2 text-[13px] text-mv-dim" aria-live="polite">
        {password ? (problem ?? `${LABEL[score]} password`) : "At least 12 characters, mixing 3 of: lowercase, uppercase, numbers, symbols."}
      </p>
    </div>
  );
}
