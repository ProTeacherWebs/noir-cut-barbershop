import { Marquee } from "@/components/motion/Marquee";
import { AtmosphereBento } from "@/components/site/AtmosphereBento";
import { ContactsCtaSection } from "@/components/site/ContactsCtaSection";
import { HeroSection } from "@/components/site/HeroSection";
import { MastersShowcase } from "@/components/site/MastersShowcase";
import { ReviewsSlider } from "@/components/site/ReviewsSlider";
import { ServicesShowcase } from "@/components/site/ServicesShowcase";
import { getPublicHomeData } from "@/lib/public-data";

export const revalidate = 60;

export default async function HomePage() {
  const { featuredServices, totalServicesCount, barbers, reviews, nextSlot } =
    await getPublicHomeData();

  return (
    <>
      <HeroSection nextSlot={nextSlot} />
      <Marquee />
      <ServicesShowcase
        services={featuredServices}
        totalCount={totalServicesCount}
      />
      <MastersShowcase barbers={barbers} />
      <AtmosphereBento />
      <ReviewsSlider reviews={reviews} />
      <ContactsCtaSection />
    </>
  );
}
