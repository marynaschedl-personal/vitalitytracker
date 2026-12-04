import { useState, useEffect } from "react";
import { apiClient } from "@/api/apiClient";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/AuthContext";
import { useLanguage } from "@/lib/LanguageContext";
import moment from "moment";

const number = n => Number(n).toLocaleString();
const dayKey = date => moment(date).format("YYYY-MM-DD");
const recorded = r => r && r.steps != null && r.steps !== "" && Number.isFinite(Number(r.steps)) && Number(r.steps)>=0;
export default function Steps(){
  const navigate=useNavigate();
  const {user}=useAuth();
  const {t,lang}=useLanguage();
  const tr=(en,ru)=>lang==="ru"?ru:en;
  const [reports,setReports]=useState([]);
  const [loading,setLoading]=useState(true);
  const [loadError,setLoadError]=useState(false);
  const [saving,setSaving]=useState(false);
  const [saveError,setSaveError]=useState("");
  const [stepsInput,setStepsInput]=useState("");
  const [saved,setSaved]=useState(false);
  const [period,setPeriod]=useState(7);
  const today=dayKey(new Date());
  async function loadData(){
    setLoading(true);setLoadError(false);
    try{
      const data=await apiClient.entities.DailyReport.list();
      if(!Array.isArray(data))throw new Error("Invalid reports");
      const map=new Map();
      for(const row of data){
        if(!row.date||!moment(row.date).isValid())continue;
        const key=dayKey(row.date), previous=map.get(key);
        if(!previous||new Date(row.updated_at||row.created_at||0)>new Date(previous.updated_at||previous.created_at||0))map.set(key,row);
      }
      const result=[...map.values()];
      setReports(result);
      const current=result.find(r=>dayKey(r.date)===today);
      setStepsInput(recorded(current)?String(current.steps):"");
    }catch{setLoadError(true);}
    finally{setLoading(false);}
  }
  useEffect(()=>{loadData();},[]);
  const current=reports.find(r=>dayKey(r.date)===today);
  const goal=Number(current?.steps_goal)||0;
  const days=Array.from({length:period},(_,i)=>{
    const date=moment().subtract(period-1-i,"days");
    const report=reports.find(r=>dayKey(r.date)===date.format("YYYY-MM-DD"));
    return {key:date.format("YYYY-MM-DD"),label:date.locale(lang==="ru"?"ru":"en").format(period===7?"ddd":"D"),steps:recorded(report)?Number(report.steps):null};
  });
  const logged=days.filter(d=>d.steps!==null);
  const avg=logged.length?Math.round(logged.reduce((s,d)=>s+d.steps,0)/logged.length):null;
  const max=Math.max(1,goal,...logged.map(d=>d.steps));
  const value=Number(stepsInput);
  const valid=stepsInput.trim()!==""&&Number.isSafeInteger(value)&&value>=0;
  async function saveSteps(e){
    e.preventDefault();if(!valid||saving||loadError||loading)return;
    setSaving(true);setSaveError("");setSaved(false);
    try{
      const latest=await apiClient.entities.DailyReport.list();
      if(!Array.isArray(latest))throw new Error("Invalid reports");
      const report=latest.find(r=>dayKey(r.date)===today);
      if(report)await apiClient.entities.DailyReport.update(report.id,{date:today,steps:value});
      else await apiClient.entities.DailyReport.create({date:today,steps:value});
      localStorage.setItem("steps_"+user.id+"_"+today,JSON.stringify({steps:value,timestamp:new Date().toISOString()}));
      setSaved(true);await loadData();
    }catch{setSaveError(tr("Could not confirm the save. Refresh before retrying.","Не удалось подтвердить сохранение. Обновите данные перед повтором."));}
    finally{setSaving(false);}
  }
  return <section className="min-h-screen bg-[#f7f6f0] px-4 py-6 text-[#23372d] sm:px-7"><div className="mx-auto max-w-3xl">
    <button type="button" onClick={()=>navigate("/")} className="mb-3 text-sm text-[#52655a] underline underline-offset-4">{tr("← Dashboard","← Главная")}</button>
    <h1 className="font-serif text-3xl sm:text-4xl">{t("steps_title")}</h1>
    <p className="mb-5 mt-1 text-sm text-[#52655a]">{tr("Keep track of your everyday movement.","Следите за ежедневной активностью.")}</p>
    {loading?<p role="status" className="rounded-2xl bg-[#fffefa] p-5 text-sm">{tr("Loading activity…","Загрузка…")}</p>:loadError?<div role="alert" className="rounded-2xl bg-[#fffefa] p-5"><p>{tr("Could not load your activity.","Не удалось загрузить данные.")}</p><button className="mt-2 underline" onClick={loadData}>{tr("Retry","Повторить")}</button></div>:<>
    <section className="rounded-2xl bg-[#fffefa] p-4 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3"><h2 className="font-semibold">{tr("Today","Сегодня")}</h2><span className="text-sm text-[#52655a]">{moment().locale(lang==="ru"?"ru":"en").format("D MMM")}</span></div>
      <p className="mt-3 text-4xl font-semibold tabular-nums">{recorded(current)?number(current.steps):"—"} <span className="text-sm font-normal">{tr("steps","шагов")}</span></p>
      {goal>0&&<><div className="mt-4 flex justify-between text-xs text-[#52655a]"><span>{tr("Recorded goal","Сохранённая цель")}: {number(goal)}</span><span>{recorded(current)?Math.round(Number(current.steps)/goal*100)+"%":"—"}</span></div><div className="mt-2 h-2 rounded-full bg-[#e1e5dc]"><div className="h-full rounded-full bg-[#719378]" style={{width:Math.min(100,Number(current?.steps||0)/goal*100)+"%"}}/></div></>}
      <form onSubmit={saveSteps} className="mt-5 border-t border-[#dce4d9] pt-4">
        <label htmlFor="steps-total" className="block text-sm text-[#52655a]">{tr("Today's total steps","Всего шагов сегодня")}</label>
        <div className="mt-2 flex flex-wrap items-center gap-2"><input id="steps-total" type="number" inputMode="numeric" min="0" step="1" value={stepsInput} onChange={e=>{setStepsInput(e.target.value);setSaved(false);}} className="min-h-11 min-w-0 flex-1 rounded-lg border border-[#cbd6c9] bg-[#fffefa] px-3 text-lg tabular-nums" required/><button type="submit" disabled={!valid||saving} className="min-h-11 rounded-full bg-[#294d3a] px-5 text-sm font-medium text-white disabled:opacity-50">{saving?tr("Saving…","Сохранение…"):tr("Save steps","Сохранить")}</button></div>
        <div className="mt-2 flex flex-wrap gap-2">{[500,1000,2000].map(n=><button type="button" key={n} onClick={()=>{setStepsInput(String((valid?value:0)+n));setSaved(false);}} className="min-h-9 rounded-md bg-[#e2e9dd] px-3 text-xs font-medium">+{number(n)}</button>)}</div>
        {saveError&&<p role="alert" className="mt-2 text-sm text-red-800">{saveError}</p>}{saved&&<p role="status" className="mt-2 text-sm text-[#294d3a]">{tr("Steps saved.","Шаги сохранены.")}</p>}
      </form>
    </section>
    <section className="mt-5 rounded-2xl bg-[#fffefa] p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">{tr("Daily activity","Дневная активность")}</h2><div className="flex rounded-lg bg-[#edf0e8] p-1">{[7,30].map(n=><button type="button" key={n} aria-pressed={period===n} onClick={()=>setPeriod(n)} className={`rounded-md px-3 py-1.5 text-xs ${period===n?"bg-[#294d3a] text-white":""}`}>{n} {tr("days","дн.")}</button>)}</div></div>
      <div className="mt-4 flex items-baseline gap-2"><p className="text-2xl font-semibold tabular-nums">{avg===null?"—":number(avg)}</p><span className="text-xs text-[#52655a]">{tr("average per day with a report","в среднем за день с отчётом")}</span></div>
      {logged.length?<div className="mt-4 flex h-32 items-end gap-1" role="img" aria-label={tr("Daily step counts","Количество шагов по дням")}>{days.map((d,i)=><div key={d.key} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"><div className="flex w-full flex-1 items-end"><div title={d.key+": "+(d.steps===null?tr("No entry","Нет записи"):number(d.steps))} className={`w-full rounded-t-sm ${d.steps===null?"bg-[#e1e5dc]":d.key===today?"bg-[#294d3a]":"bg-[#89a38b]"}`} style={{height:d.steps===null?"3px":Math.max(3,d.steps/max*100)+"%"}}/></div>{(period===7||i%5===0||i===period-1)&&<span className="text-[10px] text-[#52655a]">{d.label}</span>}</div>)}</div>:<p className="mt-4 rounded-lg bg-[#f7f6f0] p-4 text-sm text-[#52655a]">{tr("No steps recorded in this period. Add your first entry above to see your activity here.","За этот период нет записей. Добавьте шаги выше.")}</p>}
      {logged.length>0&&<p className="mt-3 text-xs text-[#52655a]">{logged.length}/{period} {tr("days with report values","дней с отчётами")}</p>}
      {logged.length>0&&<p className="mt-1 text-xs text-[#52655a]">{tr("A zero may represent an unfilled daily report.","Ноль может означать незаполненный дневной отчёт.")}</p>}
    </section>
    </>}
  </div></section>;
}
