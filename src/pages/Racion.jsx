import { FOOD_DATA, calcKcal, calcProt } from '@/lib/nutrition';
import { useState, useEffect } from "react";
import { apiClient } from "@/api/apiClient";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/AuthContext";
import { useLanguage } from "@/lib/LanguageContext";



import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import toast from "react-hot-toast";
import moment from "moment";

const GROUPS = [
  ["B","Protein","Белки","#719378"], ["V","Vegetables","Овощи","#719378"],
  ["A","Carbohydrates","Углеводы","#c8a875"], ["E","Fruit","Фрукты","#c98e83"],
  ["G","Fats & condiments","Жиры и соусы","#9da779"], ["D","Dairy","Молочные продукты","#92a5ba"],
  ["N","Nuts","Орехи","#b5a080"], ["J","Other","Другое","#a2a2a2"]
];

export default function Racion() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t, lang } = useLanguage();
  const [consumed, setConsumed] = useState({}); // { foodId: grams }
  const [selected, setSelected] = useState(null); // food item
  const [sliderVal, setSliderVal] = useState(/** @type {number | ""} */ (0));
  const [todayReport, setTodayReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [active, setActive] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const ru = lang === "ru";
  const tr = (en, russian) => ru ? russian : en;

  // ── localStorage helpers ────────────────────────────────────────────────────
  function getDailyKey() {
    return `nutrition_${user.id}_${moment().format("YYYY-MM-DD")}`;
  }

  function loadFromLocalStorage() {
    const key = getDailyKey();
    const stored = localStorage.getItem(key);
    return stored ? JSON.parse(stored) : {};
  }

  function saveToLocalStorage(data) {
    const key = getDailyKey();
    localStorage.setItem(key, JSON.stringify(data));
  }


  useEffect(() => { loadData(); }, []);

  async function loadData() {
    const today = moment().format("YYYY-MM-DD");
    try {
      const reports = await apiClient.entities.DailyReport.list();
      const todayReport = reports.find((r) => moment(r.date).format("YYYY-MM-DD") === today);
      if (todayReport) {
        setTodayReport(todayReport);
      }
      // Load consumed from localStorage for today, or start fresh
      const storedConsumed = loadFromLocalStorage();
      setConsumed(storedConsumed);
    } catch (error) {
      console.error('Error loading daily report:', error);
    }
    setLoading(false);
  }

  const totalKcal = FOOD_DATA.reduce((sum, f) => sum + calcKcal(f, consumed[f.id] || 0), 0);
  const totalProt = FOOD_DATA.reduce((sum, f) => sum + calcProt(f, consumed[f.id] || 0), 0);
  const kcalGoal = Number(todayReport?.calories_goal) || 0;
  const referenceGrams = item => item.unit === "pcs" ? item.maxGrams * 60 : item.maxGrams;
  const categoryPercent = cat => Math.round(100 * FOOD_DATA.filter(f => f.cat === cat).reduce((sum,f) => sum + (consumed[f.id] || 0) / referenceGrams(f),0));
  const amount = Number(sliderVal);
  const valid = sliderVal !== "" && Number.isFinite(amount) && amount >= 0;
  const adjust = delta => setSliderVal(Math.max(0, (Number.isFinite(amount) ? amount : 0) + delta));
  function choose(item, edit = false) {
    setSelected(item); setIsEditing(edit);
    setSliderVal(edit ? consumed[item.id] || 0 : 0);
  }
  function logFood() {
    if (!selected || !valid || (!isEditing && amount === 0)) return;
    const updated = {...consumed, [selected.id]: (isEditing ? 0 : consumed[selected.id] || 0) + amount};
    saveToLocalStorage(updated); setConsumed(updated); setSelected(null); setSliderVal(0);
  }
  // ── Save ────────────────────────────────────────────────────────────────────
  async function saveToday() {
    setSaving(true);
    setSaveError(null);
    const today = moment().format("YYYY-MM-DD");

    try {
      // Fetch the latest report to preserve other fields
      const allReports = await apiClient.entities.DailyReport.list();
      const latestReport = allReports.find((r) => {
        const reportDate = moment(r.date).format("YYYY-MM-DD");
        return reportDate === today;
      });

      const meals = Object.entries(consumed)
        .filter(([id, g]) => g > 0 && FOOD_DATA.some(f => f.id === id))
        .map(([foodId, g]) => {
          const item = FOOD_DATA.find((f) => f.id === foodId);
          return {
            foodId,
            name: item.name,
            calories: calcKcal(item, g),
            protein: calcProt(item, g),
            consumed_grams: g,
            target_grams: item.maxGrams,
            category: item.cat,
          };
        });
      const cal = meals.reduce((s, m) => s + m.calories, 0);
      const prot = meals.reduce((s, m) => s + m.protein, 0);

      if (latestReport) {
        // Update existing with all preserved fields
        const updated = await apiClient.entities.DailyReport.update(latestReport.id, {
          date: today,
          calories_consumed: cal,
          protein_consumed: prot,
          meals_count: meals.length,
          steps: latestReport.steps || 0,
          exercises_done: latestReport.exercises_done || 0,
          submitted: latestReport.submitted || false,
        });
        setTodayReport(updated);
      } else {
        // Create new report
        const created = await apiClient.entities.DailyReport.create({
          date: today,
          calories_consumed: cal,
          protein_consumed: prot,
          meals_count: meals.length,
        });
        setTodayReport(created);
      }

      // Keep the full day draft so additional portions do not overwrite previous totals.
      setSaving(false);

      // Show success notification
      toast.success('Today\'s nutrition saved! 📊');
      return true;
    } catch (error) {
      console.error('Error saving nutrition data:', error);
      setSaveError(error.message || 'Failed to save nutrition data');
      setSaving(false);
      toast.error('Failed to save nutrition data');
      return false;
    }
  }


  if (loading) return <p className="p-6">{tr("Loading…","Загрузка…")}</p>;
  const foods = FOOD_DATA.filter(f => (active === "all" || f.cat === active) && t(f.nameKey).toLowerCase().includes(searchQuery.toLowerCase()));
  const openGroup = cat => { setActive(cat); setSelected(null); setSearchQuery(""); };
  return (
    <main className="min-h-screen bg-[#f7f6f0] px-4 py-6 text-[#23372d] sm:px-6">
      <div className="mx-auto max-w-5xl">
        <header className="mb-5 flex items-center justify-between gap-3">
          <h1 className="font-serif text-3xl">{tr("My nutrition","Моё питание")}</h1>
          <button type="button" onClick={()=>navigate("/")} className="text-sm underline">{tr("Dashboard","Главная")}</button>
        </header>
        <section className="mb-5 rounded-2xl bg-[#fffefa] p-4">
          <div className="flex flex-wrap items-baseline gap-x-8 gap-y-2">
            <div><p className="text-sm text-[#52655a]">{tr("Energy logged","Калории")}</p><p className="text-3xl font-semibold tabular-nums">{totalKcal} <span className="text-sm">kcal</span></p></div>
            <div><p className="text-sm text-[#52655a]">{tr("Protein","Белки")}</p><p className="text-2xl font-semibold tabular-nums">{totalProt.toFixed(1)} g</p></div>
            {kcalGoal>0 && <p className="text-sm">{tr("Recorded target","Сохранённая цель")}: {kcalGoal} kcal</p>}
          </div>
          <p className="mt-3 text-xs text-[#52655a]">{tr("Estimates from existing food catalogue; values and category references are not yet nutritionally validated.","Оценки из каталога; значения и порции ещё не проверены специалистом.")}</p>
        </section>
        <div className="grid items-start gap-4 md:grid-cols-2">
          <section aria-label={tr("Food groups","Группы продуктов")}>
            <h2 className="mb-2 font-semibold">{tr("Your food groups","Группы продуктов")}</h2>
            {GROUPS.map(([id,en,russian,color])=>{
              const p=categoryPercent(id);
              return <button type="button" key={id} aria-expanded={active===id} onClick={()=>openGroup(active===id?null:id)} className={`w-full rounded-lg px-2 py-2.5 text-left ${active===id?"bg-[#e2e9dd]":"hover:bg-[#eceee6]"}`}>
                <div className="flex items-center justify-between gap-2 text-sm"><span className="font-medium">{tr(en,russian)}</span><span className="tabular-nums text-[#52655a]">{p}% <span className="ml-2">{active===id?"−":"+"}</span></span></div>
                <div className="mt-1 h-1.5 rounded-full bg-[#e1e5dc]"><div className="h-full rounded-full" style={{width:Math.min(100,p)+"%",backgroundColor:color}}/></div>
              </button>;
            })}
            <button type="button" onClick={()=>openGroup("all")} className="mt-3 w-full rounded-full bg-[#294d3a] px-4 py-3 font-semibold text-white">{tr("+ Log food","+ Добавить продукт")}</button>
          </section>
          {active && <section className="rounded-2xl border border-[#dce4d9] bg-[#fffefa] p-3 sm:p-4" aria-label={tr("Food choices","Выбор продуктов")}>
            <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">{active==="all"?tr("All foods","Все продукты"):tr(GROUPS.find(g=>g[0]===active)[1],GROUPS.find(g=>g[0]===active)[2])}</h2><button type="button" onClick={()=>openGroup(null)} className="px-2 py-1 text-sm underline">{tr("Close","Закрыть")}</button></div>
            <Input aria-label={tr("Search foods","Поиск продуктов")} placeholder={tr("Search foods…","Поиск продуктов…")} value={searchQuery} onChange={e=>setSearchQuery(e.target.value)} className="mb-2 border-[#dce4d9] bg-[#fffefa] text-[#23372d]"/>
            <div className="max-h-80 overflow-y-auto">
              {foods.map(item=><div key={item.id} className={`flex items-center gap-2 border-b border-[#e5e8df] ${selected?.id===item.id?"bg-[#e2e9dd]":""}`}>
                <button type="button" onClick={()=>choose(item)} className="flex min-h-11 flex-1 items-center justify-between gap-2 px-2 text-left text-sm"><span>{t(item.nameKey)}</span><span className="shrink-0 tabular-nums text-[#52655a]">{consumed[item.id] || 0} g</span></button>
                <button type="button" onClick={()=>choose(item)} aria-label={tr("Add ","Добавить ")+t(item.nameKey)} className="min-h-11 min-w-11 text-lg">+</button>
              </div>)}
              {!foods.length && <p className="p-3 text-sm">{tr("No foods found","Ничего не найдено")}</p>}
            </div>
            {selected && <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between gap-2"><h3 className="text-sm font-semibold">{t(selected.nameKey)}</h3>{(consumed[selected.id]||0)>0 && <button type="button" className="text-xs underline" onClick={()=>choose(selected,true)}>{tr("Edit total","Изменить итог")}</button>}</div>
              <label htmlFor="food-grams" className="block text-xs text-[#52655a]">{isEditing?tr("Total grams today","Всего граммов сегодня"):tr("Add grams","Добавить граммы")}</label>
              <div className="flex items-center gap-2">
                <button type="button" className="min-h-11 min-w-11 rounded-lg border border-[#cbd6c9]" onClick={()=>adjust(-5)}>−</button>
                <Input id="food-grams" type="number" inputMode="decimal" min="0" step="any" value={sliderVal} onChange={e=>setSliderVal(e.target.value===""?"":Number(e.target.value))} className="min-w-0 flex-1 border-[#cbd6c9] bg-[#fffefa] text-center text-lg text-[#23372d]"/>
                <span>g</span><button type="button" className="min-h-11 min-w-11 rounded-lg border border-[#cbd6c9]" onClick={()=>adjust(5)}>+</button>
              </div>
              <div className="grid grid-cols-4 gap-1">{[-50,-10,10,50].map(d=><button type="button" key={d} onClick={()=>adjust(d)} className="min-h-10 rounded-md bg-[#e2e9dd] text-xs font-medium">{d>0?"+":""}{d} g</button>)}</div>
              <Slider aria-label={tr("Grams","Граммы")} min={0} max={Math.max(500,valid?amount:0)} step={1} value={[valid?amount:0]} onValueChange={([v])=>setSliderVal(v)} />
              <p className="text-xs tabular-nums text-[#52655a]">{valid?calcKcal(selected,amount):0} kcal · {valid?calcProt(selected,amount):0} g {tr("protein","белка")}</p>
              <button type="button" disabled={!valid||(!isEditing&&amount===0)} onClick={logFood} className="w-full rounded-full bg-[#294d3a] px-4 py-3 font-semibold text-white disabled:opacity-50">{isEditing?tr("Save total","Сохранить итог"):tr("Log","Добавить")+" "+(valid?amount:0)+" g"}</button>
            </div>}
          </section>}
        </div>
        {saveError && <p role="alert" className="mt-4 text-sm text-red-800">{saveError}</p>}
        <button type="button" disabled={saving} onClick={saveToday} className="mt-5 w-full rounded-full border border-[#294d3a] px-4 py-3 font-medium disabled:opacity-50">{saving?t("racion_saving"):tr("Save today","Сохранить день")}</button>
      </div>
    </main>
  );
}
