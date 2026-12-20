import { Link } from "react-router";

import promoBanner from "@/assets/promo-banner.webp";

import { Fade } from "@/shared/components/fade";
import { Image } from "@/shared/components/ui/img";

export function PromoBanner() {
  return (
    <section className="px-5 py-6 sm:px-6 sm:py-8 lg:px-10">
      <Fade className="mx-auto max-w-350">
        <div className="bg-background border-brand-border grid overflow-hidden rounded-3xl border md:grid-cols-2">
          <div className="flex flex-col justify-center p-6 sm:p-8 md:p-16">
            <div>
              <span className="border-brand-border text-muted-foreground font-body mb-3 inline-flex items-center rounded-full border px-3 py-1.5 text-xs font-semibold tracking-widest uppercase sm:mb-4">
                New Season
              </span>

              <h2 className="font-display text-foreground mb-3 text-4xl leading-[0.9] font-black uppercase sm:mb-4 sm:text-5xl md:text-7xl">
                THE NEW
                <br />
                ESSENTIALS
              </h2>

              <p className="font-body text-muted-foreground mb-6 max-w-sm text-sm leading-relaxed sm:mb-8 sm:text-base md:text-lg">
                A focused edit of everyday footwear and apparel. Considered
                materials, neutral tones, and fits made to last.
              </p>

              <Link
                to="/products"
                className="bg-brand-orange text-primary-foreground font-body hover:bg-brand-orange-glow inline-flex items-center justify-center rounded-full px-6 py-3 text-xs font-semibold tracking-wider uppercase transition-[transform,background-color] duration-150 ease-out active:scale-[0.98] sm:px-8 sm:py-3.5 sm:text-sm"
              >
                Shop New Arrivals
              </Link>
            </div>
          </div>

          <div className="border-brand-border relative min-h-[260px] border-t md:min-h-[420px] md:border-t-0 md:border-l">
            <Image
              src={promoBanner}
              alt="EZ Shop new season collection"
              className="absolute inset-0 h-full w-full object-cover"
            />
          </div>
        </div>
      </Fade>
    </section>
  );
}
