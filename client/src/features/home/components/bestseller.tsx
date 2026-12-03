import { Link } from "react-router";

import { Star, TrendingUp } from "lucide-react";

import { useBestSellers } from "@/features/product";
import type { TProduct } from "@/features/product";
import { Fade } from "@/shared/components/fade";
import { Image } from "@/shared/components/ui/img";
import { formatPrice } from "@/shared/lib/format-price";

export function BestSellers() {
  const { data: bestSellers } = useBestSellers();
  return (
    <section className="bg-background py-6 sm:py-8 lg:py-16">
      <div className="mx-auto max-w-350 px-6 lg:px-10">
        <Fade className="mb-6 flex items-end justify-between sm:mb-8">
          <div>
            <span className="font-body text-brand-orange text-xs font-semibold tracking-widest uppercase">
              Trending
            </span>
            <h2 className="font-display text-foreground mt-1 text-4xl font-black uppercase sm:text-5xl lg:text-6xl">
              Best <span className="text-gradient-orange">Sellers</span>
            </h2>
          </div>
          <div className="bg-brand-orange/10 border-brand-orange/30 hidden items-center gap-2 rounded-full border px-4 py-2 sm:flex">
            <TrendingUp size={14} className="text-brand-orange" />
            <span className="font-body text-brand-orange text-xs font-semibold tracking-wider uppercase">
              This Week
            </span>
          </div>
        </Fade>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 lg:gap-6">
          {bestSellers?.map((item: TProduct, i: number) => (
            <Fade key={item._id} delay={i * 0.1}>
              <Link
                to={`/${item.slug}/${item._id}`}
                className="group bg-card border-brand-border hover:border-brand-orange/40 flex items-center gap-3 rounded-2xl border p-3 transition-colors duration-200 sm:gap-4 sm:p-4"
              >
                <div className="w-8 shrink-0 text-center">
                  <span
                    className={`font-display text-xl font-black sm:text-2xl ${i < 3 ? "text-brand-orange" : "text-muted-foreground/40"}`}
                  >
                    {String(i + 1).padStart(2, "0")}
                  </span>
                </div>

                <div className="bg-brand-surface-raised flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl sm:h-20 sm:w-20">
                  <Image
                    src={item.image}
                    alt={item.name}
                    className="h-full w-full object-contain p-2 transition-transform duration-200 ease-out group-hover:scale-[1.05]"
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <h3 className="font-display text-foreground group-hover:text-brand-orange truncate text-base font-bold transition-colors sm:text-lg">
                    {item.name}
                  </h3>
                  <div className="mt-0.5 flex items-center gap-1.5">
                    <Star
                      size={11}
                      className="fill-foreground text-foreground"
                    />
                    <span className="font-body text-muted-foreground text-xs">
                      {item.rating}
                    </span>
                  </div>
                  <div className="font-display text-brand-orange mt-1 text-lg font-bold sm:text-xl">
                    {formatPrice(item.price)}
                  </div>
                </div>
              </Link>
            </Fade>
          ))}
        </div>
      </div>
    </section>
  );
}
