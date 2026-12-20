import { useEffect, useRef, useState } from "react";

import { useLocation } from "react-router";

import { Button } from "@/shared/components/ui/button";

import { useVerifySignupOTP } from "../hooks/use-user";

export function VerifyEmailForm() {
  const inputsRef = useRef<(HTMLInputElement | null)[]>([]);
  const [code, setCode] = useState<string[]>(Array(6).fill(""));

  const location = useLocation();
  const email = location.state?.email;

  const { mutate, isPending } = useVerifySignupOTP();

  const submitOtp = (otp: string) => {
    if (!email) return;

    mutate({ email, otp });
  };

  const autoVerify = (otp: string) => {
    if (isPending) return;

    submitOtp(otp);
  };

  const handleChange = (idx: number, val: string) => {
    if (!/^[0-9]?$/.test(val)) return;

    const next = [...code];
    next[idx] = val;
    setCode(next);

    if (val && idx < 5) {
      inputsRef.current[idx + 1]?.focus();
    }

    const fullOtp = next.join("");

    if (fullOtp.length === 6 && /^\d{6}$/.test(fullOtp)) {
      autoVerify(fullOtp);
    }
  };

  const handleKeyDown = (idx: number, e: React.KeyboardEvent) => {
    if (e.key === "Backspace") {
      if (code[idx]) {
        const next = [...code];
        next[idx] = "";
        setCode(next);
      } else if (idx > 0) {
        inputsRef.current[idx - 1]?.focus();
      }
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();

    const pasted = e.clipboardData.getData("text").trim();

    if (!/^\d{6}$/.test(pasted)) return;

    const digits = pasted.split("");
    setCode(digits);

    inputsRef.current[5]?.focus();

    autoVerify(pasted);
  };

  useEffect(() => {
    inputsRef.current[0]?.focus();
  }, []);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fullOtp = code.join("");

        if (fullOtp.length === 6) {
          submitOtp(fullOtp);
        }
      }}
      className="mt-10 space-y-6"
    >
      <div className="flex justify-between gap-2" onPaste={handlePaste}>
        {code.map((digit, i) => (
          <input
            key={i}
            ref={(el) => {
              inputsRef.current[i] = el;
            }}
            type="text"
            inputMode="numeric"
            autoComplete={i === 0 ? "one-time-code" : "off"}
            spellCheck={false}
            aria-label={`Digit ${i + 1} of 6`}
            maxLength={1}
            value={digit}
            onChange={(e) => handleChange(i, e.target.value)}
            onKeyDown={(e) => handleKeyDown(i, e)}
            className={`font-display bg-card text-foreground h-14 w-12 rounded-xl border text-center text-2xl font-bold transition-colors duration-200 outline-none ${
              digit
                ? "border-brand-orange"
                : "border-brand-border focus:border-brand-orange/60"
            }`}
          />
        ))}
      </div>

      <Button className="w-full rounded-md" type="submit" disabled={isPending}>
        {isPending ? "Verifying..." : "Verify OTP"}
      </Button>
    </form>
  );
}
