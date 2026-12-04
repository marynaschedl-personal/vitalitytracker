import { useNavigate } from 'react-router-dom';
import { useLanguage } from '@/lib/LanguageContext';
import FeedbackButton from '@/components/FeedbackButton';
import { Salad, Footprints, Ruler, ArrowRight, Leaf } from 'lucide-react';

const pilotEnabled = import.meta.env.VITE_PILOT_CHECKOUT_ENABLED === 'true';
const copy = {
  en: { headline: 'Know what you eat. Build your own balance.', intro: 'Log food in seconds, see your daily food groups, and follow your nutrition and activity in one simple place.', preview: 'Illustrative dashboard', today: 'Today', food: 'Nutrition', steps: 'Steps', movement: 'Movement', progress: 'Your progress', example: 'Example data, not a recommendation.', features: 'Make the everyday easier.', action: 'Create an account', pilot: 'Explore the test pilot', test: 'Test pilot · €19 simulated payment. No real money is collected.', close: 'Small steps. Your own pace.', login: 'Sign in', language: 'Language' },
  ru: { headline: 'Знайте, что едите. Найдите свой баланс.', intro: 'Быстро записывайте продукты, следите за группами питания и активностью в одном месте.', preview: 'Пример интерфейса', today: 'Сегодня', food: 'Питание', steps: 'Шаги', movement: 'Движение', progress: 'Ваш прогресс', example: 'Пример данных, не рекомендация.', features: 'Упростите каждый день.', action: 'Создать аккаунт', pilot: 'Открыть тестовую версию', test: 'Тестовая версия · имитация платежа €19. Реальные деньги не списываются.', close: 'Маленькие шаги. Ваш темп.', login: 'Войти', language: 'Язык' }
};

export default function Landing() {
  const navigate = useNavigate();
  const { lang, setLang, t } = useLanguage();
  const c = copy[lang] || copy.en;
  const action = () => navigate(pilotEnabled ? '/pilot' : '/register');
  const label = pilotEnabled ? c.pilot : c.action;
  return (
    <div className="min-h-screen bg-[#f7f6f0] text-[#23372d]">
      <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-5 sm:px-8">
        <a href="/" className="flex items-center gap-2 text-lg font-semibold tracking-tight"><Leaf size={22} aria-hidden="true" /> Vitality Tracker</a>
        <div className="flex items-center gap-3">
          <select aria-label={c.language} value={lang} onChange={e => setLang(e.target.value)} className="rounded-md border border-[#b8c5b9] bg-transparent px-2 py-2 text-sm"><option value="en">English</option><option value="ru">Русский</option></select>
          <button onClick={() => navigate('/login')} className="rounded-full border border-[#46634e] px-4 py-2 text-sm font-medium hover:bg-[#e2e8dd]">{c.login}</button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 sm:px-8">
        <section className="grid items-center gap-10 py-12 md:grid-cols-2 md:gap-16 md:py-24">
          <div>
            <h1 className="font-serif text-5xl leading-[1.08] tracking-tight sm:text-6xl">{c.headline}</h1>
            <p className="mt-6 max-w-md text-lg leading-relaxed text-[#52655a]">{c.intro}</p>
            <button onClick={action} className="mt-8 inline-flex min-h-12 items-center gap-3 rounded-full bg-[#294d3a] px-6 py-3 font-semibold text-white hover:bg-[#183b2a]">{label}<ArrowRight size={18} aria-hidden="true"/></button>
            {pilotEnabled && <p className="mt-3 text-sm text-[#52655a]">{c.test}</p>}
          </div>
          <div className="rounded-[2rem] bg-[#dfe8db] p-5 sm:p-9">
            <p className="mb-4 text-xs font-medium uppercase tracking-widest text-[#52655a]">{c.preview}</p>
            <div className="rounded-[1.5rem] bg-[#fffefa] p-6 shadow-sm sm:p-8">
              <h2 className="font-serif text-3xl">{c.today}</h2>
              <div className="mt-7 flex items-center justify-between gap-4 border-b border-[#dfe5dc] pb-5"><div><p className="text-sm text-[#52655a]">{c.food}</p><p className="mt-1 text-3xl font-semibold tabular-nums">1,640 <span className="text-sm font-normal">kcal</span></p></div><Salad size={28} aria-hidden="true" /></div>
              <div className="flex items-center justify-between gap-4 border-b border-[#dfe5dc] py-5"><div><p className="text-sm text-[#52655a]">{c.steps}</p><p className="mt-1 text-3xl font-semibold tabular-nums">6,420</p></div><Footprints size={28} aria-hidden="true"/></div>
              <p className="mt-5 text-sm font-medium">{lang==="ru"?"Группы продуктов":"Food groups"}</p>
              <div className="mt-3 space-y-3">{[["Protein","Белки",75],["Vegetables","Овощи",60],["Carbohydrates","Углеводы",85],["Fruit","Фрукты",45]].map(([en,ru,p])=><div key={en}><div className="flex justify-between gap-2 text-xs"><span>{lang==="ru"?ru:en}</span><span>{p}%</span></div><div className="mt-1 h-1.5 rounded-full bg-[#e1e5dc]"><div className="h-full rounded-full bg-[#719378]" style={{width:p+"%"}}/></div></div>)}</div>
              <p className="mt-4 text-xs text-[#52655a]">{c.example}</p>
            </div>
          </div>
        </section>
        <section className="border-t border-[#cbd6c9] py-12 sm:py-16">
          <h2 className="font-serif text-4xl tracking-tight">{c.features}</h2>
          <div className="mt-8 grid gap-8 md:grid-cols-3">
            {[[Salad,'nutrition'],[Footprints,'steps'],[Ruler,'measurements']].map(([Icon,key])=><article key={key} className="border-t border-[#cbd6c9] pt-5"><Icon size={28} aria-hidden="true"/><h3 className="mt-4 text-xl font-semibold">{t('landing_feature_'+key+'_title')}</h3><p className="mt-2 leading-relaxed text-[#52655a]">{t('landing_feature_'+key+'_desc')}</p></article>)}
          </div>
        </section>
        <section className="mb-12 rounded-[2rem] bg-[#294d3a] px-6 py-10 text-[#fffefa] sm:px-12"><h2 className="font-serif text-4xl">{c.close}</h2><button onClick={action} className="mt-6 inline-flex min-h-12 items-center gap-3 rounded-full bg-[#fffefa] px-6 py-3 font-semibold text-[#294d3a]">{label}<ArrowRight size={18} aria-hidden="true"/></button>{pilotEnabled && <p className="mt-3 text-sm">{c.test}</p>}</section>
      </main>
      <footer className="mx-auto max-w-6xl border-t border-[#cbd6c9] px-5 py-6 text-sm text-[#52655a] sm:px-8">{t('landing_footer')}</footer>
      <FeedbackButton />
    </div>
  );
}
