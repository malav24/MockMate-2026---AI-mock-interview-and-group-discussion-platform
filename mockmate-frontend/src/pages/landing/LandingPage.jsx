import HeroSection from '@/features/landing/HeroSection';
import JourneySection from '@/features/landing/JourneySection';
import ModesSection from '@/features/landing/ModesSection';
import BenefitsSection from '@/features/landing/BenefitsSection';
import PreviewSection from '@/features/landing/PreviewSection';
import { useDocumentTitle } from '@/hooks/useEnvironment';

/**
 * Landing page. Each section is its own component in features/landing,
 * so this file simply lists them in order.
 */
export default function LandingPage() {
  useDocumentTitle(null);
  return (
    <>
      <HeroSection />
      <JourneySection />
      <ModesSection />
      <BenefitsSection />
      <PreviewSection />
    </>
  );
}
