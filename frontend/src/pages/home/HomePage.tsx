import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { EnterpriseNavbar } from '@/components/home/EnterpriseNavbar';
import { HeroSection } from '@/components/home/HeroSection';
import { EnterpriseLoginModal } from '@/components/home/EnterpriseLoginModal';
import { ToastContainer } from '@/components/feedback/ToastContainer';

export const HomePage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [loginModalOpen, setLoginModalOpen] = useState(() => searchParams.get('login') === '1');

  useEffect(() => {
    if (searchParams.get('login') === '1') {
      setLoginModalOpen(true);
    }
  }, [searchParams]);

  const handleClose = () => {
    setLoginModalOpen(false);
    if (searchParams.has('login')) {
      const next = new URLSearchParams(searchParams);
      next.delete('login');
      setSearchParams(next, { replace: true });
    }
  };

  return (
    <div className="min-h-screen bg-white dark:bg-navy-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans selection:bg-teal-500 selection:text-white">
      <EnterpriseNavbar onOpenLogin={() => setLoginModalOpen(true)} />

      <main className="flex-1">
        <HeroSection onOpenLogin={() => setLoginModalOpen(true)} />
      </main>

      <EnterpriseLoginModal open={loginModalOpen} onClose={handleClose} />
      <ToastContainer />
    </div>
  );
};
