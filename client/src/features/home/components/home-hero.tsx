export function HeroSection() {
  return (
    <section className="bg-background relative flex min-h-0 items-center overflow-hidden lg:min-h-screen">
      <div className="mx-auto grid w-full max-w-350 grid-cols-1 items-center gap-8 px-6 pt-20 pb-10 sm:gap-10 sm:pt-24 sm:pb-16 lg:grid-cols-2 lg:gap-12 lg:px-10">
        <div className="relative z-10 order-2 lg:order-1">
          <div className="hero-rise" style={{ animationDelay: "0.05s" }}>
            <span className="border-brand-border text-foreground font-body mb-4 inline-flex items-center rounded-full border px-4 py-1.5 text-xs font-semibold tracking-widest uppercase sm:mb-6">
              New Arrivals
            </span>
          </div>

          <h1
            className="hero-rise font-display text-foreground text-[clamp(64px,10vw,130px)] leading-[0.9] font-black tracking-tight uppercase"
            style={{ animationDelay: "0.13s" }}
          >
            THE NEW
            <br />
            EVERYDAY
          </h1>

          <p
            className="hero-rise font-body text-muted-foreground mt-4 max-w-md text-base leading-relaxed sm:mt-6 lg:text-lg"
            style={{ animationDelay: "0.21s" }}
          >
            A considered collection of footwear and apparel for daily wear.
            Clean silhouettes, durable materials, and comfort that holds up from
            morning to night.
          </p>

          <div
            className="hero-rise mt-8 flex flex-col gap-4 sm:mt-10 sm:flex-row"
            style={{ animationDelay: "0.29s" }}
          >
            <a
              href="#featured"
              className="bg-brand-orange text-primary-foreground font-body hover:bg-brand-orange-glow inline-flex items-center justify-center rounded-full px-8 py-4 text-sm font-semibold tracking-wider uppercase transition-[transform,background-color] duration-150 ease-out active:scale-[0.98]"
            >
              Shop Now
            </a>
            <a
              href="#categories"
              className="border-brand-border text-foreground font-body hover:border-brand-orange hover:text-brand-orange inline-flex items-center justify-center rounded-full border px-8 py-4 text-sm font-semibold tracking-wider uppercase transition-colors duration-150"
            >
              Shop by Category
            </a>
          </div>
        </div>

        <div className="relative order-1 flex items-center justify-center lg:order-2">
          <div
            className="hero-rise relative z-10 w-full max-w-145 select-none"
            style={{ animationDelay: "0.15s" }}
          >
            <picture>
              <source
                media="(max-width: 768px)"
                srcSet="/hero-sneaker-mobile.webp"
              />
              <img
                src="/hero-sneaker.webp"
                alt="EZ Shop new season sneaker"
                width={1024}
                height={1024}
                loading="eager"
                fetchPriority="high"
                decoding="async"
                className="h-auto w-full object-contain select-none"
                draggable={false}
              />
            </picture>
          </div>
        </div>
      </div>
    </section>
  );
}
