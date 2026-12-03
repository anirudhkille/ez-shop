import { Link } from "react-router";

import { ProductCard, useFeaturedProducts } from "@/features/product";
import type { TProduct } from "@/features/product";
import { Fade } from "@/shared/components/fade";

export function FeaturedProducts() {
  const { data } = useFeaturedProducts();

  return (
    <section id="featured" className="bg-card/40 py-6 sm:py-8 lg:py-16">
      <div className="mx-auto max-w-350 px-6 lg:px-10">
        <Fade className="mb-6 flex items-end justify-between sm:mb-8">
          <div>
            <span className="font-body text-brand-orange text-xs font-semibold tracking-widest uppercase">
              Handpicked
            </span>
            <h2 className="font-display text-foreground mt-1 text-4xl font-black uppercase sm:text-5xl lg:text-6xl">
              Featured <span className="text-gradient-orange">Products</span>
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

        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 lg:gap-6">
          {data?.map((product: TProduct, i: number) => (
            <Fade delay={i * 0.1} key={product._id} className="h-full">
              <ProductCard product={product} />
            </Fade>
          ))}
        </div>
      </div>
    </section>
  );
}
