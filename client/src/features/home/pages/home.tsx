import { lazy, Suspense } from "react";

import { Deferred } from "@/shared/components/deferred";

import { BestSellers } from "../components/bestseller";
import { BrandStory } from "../components/brand-story";
import { CategoriesSection } from "../components/categories";
import { FeaturedProducts } from "../components/featured-products";
import { HeroSection as HomeHero } from "../components/home-hero";
import { PromoBanner } from "../components/promo-banner";

const Newsletter = lazy(async () => {
  const { Newsletter: Section } = await import("../components/newsletter");

  return { default: Section };
});

export default function Home() {
  return (
    <>
      <HomeHero />
      <CategoriesSection />
      <FeaturedProducts />
      <PromoBanner />
      <BestSellers />
      <BrandStory />
      <Deferred minHeight={520}>
        <Suspense fallback={<div className="min-h-[520px]" />}>
          <Newsletter />
        </Suspense>
      </Deferred>
    </>
  );
}
