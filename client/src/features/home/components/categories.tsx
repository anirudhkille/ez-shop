import { Link } from "react-router";

import { useCategorys } from "@/features/category";
import type { TCategory } from "@/features/category";
import { Fade } from "@/shared/components/fade";
import { Image } from "@/shared/components/ui/img";

export function CategoriesSection() {
  const { data: categories } = useCategorys();

  return (
    <section id="categories" className="bg-background py-6 sm:py-8 lg:py-16">
      <div className="mx-auto max-w-350 px-6 lg:px-10">
        <Fade className="mb-6 flex items-end justify-between sm:mb-8">
          <div>
            <span className="font-body text-brand-orange text-xs font-semibold tracking-widest uppercase">
              Browse
            </span>
            <h2 className="font-display text-foreground mt-1 text-4xl font-black uppercase sm:text-5xl lg:text-6xl">
              Shop by <span className="text-gradient-orange">Category</span>
            </h2>
          </div>
          <Link
            to="/products"
            className="font-body text-muted-foreground hover:text-brand-orange group hidden items-center gap-2 text-sm font-medium transition-colors sm:inline-flex"
          >
            View All
            <span className="transition-transform duration-200 group-hover:translate-x-1">
              →
            </span>
          </Link>
        </Fade>

        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:gap-6">
          {categories?.map((cat: TCategory, i: number) => (
            <Fade
              key={cat.name}
              delay={i * 0.1}
              className={`group @container relative h-44 cursor-pointer overflow-hidden rounded-2xl sm:h-48 md:h-120 ${
                i === 3 ? "md:col-span-1" : ""
              }`}
            >
              <Link
                to={`/products?category=${cat.slug}`}
                style={{ aspectRatio: "3/4" }}
              >
                <Image
                  src={cat.image}
                  alt={cat.name}
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04]"
                />

                <div className="from-background via-background/40 absolute inset-0 bg-linear-to-t to-transparent opacity-90 transition-opacity duration-200 group-hover:opacity-75" />

                <div className="bg-brand-orange/0 group-hover:bg-brand-orange/10 absolute inset-0 transition-colors duration-200" />

                <div className="absolute inset-0 flex flex-col justify-end p-4 sm:p-5">
                  <div>
                    <h3 className="font-display text-foreground group-hover:text-brand-orange mt-0.5 text-[clamp(1.125rem,11cqw,2rem)] font-black uppercase transition-colors duration-200">
                      {cat.name}
                    </h3>
                  </div>

                  <div className="mt-3 flex translate-y-4 items-center gap-2 opacity-0 transition-[transform,opacity] duration-200 group-hover:translate-y-0 group-hover:opacity-100">
                    <span className="font-body text-brand-orange text-xs font-semibold tracking-wider uppercase">
                      Shop Now
                    </span>
                    <span className="text-brand-orange text-sm">→</span>
                  </div>
                </div>

                <div className="border-brand-orange/0 group-hover:border-brand-orange/60 absolute top-4 right-4 flex h-8 w-8 items-center justify-center rounded-full border transition-colors duration-200">
                  <span className="text-brand-orange/0 group-hover:text-brand-orange text-xs transition-colors duration-200">
                    ↗
                  </span>
                </div>
              </Link>
            </Fade>
          ))}
        </div>
      </div>
    </section>
  );
}
