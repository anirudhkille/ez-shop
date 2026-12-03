import { Award, Globe, Shield, Zap } from "lucide-react";

import brandStory from "@/assets/brand-story.webp";

import { Fade } from "@/shared/components/fade";
import { Image } from "@/shared/components/ui/img";

const pillars = [
  {
    icon: Zap,
    title: "Innovation",
    desc: "Pioneering quantum-foam and carbon-fiber tech for athletes who demand the best.",
  },
  {
    icon: Shield,
    title: "Durability",
    desc: "Engineered to last through 1,000+ miles without compromising performance.",
  },
  {
    icon: Award,
    title: "Excellence",
    desc: "Every pair crafted to the highest standards, tested by professional athletes.",
  },
  {
    icon: Globe,
    title: "Sustainability",
    desc: "30% recycled materials in every shoe. Running toward a greener planet.",
  },
];

export function BrandStory() {
  return (
    <section className="overflow-hidden py-6 sm:py-8 lg:py-16">
      <div className="mx-auto max-w-350 px-6 lg:px-10">
        <div className="grid grid-cols-1 items-center gap-10 sm:gap-12 lg:grid-cols-2 lg:gap-16">
          <Fade direction="left" className="relative">
            <div
              className="relative overflow-hidden rounded-3xl"
              style={{ aspectRatio: "4/3" }}
            >
              <Image
                src={brandStory}
                alt="EZ Shop brand story — craftsmanship"
                className="h-full w-full object-cover"
              />
              <div className="from-background/60 absolute inset-0 bg-linear-to-tr to-transparent" />
            </div>

            <div className="bg-card border-brand-border absolute -right-4 -bottom-6 rounded-2xl border p-4 shadow-none sm:p-5 lg:right-10">
              <div className="font-display text-brand-orange text-3xl font-black sm:text-4xl">
                50+
              </div>
              <div className="font-body text-muted-foreground mt-0.5 text-sm">
                Years of innovation
              </div>
              <div className="bg-brand-border mt-3 h-1 w-full rounded-full">
                <div className="bg-brand-orange h-full w-4/5 rounded-full" />
              </div>
            </div>

            <div className="bg-brand-orange absolute -top-4 -left-4 rounded-2xl p-3 shadow-none sm:p-4 lg:-left-8">
              <Award size={20} className="text-primary-foreground mb-1" />
              <div className="font-display text-primary-foreground text-sm font-bold">
                #1 Rated
              </div>
              <div className="font-body text-primary-foreground/80 text-[10px]">
                2025 Awards
              </div>
            </div>
          </Fade>

          <Fade direction="right">
            <span className="font-body text-brand-orange text-xs font-semibold tracking-widest uppercase">
              Our Story
            </span>
            <h2 className="font-display text-foreground mt-2 text-4xl leading-[0.95] font-black uppercase sm:text-5xl lg:text-6xl">
              BUILT FOR
              <br />
              <span className="text-gradient-orange">CHAMPIONS</span>
            </h2>

            <p className="font-body text-muted-foreground mt-4 max-w-lg text-base leading-relaxed sm:mt-6">
              For over five decades, EZ Shop has been at the intersection of
              performance science and design mastery. We don't just make shoes —
              we engineer the ground beneath the world's greatest athletes.
            </p>

            <p className="font-body text-muted-foreground mt-3 max-w-lg text-base leading-relaxed sm:mt-4">
              From marathon world records to stadium lights, our footwear has
              been part of history's greatest moments. Because when you lace up,{" "}
              <span className="text-foreground font-medium">
                you're wearing a legacy.
              </span>
            </p>

            <div className="mt-8 grid grid-cols-2 gap-3 sm:mt-10 sm:gap-4">
              {pillars.map((pillar) => (
                <Fade
                  delay={0.1}
                  key={pillar.title}
                  className="group flex items-start gap-2.5 sm:gap-3"
                >
                  <div className="bg-brand-orange/10 border-brand-orange/20 group-hover:bg-brand-orange/20 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border transition-colors duration-200 sm:h-10 sm:w-10">
                    <pillar.icon size={18} className="text-brand-orange" />
                  </div>
                  <div>
                    <h3 className="font-display text-foreground text-sm font-bold sm:text-base">
                      {pillar.title}
                    </h3>
                    <p className="font-body text-muted-foreground mt-0.5 text-[11px] leading-relaxed sm:text-xs">
                      {pillar.desc}
                    </p>
                  </div>
                </Fade>
              ))}
            </div>
          </Fade>
        </div>
      </div>
    </section>
  );
}
