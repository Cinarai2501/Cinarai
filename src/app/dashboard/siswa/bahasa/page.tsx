'use client';

import Link from 'next/link';
import { useState } from 'react';
import DashboardPage from '@/components/dashboard/DashboardPage';
import SoftCard from '@/components/ui/SoftCard';
import { useAppLanguage, type AppLanguage } from '@/context/LanguageContext';

export default function StudentLanguageSettingsPage() {
  const { language, setLanguage, t } = useAppLanguage();
  const [saveError, setSaveError] = useState(false);
  const [hasSelectedLanguage, setHasSelectedLanguage] = useState(false);

  const chooseLanguage = (nextLanguage: AppLanguage) => {
    try {
      setLanguage(nextLanguage);
      setSaveError(false);
      setHasSelectedLanguage(true);
    } catch (error) {
      console.error('[StudentLanguageSettings] failed to save language', error);
      setSaveError(true);
    }
  };

  return (
    <DashboardPage
      title={t('language.title')}
      subtitle={t('language.subtitle')}
      gradientFrom="#0F766E"
      gradientTo="#14B8A6"
      rightContent={
        <div className="grid h-[60px] w-[60px] shrink-0 place-items-center rounded-[18px] bg-white/20 text-3xl text-white" aria-hidden="true">
          🌐
        </div>
      }
      headerAction={
        <Link
          href="/dashboard/siswa/profil"
          className="inline-flex min-h-9 items-center gap-2 rounded-full px-2 text-sm font-bold text-white transition hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <span aria-hidden="true">←</span>
          {t('common.back')}
        </Link>
      }
      contentClassName="pt-4 sm:pt-5"
    >
      <section className="space-y-4 pb-4" role="radiogroup" aria-label={t('language.title')}>
        {(['id', 'en'] as const).map((option) => {
          const selected = language === option;
          const label = option === 'id' ? t('language.indonesian') : t('language.english');
          const nativeLabel = option === 'id' ? 'Bahasa Indonesia' : 'English';
          return (
            <SoftCard key={option} className="rounded-[24px] p-2">
              <button
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => chooseLanguage(option)}
                className={`flex min-h-[76px] w-full items-center justify-between gap-4 rounded-[18px] px-4 py-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] ${
                  selected ? 'bg-[#F0FDFA] ring-1 ring-[#5EEAD4]' : 'hover:bg-slate-50'
                }`}
              >
                <span>
                  <span className="block text-[15px] font-extrabold text-[#1E293B]">{label}</span>
                  <span className="mt-1 block text-[13px] font-medium text-[#64748B]">{nativeLabel}</span>
                  {option === 'id' && <span className="mt-1 block text-[11px] font-bold text-[#0D9488]">{t('language.default')}</span>}
                  {selected && <span className="mt-1 block text-[11px] font-bold text-[#0D9488]">{t('language.active')}</span>}
                </span>
                <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 ${selected ? 'border-[#0F766E] bg-[#0F766E]' : 'border-slate-300 bg-white'}`}>
                  {selected && <span className="h-2 w-2 rounded-full bg-white" />}
                </span>
              </button>
            </SoftCard>
          );
        })}
        <p role="status" className="min-h-5 px-1 text-sm font-semibold text-[#0F766E]">
          {saveError ? t('language.saveError') : hasSelectedLanguage ? t('language.applied') : ''}
        </p>
      </section>
    </DashboardPage>
  );
}
