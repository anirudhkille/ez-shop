import { Link } from "react-router";

import promoBanner from "@/assets/promo-banner.webp";

import { Fade } from "@/shared/components/fade";
import { Image } from "@/shared/components/ui/img";

export function PromoBanner() {
  return (
    <section className="px-5 py-6 sm:px-6 sm:py-8 lg:px-10">
      <Fade className="mx-auto max-w-350">
        <div className="relative min-h-[340px] overflow-hidden rounded-3xl sm:min-h-[420px]">
          <Image
            src={promoBanner}
            alt="New Collection Drop"
            className="absolute inset-0 h-full w-full object-cover"
          />

          <div className="from-background/95 via-background/70 absolute inset-0 bg-linear-to-r to-transparent" />
          <div className="bg-brand-orange/10 absolute inset-0" />

          <div className="relative z-10 flex h-full min-h-[340px] flex-col justify-center p-6 sm:min-h-[420px] sm:p-8 md:p-16">
            <div className="max-w-xl">
              <span className="font-body text-brand-orange bg-brand-orange/10 border-brand-orange/30 mb-3 inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold tracking-widest uppercase sm:mb-4">
                Limited Edition Drop
              </span>

              <h2 className="font-display text-foreground mb-3 text-4xl leading-[0.9] font-black uppercase sm:mb-4 sm:text-5xl md:text-7xl">
                THE APEX
                <br />
                <span className="text-gradient-orange">COLLECTION</span>
              </h2>

              <p className="font-body text-muted-foreground mb-6 max-w-sm text-sm leading-relaxed sm:mb-8 sm:text-base md:text-lg">
                Exclusive colorways. Performance-engineered. Only 500 pairs
                available worldwide.
              </p>

              <Link
                to="/products"
                className="bg-brand-orange text-primary-foreground font-body hover:bg-brand-orange-glow inline-flex items-center justify-center rounded-full px-6 py-3 text-xs font-semibold tracking-wider uppercase transition-[transform,background-color] duration-150 ease-out active:scale-[0.98] sm:px-8 sm:py-3.5 sm:text-sm"
              >
                Shop the Drop
              </Link>
            </div>
          </div>
        </div>
      </Fade>
    </section>
  );
}
