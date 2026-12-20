import { useForm } from "react-hook-form";

import z from "zod";

import { zodResolver } from "@hookform/resolvers/zod";

import { CheckCircle, Mail } from "lucide-react";

import { useSubscribeNewsletter } from "@/features/newsletter";
import { Fade } from "@/shared/components/fade";
import { Button } from "@/shared/components/ui/button";
import { FormInputWithIcon } from "@/shared/components/ui/form";

const formSchema = z.object({
  email: z.string().email({
    message: "Invalid email",
  }),
});

export function Newsletter() {
  return (
    <section className="bg-card/40 py-6 sm:py-8 lg:py-16">
      <div className="mx-auto max-w-350 px-6 lg:px-10">
        <Fade className="bg-card border-brand-border relative overflow-hidden rounded-3xl border p-6 sm:p-8 md:p-16">
          <div className="relative z-10 flex flex-col items-center gap-8 sm:gap-10 lg:flex-row lg:gap-16">
            <div className="flex-1 text-center lg:text-left">
              <div className="border-brand-border text-muted-foreground font-body mb-4 inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-semibold tracking-widest uppercase">
                <Mail size={12} />
                Newsletter
              </div>
              <h2 className="font-display text-foreground text-4xl leading-[0.95] font-black uppercase md:text-5xl">
                STAY IN
                <br />
                THE LOOP
              </h2>
              <p className="font-body text-muted-foreground mx-auto mt-3 max-w-md text-base leading-relaxed sm:mt-4 lg:mx-0">
                New arrivals, restocks, and occasional offers — sent only when
                there's something worth sharing.
              </p>

              <div className="mt-5 flex flex-col gap-3 text-left sm:mt-6 sm:flex-row sm:gap-4">
                {[
                  "New arrivals first",
                  "Restock alerts",
                  "Unsubscribe anytime",
                ].map((perk) => (
                  <div key={perk} className="flex items-center gap-2">
                    <CheckCircle
                      size={14}
                      className="text-brand-orange shrink-0"
                    />
                    <span className="font-body text-muted-foreground text-xs">
                      {perk}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <NewsletterForm />
          </div>
        </Fade>
      </div>
    </section>
  );
}

function NewsletterForm() {
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: "",
    },
  });

  const subscribe = useSubscribeNewsletter();

  const onSubmit = (data: z.infer<typeof formSchema>) => {
    subscribe.mutate(data.email);
  };

  return (
    <div className="w-full max-w-md flex-1">
      {subscribe.isSuccess ? (
        <div className="flex flex-col items-center gap-3 py-8 text-center sm:py-10">
          <CheckCircle size={48} className="text-brand-orange" />
          <h3 className="font-display text-foreground text-2xl font-bold">
            You're subscribed.
          </h3>
          <p className="font-body text-muted-foreground text-sm">
            We'll email you when something new lands.
          </p>
        </div>
      ) : (
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-3"
        >
          <FormInputWithIcon
            control={form.control}
            name="email"
            aria-label="Email address"
            placeholder="Enter your email"
            icon={<Mail size={16} />}
          />

          <Button type="submit">Subscribe Now</Button>
          <p className="font-body text-muted-foreground/60 text-center text-xs">
            By subscribing, you agree to our Privacy Policy. Unsubscribe
            anytime.
          </p>
        </form>
      )}
    </div>
  );
}
