import { Zap } from "lucide-react";

const HERO_STATS = [
  { value: "200+", label: "Styles" },
  { value: "50K+", label: "Happy Runners" },
  { value: "4.9★", label: "Avg. Rating" },
];

function HeroStats() {
  return (
    <div
      className="hero-rise mt-8 flex gap-8 sm:mt-10 sm:gap-10 lg:mt-14"
      style={{ animationDelay: "0.37s" }}
    >
      {HERO_STATS.map((stat) => (
        <div key={stat.label}>
          <div className="font-display text-foreground text-2xl font-bold sm:text-3xl">
            {stat.value}
          </div>
          <div className="font-body text-muted-foreground mt-0.5 text-xs tracking-widest uppercase">
            {stat.label}
          </div>
        </div>
      ))}
    </div>
  );
}

export function HeroSection() {
  return (
    <section className="bg-background relative flex min-h-0 items-center overflow-hidden lg:min-h-screen">
      <div className="mx-auto grid w-full max-w-350 grid-cols-1 items-center gap-8 px-6 pt-20 pb-10 sm:gap-10 sm:pt-24 sm:pb-16 lg:grid-cols-2 lg:gap-12 lg:px-10">
        <div className="relative z-10 order-2 lg:order-1">
          <div className="hero-rise" style={{ animationDelay: "0.05s" }}>
            <span className="border-brand-border text-brand-orange font-body mb-4 inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-semibold tracking-widest uppercase sm:mb-6">
              New Collection 2026
            </span>
          </div>

          <h1
            className="hero-rise font-display text-foreground text-[clamp(64px,10vw,130px)] leading-[0.9] font-black tracking-tight uppercase"
            style={{ animationDelay: "0.13s" }}
          >
            RUN THE
            <br />
            <span className="text-gradient-orange">FUTURE</span>
          </h1>

          <p
            className="hero-rise font-body text-muted-foreground mt-4 max-w-md text-base leading-relaxed sm:mt-6 lg:text-lg"
            style={{ animationDelay: "0.21s" }}
          >
            Engineered for those who never stop. The new EZ Shop Pro series
            combines{" "}
            <span className="text-foreground font-medium">
              quantum-foam cushioning
            </span>{" "}
            with ultra-light carbon fiber plates — built for every step forward.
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
              Explore Collection
            </a>
          </div>

          <HeroStats />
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
                alt="EZ Shop Pro — Run the Future"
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

          <div className="bg-card border-brand-border absolute bottom-4 left-2 flex items-center gap-3 rounded-2xl border px-3 py-2 shadow-none sm:bottom-8 sm:left-4 sm:px-4 sm:py-3 lg:-left-4">
            <div className="bg-brand-orange/15 flex h-8 w-8 items-center justify-center rounded-xl sm:h-10 sm:w-10">
              <Zap size={16} className="text-brand-orange" />
            </div>
            <div>
              <div className="font-body text-muted-foreground text-xs">
                New Drop
              </div>
              <div className="font-display text-foreground text-sm font-bold">
                EZ Pro X1
              </div>
            </div>
          </div>

          <div className="bg-brand-orange absolute top-8 right-2 rounded-2xl px-3 py-2 shadow-none sm:top-12 sm:right-4 sm:px-4 sm:py-3 lg:-right-4">
            <div className="font-body text-primary-foreground/80 text-xs">
              Starting at
            </div>
            <div className="font-display text-primary-foreground text-lg font-bold sm:text-xl">
              ₹15,782
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
