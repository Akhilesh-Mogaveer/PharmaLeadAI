import React, { useState } from 'react';
import { EnterpriseNavbar } from '@/components/home/EnterpriseNavbar';
import { HeroSection } from '@/components/home/HeroSection';
import { EnterpriseLoginModal } from '@/components/home/EnterpriseLoginModal';

export const HomePage: React.FC = () => {
  const [loginModalOpen, setLoginModalOpen] = useState(false);

  return (
    <div className="min-h-screen bg-white dark:bg-navy-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans selection:bg-teal-500 selection:text-white">
      <EnterpriseNavbar onOpenLogin={() => setLoginModalOpen(true)} />

      <main className="flex-1">
        <HeroSection onOpenLogin={() => setLoginModalOpen(true)} />
      </main>

      <EnterpriseLoginModal open={loginModalOpen} onClose={() => setLoginModalOpen(false)} />
    </div>
  );
};
