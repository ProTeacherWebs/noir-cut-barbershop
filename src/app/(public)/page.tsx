import { Marquee } from "@/components/motion/Marquee";
import { AtmosphereBento } from "@/components/site/AtmosphereBento";
import { ContactsCtaSection } from "@/components/site/ContactsCtaSection";
import { HeroSection } from "@/components/site/HeroSection";
import { MastersShowcase } from "@/components/site/MastersShowcase";
import { ReviewsSlider } from "@/components/site/ReviewsSlider";
import { ServicesShowcase } from "@/components/site/ServicesShowcase";
import {
  BARBERS,
  FEATURED_SERVICES,
  PRIMARY_NEXT_SLOT,
  REVIEWS,
  SERVICES,
} from "@/data/mock-barbershop";

export default function HomePage() {
  return (
    <>
      <HeroSection nextSlot={PRIMARY_NEXT_SLOT} />
      <Marquee />
      <ServicesShowcase
        services={FEATURED_SERVICES}
        totalCount={SERVICES.length}
      />
      <MastersShowcase barbers={BARBERS} />
      <AtmosphereBento />
      <ReviewsSlider reviews={REVIEWS} />
      <ContactsCtaSection />
    </>
  );
}
