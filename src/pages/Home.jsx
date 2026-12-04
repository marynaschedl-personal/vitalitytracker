import { useState, useEffect } from "react";
import { apiClient } from "@/api/apiClient";
import { useNavigate, useLocation } from "react-router-dom";
import { LogOut, Settings, MessageCircle, X } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { useLanguage } from "@/lib/LanguageContext";
import MiniChart from "../components/ui/MiniChart";
import moment from "moment";
import { nutritionTotals } from "@/lib/nutrition";

// Format number to remove unnecessary decimals
const formatNumber = (num) => {
  if (typeof num !== 'number') return num;
  // Round to 1 decimal place, then remove trailing zeros
  const rounded = Math.round(num * 10) / 10;
  return Number.isInteger(rounded) ? Math.round(rounded) : rounded;
};


export default function Home() {
  const navigate = useNavigate();
  const location = useLocation();
  const { logout, user } = useAuth();
  const { t, lang } = useLanguage();
  const tr = (en, ru) => lang === "ru" ? ru : en;
  const [todayReport, setTodayReport] = useState(null);
  /** @typedef {{current: number, change: number, totalChange: number, goal: number, unit: string, history: number[]}} MeasurementSummary */
  const [measurements, setMeasurements] = useState(/** @type {Record<string, MeasurementSummary>} */ ({}));
  const [loading, setLoading] = useState(true);
  const [showLogoutMenu, setShowLogoutMenu] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [feedbackRating, setFeedbackRating] = useState(5);
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [feedbackSubmitted, setFeedbackSubmitted] = useState(false);

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  const handleFeedbackSubmit = async (e) => {
    e.preventDefault();
    if (!feedbackMessage.trim()) return;

    setFeedbackLoading(true);
    try {
      await apiClient.submitFeedback(feedbackMessage, feedbackRating);
      setFeedbackSubmitted(true);
      setFeedbackMessage("");
      setFeedbackRating(5);
      setTimeout(() => {
        setFeedbackSubmitted(false);
        setShowFeedback(false);
        setShowLogoutMenu(false);
      }, 2000);
    } catch (error) {
      console.error("Feedback error:", error);
      alert(t("feedback_error"));
    } finally {
      setFeedbackLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // Refresh data every time page becomes visible
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        loadData();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [location.pathname]);

  useEffect(() => {
    let timeoutId;
    let active = true;

    function scheduleDayEnd() {
      const now = moment();
      const date = now.format("YYYY-MM-DD");
      const nextDay = now.clone().add(1, "day").startOf("day");
      timeoutId = setTimeout(async () => {
        await submitDay(date);
        if (active) {
          loadData();
          scheduleDayEnd();
        }
      }, nextDay.diff(now));
    }

    scheduleDayEnd();
    return () => {
      active = false;
      clearTimeout(timeoutId);
    };
  }, [user.id]);

  async function submitDay(date) {
    const token = apiClient.getToken();
    if (!token) return;
    const nutritionKey = `nutrition_${user.id}_${date}`;
    const stepsKey = `steps_${user.id}_${date}`;
    try {
      const reports = await apiClient.entities.DailyReport.list();
      if (token !== apiClient.getToken()) return;
      const report = reports.find((entry) => moment(entry.date).format("YYYY-MM-DD") === date);
      const draft = localStorage.getItem(nutritionKey);
      if (!report && !draft) return;

      const updates = draft ? nutritionTotals(JSON.parse(draft)) : {};
      if (report) {
        await apiClient.entities.DailyReport.update(report.id, { ...updates, submitted: true });
      } else {
        await apiClient.entities.DailyReport.create({ date, ...updates, submitted: true });
      }
      localStorage.removeItem(nutritionKey);
      localStorage.removeItem(stepsKey);
    } catch (error) {
      console.error("Could not submit the daily report");
    }
  }

  async function loadData() {
    const today = moment().format("YYYY-MM-DD");

    // Load measurements for current user via API
    let allMeasurements = [];
    try {
      allMeasurements = await apiClient.entities.Measurement.list();
    } catch (error) {
      console.error('Error loading measurements:', error);
    }

    // Load daily reports via API
    let reports = [];
    try {
      const allReports = await apiClient.entities.DailyReport.list();
      reports = allReports.filter((r) => {
        // Convert date to YYYY-MM-DD format for comparison
        const reportDate = moment(r.date).format("YYYY-MM-DD");
        return reportDate === today;
      });
      {
        let todayReport = reports[0] || {};

        // Check for unsaved nutrition data in localStorage
        const nutritionKey = `nutrition_${user.id}_${today}`;
        const localNutrition = localStorage.getItem(nutritionKey);
        if (localNutrition) {
          todayReport = { ...todayReport, ...nutritionTotals(JSON.parse(localNutrition)) };
        }

        setTodayReport(todayReport);
      }
    } catch (error) {
      console.error('Error loading daily reports:', error);
    }

    const grouped = /** @type {Record<string, MeasurementSummary>} */ ({});
    ["weight", "shoulder", "chest", "waist", "hips", "thigh"].forEach((type) => {
      const items = allMeasurements
        .filter((m) => m.type === type)
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
      if (items.length > 0) {
        const latest = items[items.length - 1];
        const prev = items.length > 1 ? items[items.length - 2] : null;
        const first = items[0];
        grouped[type] = {
          current: Number(latest.value),
          change: prev ? Number(latest.value) - Number(prev.value) : 0,
          totalChange: Number(latest.value) - Number(first.value),
          goal: Number(latest.goal_value),
          unit: latest.unit || (type === "weight" ? "kg" : "cm"),
          history: items.map((i) => Number(i.value)),
        };
      }
    });
    setMeasurements(grouped);
    setLoading(false);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="w-8 h-8 border-4 border-muted border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  const report = todayReport || {};
  
  const caloriePercent = report.calories_goal ? Math.round((report.calories_consumed / report.calories_goal) * 100) : 0;
  const stepsPercent = report.steps_goal ? Math.round((report.steps / report.steps_goal) * 100) : 0;
  const exercisePercent = report.exercises_goal ? Math.round((report.exercises_done / report.exercises_goal) * 100) : 0;

  
  const typeLabels = {
    weight: t('home_current_weight'),
    chest: t('home_chest_label'),
    waist: t('home_waist_label'),
    shoulder: t('home_shoulder_label'),
    hips: t('home_hip_label'),
    thigh: t('home_thigh_label'),
  };

  return (
    <div className="min-h-screen bg-[#f7f6f0] px-4 py-6 text-[#23372d] sm:px-6">
      <div className="mx-auto max-w-5xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-serif text-3xl">{tr("Today", "Сегодня")}</h1>
          <p className="mt-1 text-sm text-[#52655a]">{new Intl.DateTimeFormat(lang === "ru" ? "ru-RU" : "en-GB",{weekday:"long",day:"numeric",month:"long"}).format(new Date())}</p>
        </div>
        <div className="relative">
          <button
            onClick={() => setShowLogoutMenu(!showLogoutMenu)}
            className="w-10 h-10 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-bold active:scale-[0.95] transition-transform"
          >
            {user?.email?.[0]?.toUpperCase() || 'U'}
          </button>
          {showLogoutMenu && (
            <div className="absolute right-0 mt-2 bg-card border border-border rounded-lg shadow-lg z-50 min-w-40">
              <div className="px-4 py-3 border-b border-border">
                <p className="text-xs text-muted-foreground truncate">{user?.email || ''}</p>
              </div>
              <button
                onClick={() => {
                  navigate("/settings");
                  setShowLogoutMenu(false);
                }}
                className="w-full px-4 py-2 flex items-center gap-2 text-foreground hover:bg-primary/10 rounded-t-lg text-sm"
              >
                <Settings className="w-4 h-4" />
                {t('home_settings')}
              </button>
              <button
                onClick={() => setShowFeedback(true)}
                className="w-full px-4 py-2 flex items-center gap-2 text-foreground hover:bg-primary/10 text-sm border-t border-border"
              >
                <MessageCircle className="w-4 h-4" />
                {t('home_feedback')}
              </button>
              <button
                onClick={handleLogout}
                className="w-full px-4 py-2 flex items-center gap-2 text-destructive hover:bg-destructive/10 rounded-b-lg text-sm border-t border-border"
              >
                <LogOut className="w-4 h-4" />
                {t('home_logout')}
              </button>
            </div>
          )}
        </div>
      </div>

      <section className="rounded-2xl bg-[#fffefa] p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-2xl">{tr("Nutrition","Питание")}</h2>
          <button type="button" onClick={()=>navigate("/racion")} className="rounded-full bg-[#294d3a] px-5 py-2.5 text-sm font-semibold text-white">{tr("+ Log food","+ Добавить продукт")}</button>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-4">
          <div><p className="text-sm text-[#52655a]">{t("home_calories")}</p><p className="mt-1 text-3xl font-semibold tabular-nums">{formatNumber(report.calories_consumed || 0)} <span className="text-sm font-normal">kcal</span></p></div>
          <div><p className="text-sm text-[#52655a]">{t("racion_protein")}</p><p className="mt-1 text-3xl font-semibold tabular-nums">{formatNumber(report.protein_consumed || 0)} <span className="text-sm font-normal">g</span></p></div>
        </div>
        {Number(report.calories_goal)>0 && <div className="mt-5"><div className="flex justify-between gap-2 text-xs text-[#52655a]"><span>{tr("Recorded energy target","Сохранённая цель")}</span><span>{formatNumber(report.calories_goal)} kcal</span></div><div className="mt-2 h-2 rounded-full bg-[#e1e5dc]"><div className="h-full rounded-full bg-[#719378]" style={{width:Math.max(0,Math.min(100,caloriePercent||0))+"%"}}/></div></div>}
        <button type="button" onClick={()=>navigate("/racion")} className="mt-5 text-sm font-medium underline underline-offset-4">{tr("View food groups and daily log","Группы продуктов и дневник")}</button>
      </section>
      <section className="mt-7">
        <h2 className="mb-2 font-serif text-2xl">{tr("Movement","Активность")}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {[{label:t("home_steps_today"),value:report.steps||0,goal:report.steps_goal,percent:stepsPercent,route:"/steps"},{label:t("home_trainings"),value:report.exercises_done||0,goal:report.exercises_goal,percent:exercisePercent,route:"/exercises"}].map(item=><button type="button" key={item.route} onClick={()=>navigate(item.route)} className="rounded-xl border border-[#dce4d9] bg-[#fffefa] p-4 text-left hover:bg-[#edf0e8]"><div className="flex justify-between text-sm text-[#52655a]"><span>{item.label}</span><span>→</span></div><p className="mt-2 text-3xl font-semibold tabular-nums">{formatNumber(item.value)}</p>{Number(item.goal)>0&&<><p className="mt-1 text-xs text-[#52655a]">{tr("Goal","Цель")}: {formatNumber(item.goal)}</p><div className="mt-3 h-1.5 rounded-full bg-[#e1e5dc]"><div className="h-full rounded-full bg-[#719378]" style={{width:Math.max(0,Math.min(100,item.percent||0))+"%"}}/></div></>}</button>)}
        </div>
      </section>
      <section className="mt-7 pb-6">
        <div className="flex items-center justify-between gap-2"><h2 className="font-serif text-2xl">{tr("Personal progress","Личный прогресс")}</h2><button type="button" className="text-sm underline" onClick={()=>navigate("/measurements")}>{tr("Measurements","Измерения")}</button></div>
        <div className="mt-3 border-t border-[#cbd6c9]">
          {Object.keys(measurements).length===0 && <p className="py-4 text-sm text-[#52655a]">{t("home_empty_state_desc")}</p>}
          {["weight","chest","waist","shoulder","hips","thigh"].map(type=>{const m=measurements[type];if(!m)return null;return <button key={type} type="button" onClick={()=>navigate("/measurements/"+type)} className="flex w-full items-center justify-between gap-3 border-b border-[#cbd6c9] py-4 text-left"><div className="min-w-0"><p className="text-sm text-[#52655a]">{typeLabels[type]}</p><p className="mt-1 text-2xl font-semibold tabular-nums">{formatNumber(m.current)} <span className="text-sm font-normal">{m.unit}</span></p>{m.change!==0&&<p className="text-xs text-[#52655a]">{m.change>0?"+":""}{formatNumber(m.change)} {m.unit} {tr("since last entry","с прошлого измерения")}</p>}</div><MiniChart data={m.history}/></button>})}
        </div>
      </section>
      </div>

      {/* Feedback Modal */}
      {showFeedback && (
        <div className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center z-50 p-4">
          <div className="bg-card border border-border rounded-lg shadow-lg max-w-md w-full max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-border sticky top-0 bg-card">
              <h2 className="text-lg font-bold">{t('feedback_modal_heading')}</h2>
              <button
                onClick={() => setShowFeedback(false)}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content */}
            <div className="p-4">
              {feedbackSubmitted ? (
                <div className="text-center py-8">
                  <div className="text-4xl mb-2">✓</div>
                  <p className="text-foreground font-medium">{t('feedback_success')}</p>
                  <p className="text-sm text-muted-foreground mt-1">{t('feedback_success_subtext')}</p>
                </div>
              ) : (
                <form onSubmit={handleFeedbackSubmit} className="space-y-4">
                  {/* Rating */}
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-2">{t('feedback_satisfaction')}</label>
                    <div className="flex gap-2">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setFeedbackRating(star)}
                          className={`text-2xl transition-transform ${
                            star <= feedbackRating ? 'text-yellow-400' : 'text-muted-foreground'
                          } hover:scale-110`}
                        >
                          ★
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Message */}
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-2">{t('feedback_label')}</label>
                    <textarea
                      value={feedbackMessage}
                      onChange={(e) => setFeedbackMessage(e.target.value)}
                      placeholder={t('feedback_placeholder')}
                      className="w-full px-3 py-2 bg-background border border-border rounded-lg text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary resize-none"
                      rows={4}
                    />
                  </div>

                  {/* Buttons */}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setShowFeedback(false)}
                      className="flex-1 px-4 py-2 border border-border rounded-lg text-foreground hover:bg-muted transition-colors"
                    >
                      {t('cancel')}
                    </button>
                    <button
                      type="submit"
                      disabled={feedbackLoading || !feedbackMessage.trim()}
                      className="flex-1 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      {feedbackLoading ? t('feedback_sending') : t('feedback_button')}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
