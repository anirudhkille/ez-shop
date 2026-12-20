import { Footprints, Layers, Ruler, Shield } from "lucide-react";

import brandStory from "@/assets/brand-story.webp";

import { Fade } from "@/shared/components/fade";
import { Image } from "@/shared/components/ui/img";

const pillars = [
  {
    icon: Ruler,
    title: "Considered design",
    desc: "Clean silhouettes and neutral tones that work together.",
  },
  {
    icon: Footprints,
    title: "Everyday comfort",
    desc: "Shoes and apparel made to be worn all day, not saved for later.",
  },
  {
    icon: Shield,
    title: "Built to last",
    desc: "Durable materials and construction you can rely on.",
  },
  {
    icon: Layers,
    title: "A focused range",
    desc: "Fewer, better pieces instead of endless choice.",
  },
];

export function BrandStory() {
  return (
    <section className="overflow-hidden py-6 sm:py-8 lg:py-16">
      <div className="mx-auto max-w-350 px-6 lg:px-10">
        <div className="grid grid-cols-1 items-center gap-10 sm:gap-12 lg:grid-cols-2 lg:gap-16">
          <Fade direction="left" className="relative">
            <div
              className="border-brand-border relative overflow-hidden rounded-3xl border"
              style={{ aspectRatio: "4/3" }}
            >
              <Image
                src={brandStory}
                alt="EZ Shop footwear and apparel"
                className="h-full w-full object-cover"
              />
            </div>
          </Fade>

          <Fade direction="right">
            <span className="font-body text-muted-foreground text-xs font-semibold tracking-widest uppercase">
              Our Story
            </span>
            <h2 className="font-display text-foreground mt-2 text-4xl leading-[0.95] font-black uppercase sm:text-5xl lg:text-6xl">
              BUILT FOR
              <br />
              THE EVERYDAY
            </h2>

            <p className="font-body text-muted-foreground mt-4 max-w-lg text-base leading-relaxed sm:mt-6">
              EZ Shop is a footwear and apparel store built around a simple
              idea: well-made essentials, without the noise.
            </p>

            <p className="font-body text-muted-foreground mt-3 max-w-lg text-base leading-relaxed sm:mt-4">
              No seasonal gimmicks. Just a considered selection of shoes and
              clothing for work, weekends, and everything between.
            </p>

            <div className="mt-8 grid grid-cols-2 gap-3 sm:mt-10 sm:gap-4">
              {pillars.map((pillar) => (
                <Fade
                  key={pillar.title}
                  className="flex items-start gap-2.5 sm:gap-3"
                >
                  <div className="bg-muted text-foreground flex h-8 w-8 shrink-0 items-center justify-center rounded-xl sm:h-10 sm:w-10">
                    <pillar.icon size={18} />
                  </div>
                  <div>
                    <h3 className="font-display text-foreground text-sm font-bold sm:text-base">
                      {pillar.title}
                    </h3>
                    <p className="font-body text-muted-foreground mt-0.5 text-xs leading-relaxed">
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
