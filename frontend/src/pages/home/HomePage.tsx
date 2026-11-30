import React, { useState } from 'react';
import { EnterpriseNavbar } from '@/components/home/EnterpriseNavbar';
import { HeroSection } from '@/components/home/HeroSection';
import { IndustryChallengesSection } from '@/components/home/IndustryChallengesSection';
import { OurSolutionSection } from '@/components/home/OurSolutionSection';
import { InteractivePlatformExplorer } from '@/components/home/InteractivePlatformExplorer';
import { PlatformOverviewSection } from '@/components/home/PlatformOverviewSection';
import { IntelligenceModulesSection } from '@/components/home/IntelligenceModulesSection';
import { AnimatedLifecycleSection } from '@/components/home/AnimatedLifecycleSection';
import { ProductPreviewSection } from '@/components/home/ProductPreviewSection';
import { IndustrySolutionsSection } from '@/components/home/IndustrySolutionsSection';
import { BusinessBenefitsSection } from '@/components/home/BusinessBenefitsSection';
import { WhyPharmaLeadSection } from '@/components/home/WhyPharmaLeadSection';
import { ResourceCenterSection } from '@/components/home/ResourceCenterSection';
import { FaqSection } from '@/components/home/FaqSection';
import { RequestDemoSection } from '@/components/home/RequestDemoSection';
import { FinalCtaSection } from '@/components/home/FinalCtaSection';
import { EnterpriseFooter } from '@/components/home/EnterpriseFooter';
import { EnterpriseLoginModal } from '@/components/home/EnterpriseLoginModal';
import { BackToTopButton } from '@/components/home/BackToTopButton';

export const HomePage: React.FC = () => {
  const [loginModalOpen, setLoginModalOpen] = useState(false);

  return (
    <div className="min-h-screen bg-white dark:bg-navy-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans selection:bg-teal-500 selection:text-white">
      {/* Sticky Corporate Navigation with Mega-Menus & Magnetic CTAs */}
      <EnterpriseNavbar onOpenLogin={() => setLoginModalOpen(true)} />

      {/* Main Content Sections */}
      <main className="flex-1">
        {/* 1. Hero Section (Aurora, Tilted Card, GradientText, StarBorder, CountUp) */}
        <HeroSection onOpenLogin={() => setLoginModalOpen(true)} />

        {/* 2. Industry Challenges (5 Commercial Realities with SpotlightCard) */}
        <IndustryChallengesSection />

        {/* 3. Our Solution (Grounded Commercial Architecture) */}
        <OurSolutionSection />

        {/* 4. Interactive Platform Explorer (Dynamic 4-Module Switcher & Live Simulation) */}
        <InteractivePlatformExplorer />

        {/* 5. Platform Architecture Overview (Unified Commercial Fabric) */}
        <PlatformOverviewSection />

        {/* 6. Four Core Intelligence Modules Deep Dive */}
        <IntelligenceModulesSection />

        {/* 7. Animated 7-Stage Lead Lifecycle (Interactive Step Progress) */}
        <AnimatedLifecycleSection />

        {/* 8. Realistic Application Dashboard Preview (Tabbed Real-Time UI) */}
        <ProductPreviewSection />

        {/* 9. Tailored Industry Solutions (Pharma, Hospitals, Diagnostics, Distributors) */}
        <IndustrySolutionsSection />

        {/* 10. Business Benefits & ROI (Visual Storytelling & Metrics) */}
        <BusinessBenefitsSection />

        {/* 11. Why PharmaLead AI (Enterprise Differentiators) */}
        <WhyPharmaLeadSection />

        {/* 12. Enterprise Resource Center (Whitepapers, Specs & API Contracts) */}
        <ResourceCenterSection />

        {/* 13. Searchable FAQ Accordion */}
        <FaqSection />

        {/* 14. Request Enterprise Demo Form (Validated with Prototype Disclaimer) */}
        <RequestDemoSection />

        {/* 15. Final High-Impact Closing CTA */}
        <FinalCtaSection onOpenLogin={() => setLoginModalOpen(true)} />
      </main>

      {/* Corporate Regulatory Footer */}
      <EnterpriseFooter />

      {/* Floating Back to Top Button with Circular Scroll Progress */}
      <BackToTopButton />

      {/* Persona SSO & Corporate Login Modal */}
      <EnterpriseLoginModal
        open={loginModalOpen}
        onClose={() => setLoginModalOpen(false)}
      />
    </div>
  );
};
