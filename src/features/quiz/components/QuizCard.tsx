import type { QuizConfig } from '@/features/quiz/config/quizzes';
import { useAppLanguage } from '@/context/LanguageContext';
import QuizLauncher from './QuizLauncher';

type QuizCardProps = {
  quiz: QuizConfig;
};

export default function QuizCard({ quiz }: QuizCardProps) {
  const { language, t } = useAppLanguage();
  const status = {
    label: quiz.status === 'available' ? t('quiz.available') : quiz.status === 'not_configured' ? t('quiz.notConfigured') : t('quiz.pendingAudit'),
    button: quiz.status === 'available' ? t('quiz.start') : quiz.status === 'not_configured' ? t('quiz.comingSoon') : t('quiz.pendingAudit'),
    badgeClassName: quiz.status === 'available' ? 'bg-emerald-100 text-emerald-700' : quiz.status === 'not_configured' ? 'bg-amber-100 text-amber-700' : 'bg-orange-100 text-orange-700',
  };
  const englishQuizContent: Record<number, { title: string; description: string }> = {
    1: { title: 'Geometry Quiz', description: 'An interactive quiz about 3D shapes.' },
    2: { title: 'Symmetry Quiz', description: 'An interactive quiz about symmetry.' },
    3: { title: 'Comic 3 Quiz', description: '2D Shapes' },
    4: { title: 'Comic 4 Quiz', description: 'Adventure at the Red Bridge' },
    5: { title: 'Comic 5 Quiz', description: '2D Shapes at Sumenep Palace' },
    6: { title: 'Comic 6 Quiz', description: '3D Shapes at Al-Akbar Mosque, Surabaya' },
  };
  const content = language === 'en' ? englishQuizContent[quiz.comicId] : null;

  return (
    <article className="flex min-h-52 flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-6">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FFF1E8] text-2xl" aria-hidden="true">
              📝
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{language === 'en' ? 'Comic' : 'Komik'} {quiz.comicId}</p>
              <h2 className="break-words text-lg font-extrabold leading-tight text-slate-900">{content?.title ?? quiz.title}</h2>
            </div>
          </div>
          <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${status.badgeClassName}`}>
            {status.label}
          </span>
        </div>
        <p className="mt-4 text-sm text-slate-600">{content?.description ?? quiz.description}</p>
          {quiz.questionCount > 0 && <p className="mt-2 text-xs font-medium text-slate-400">{quiz.questionCount} {t('quiz.questions')}</p>}
        {quiz.platform && (
          <p className="mt-2 text-xs font-medium text-slate-400">
            {quiz.platform === 'wayground' ? 'Wayground' : 'QuizWhizzer'}
          </p>
        )}
      </div>

      <div className="mt-5">
        <QuizLauncher
          type={quiz.type}
          href={quiz.type === 'internal' ? `/dashboard/siswa/kuis/${quiz.id}` : undefined}
          quizUrl={quiz.quizUrl}
          disabled={quiz.status !== 'available'}
        >
          {status.button}
        </QuizLauncher>
      </div>
    </article>
  );
}
