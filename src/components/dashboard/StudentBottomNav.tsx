'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAppLanguage } from '@/context/LanguageContext';

function TabIcon({ type, active }: { type: string; active: boolean }) {
  const stroke = active ? 'stroke-white' : 'stroke-[#6B7280]';
  switch (type) {
    case 'home':
      return (
        <svg viewBox="0 0 24 24" className="h-[28px] w-[28px]" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path className={stroke} d="M3 12l9-8 9 8v8a2 2 0 0 1-2 2h-4v-6H9v6H5a2 2 0 0 1-2-2z" />
        </svg>
      );
    case 'book':
      return (
        <svg viewBox="0 0 24 24" className="h-[28px] w-[28px]" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path className={stroke} d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path className={stroke} d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v18H6.5A2.5 2.5 0 0 1 4 17.5v-13z" />
        </svg>
      );
    case 'chat':
      return (
        <svg viewBox="0 0 24 24" className="h-[28px] w-[28px]" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path className={stroke} d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      );
    case 'quiz':
      return (
        <svg viewBox="0 0 24 24" className="h-[28px] w-[28px]" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path className={stroke} d="M4 6h16M4 12h10M4 18h10" />
          <path className={stroke} d="M18 8l3 3-3 3" />
        </svg>
      );
    case 'user':
      return (
        <svg viewBox="0 0 24 24" className="h-[28px] w-[28px]" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path className={stroke} d="M20 21v-2a4 4 0 0 0-3-3.87" />
          <path className={stroke} d="M4 21v-2a4 4 0 0 1 3-3.87" />
          <path className={stroke} d="M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0z" />
        </svg>
      );
    default:
      return null;
  }
}

export default function StudentBottomNav() {
  const pathname = usePathname() ?? '';
  const { t } = useAppLanguage();
  const tabs = [
    { href: '/dashboard/siswa/home', label: t('nav.home'), icon: 'home' },
    { href: '/dashboard/siswa/komik', label: t('nav.comics'), icon: 'book' },
    { href: '/dashboard/siswa/ai-tutor', label: t('nav.aiTutor'), icon: 'chat' },
    { href: '/dashboard/siswa/kuis', label: t('nav.quiz'), icon: 'quiz' },
    { href: '/dashboard/siswa/profil', label: t('nav.profile'), icon: 'user' },
  ];

  return (
    <nav
      aria-label={t('nav.label')}
      className="fixed inset-x-0 bottom-0 z-50 px-[clamp(14px,4vw,20px)]"
      style={{ paddingBottom: 'max(10px, env(safe-area-inset-bottom))' }}
    >
      <div
        className="mx-auto flex h-[68px] max-w-[440px] items-center justify-between rounded-[22px] border border-slate-100/80 px-[8px] py-[5px]"
        style={{
          background: 'rgba(255,255,255,0.96)',
          backdropFilter: 'blur(18px)',
          WebkitBackdropFilter: 'blur(18px)',
          boxShadow: '0 -10px 28px rgba(37, 99, 235, 0.08)',
        }}
      >
        {tabs.map((tab) => {
          const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
          const isKomik = tab.href.includes('/komik');
          const isKuis = tab.href.includes('/kuis');
          const isProfil = tab.href.includes('/profil');
          const isAiTutor = tab.href.includes('/ai-tutor');
          
          let activeBg = 'linear-gradient(135deg, #1D93FF 0%, #0F5FB5 100%)';
          let activeShadow = '0 4px 14px rgba(29,147,255,0.40)';
          let activeColor = '#1D93FF';

          if (isKomik) {
            activeBg = 'linear-gradient(135deg, #0DBF7E 0%, #0AA86E 100%)';
            activeShadow = '0 4px 14px rgba(13,191,126,0.40)';
            activeColor = '#0DBF7E';
          } else if (isKuis) {
            activeBg = 'linear-gradient(135deg, #FF6B00 0%, #FF8800 100%)';
            activeShadow = '0 4px 14px rgba(255,107,0,0.40)';
            activeColor = '#FF6B00';
          } else if (isProfil) {
            activeBg = 'linear-gradient(135deg, #0F766E 0%, #14B8A6 100%)';
            activeShadow = '0 4px 14px rgba(15,118,110,0.40)';
            activeColor = '#0F766E';
          } else if (isAiTutor) {
            activeBg = 'linear-gradient(135deg, #4F46E5 0%, #6D5DF6 100%)';
            activeShadow = '0 4px 14px rgba(79,70,229,0.40)';
            activeColor = '#4F46E5';
          }

          return (
            <Link
              key={tab.href}
              href={tab.href}
              className="flex flex-1 flex-col items-center justify-center gap-[3px] text-center"
            >
              <span
                  className="grid h-[40px] w-[40px] place-items-center rounded-[13px] transition-all duration-200 active:scale-90"
                style={
                  active
                    ? {
                        background: activeBg,
                        boxShadow: activeShadow,
                        transform: 'scale(1.05)',
                      }
                    : {}
                }
              >
                <TabIcon type={tab.icon} active={active} />
              </span>
              <span
                className="text-[10px] leading-none transition-all duration-200"
                style={{ fontWeight: active ? 600 : 500, color: active ? activeColor : '#6B7280' }}
              >
                {tab.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
