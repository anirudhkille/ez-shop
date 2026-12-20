import { Link } from "react-router";

import { useCategories } from "@/features/category";
import type { TCategory } from "@/features/category";
import { Fade } from "@/shared/components/fade";
import { Image } from "@/shared/components/ui/img";

export function CategoriesSection() {
  const { data: categories } = useCategories();

  return (
    <section id="categories" className="bg-background py-6 sm:py-8 lg:py-16">
      <div className="mx-auto max-w-350 px-6 lg:px-10">
        <Fade className="mb-6 flex items-end justify-between sm:mb-8">
          <div>
            <span className="font-body text-muted-foreground text-xs font-semibold tracking-widest uppercase">
              Browse
            </span>
            <h2 className="font-display text-foreground mt-1 text-4xl font-black uppercase sm:text-5xl lg:text-6xl">
              Shop by Category
            </h2>
          </div>
          <Link
            to="/products"
            className="font-body text-muted-foreground hover:text-foreground group hidden items-center gap-2 text-sm font-medium transition-colors sm:inline-flex"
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
              delay={i * 0.05}
              className="group relative h-44 overflow-hidden rounded-2xl sm:h-48 md:h-120"
            >
              <Link
                to={`/products?category=${cat.slug}`}
                className="focus-visible:outline-foreground block h-full focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                <Image
                  src={cat.image}
                  alt={cat.name}
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                />

                <div className="border-brand-border bg-background absolute inset-x-0 bottom-0 border-t p-4 sm:p-5">
                  <h3 className="font-display text-foreground text-xl leading-tight font-black uppercase sm:text-2xl">
                    {cat.name}
                  </h3>
                </div>
              </Link>
            </Fade>
          ))}
        </div>
      </div>
    </section>
  );
}
