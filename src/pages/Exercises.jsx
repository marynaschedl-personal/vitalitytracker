import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '@/lib/LanguageContext';
import { apiClient } from '@/api/apiClient';
import moment from 'moment';

// Keep writes gated until the API supports persisting the full exercise list.
const persistenceEnabled = import.meta.env.VITE_WORKOUT_PERSISTENCE_ENABLED === 'true';
const blank={name:'',sets:'3',reps:'10'};
const dateKey=d=>moment(d).format("YYYY-MM-DD");
export default function Exercises(){
  const {t,lang}=useLanguage();
  const navigate=useNavigate();
  const tr=(en,ru)=>lang==="ru"?ru:en;
  const [exercises,setExercises]=useState([]);
  const [goal,setGoal]=useState(0);
  const [showForm,setShowForm]=useState(false);
  const [draft,setDraft]=useState(blank);
  const [loading,setLoading]=useState(true);
  const [loadError,setLoadError]=useState(false);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const today=dateKey(new Date());
  function parse(report){
    const value=report?.exercises_list;
    const list=typeof value==="string"?JSON.parse(value):value??[];
    if(!Array.isArray(list))throw new Error("Invalid workout list");
    return list;
  }
  async function load(){
    setLoading(true);setLoadError(false);
    try{
      const data=await apiClient.entities.DailyReport.list();
      if(!Array.isArray(data))throw new Error("Invalid reports");
      const current=data.find(r=>dateKey(r.date)===today);
      setExercises(parse(current));setGoal(Number(current?.exercises_goal)||0);
    }catch{setLoadError(true);}
    finally{setLoading(false);}
  }
  useEffect(()=>{load();},[]);
  const sets=Number(draft.sets),reps=Number(draft.reps);
  const valid=draft.name.trim().length>0&&Number.isSafeInteger(sets)&&sets>0&&Number.isSafeInteger(reps)&&reps>0;
  const totalSets=exercises.reduce((s,e)=>s+(Number(e.sets)||0),0);
  const totalReps=exercises.reduce((s,e)=>s+(Number(e.sets)||0)*(Number(e.reps)||0),0);
  async function persist(transform){
    if(!persistenceEnabled||saving||loading||loadError)return false;
    setSaving(true);setError("");
    try{
      const data=await apiClient.entities.DailyReport.list();
      if(!Array.isArray(data))throw new Error("Invalid reports");
      const report=data.find(r=>dateKey(r.date)===today);
      const next=transform(parse(report));
      const payload={date:today,exercises_list:JSON.stringify(next),exercises_done:next.length};
      if(report)await apiClient.entities.DailyReport.update(report.id,payload);
      else await apiClient.entities.DailyReport.create(payload);
      setExercises(next);setGoal(Number(report?.exercises_goal)||0);return true;
    }catch{setError(tr("Could not confirm the save. Reload your workouts before retrying.","Не удалось подтвердить сохранение. Обновите тренировки перед повтором."));return false;}
    finally{setSaving(false);}
  }
  async function add(e){
    e.preventDefault();if(!valid||saving)return;
    const entry={id:Date.now(),name:draft.name.trim(),sets,reps};
    if(await persist(old=>[...old,entry])){setDraft(blank);setShowForm(false);}
  }
  return <section className="min-h-screen bg-[#f7f6f0] px-4 py-6 text-[#23372d] sm:px-7"><div className="mx-auto max-w-3xl">
    <button type="button" onClick={()=>navigate("/")} className="mb-3 text-sm text-[#52655a] underline underline-offset-4">{tr("← Dashboard","← Главная")}</button>
    <h1 className="font-serif text-3xl sm:text-4xl">{t("exercises_title")}</h1>
    <p className="mb-5 mt-1 text-sm text-[#52655a]">{tr("Record your exercises, one set at a time.","Записывайте упражнения и подходы.")}</p>
    {loading?<p role="status" className="rounded-2xl bg-[#fffefa] p-5 text-sm">{tr("Loading workouts…","Загрузка…")}</p>:loadError?<div role="alert" className="rounded-2xl bg-[#fffefa] p-5"><p>{tr("Could not load workouts.","Не удалось загрузить тренировки.")}</p><button className="mt-2 underline" onClick={load}>{tr("Retry","Повторить")}</button></div>:<>
    <section className="rounded-2xl bg-[#fffefa] p-4 sm:p-6">
      <div className="flex items-center justify-between gap-2"><h2 className="font-semibold">{tr("Today","Сегодня")}</h2><span className="text-sm text-[#52655a]">{moment().locale(lang==="ru"?"ru":"en").format("D MMM")}</span></div>
      <div className="mt-4 grid grid-cols-3 gap-3">{[[tr("Exercises","Упражнения"),exercises.length],[tr("Sets","Подходы"),totalSets],[tr("Reps","Повторения"),totalReps]].map(([label,n])=><div key={label}><p className="text-xs text-[#52655a]">{label}</p><p className="mt-1 text-3xl font-semibold tabular-nums">{n}</p></div>)}</div>
      {goal>0&&<div className="mt-5"><div className="flex justify-between gap-2 text-xs text-[#52655a]"><span>{tr("Daily exercise goal","Дневная цель")}</span><span>{exercises.length} / {goal}</span></div><div className="mt-2 h-2 rounded-full bg-[#e1e5dc]"><div className="h-full rounded-full bg-[#719378]" style={{width:Math.min(100,exercises.length/goal*100)+"%"}}/></div></div>}
    </section>
    <section className="mt-5 rounded-2xl bg-[#fffefa] p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">{tr("Today's exercises","Сегодняшние упражнения")}</h2><button type="button" disabled={saving} onClick={()=>setShowForm(v=>!v)} className="min-h-11 rounded-full bg-[#294d3a] px-4 text-sm font-medium text-white">{showForm?tr("Close","Закрыть"):tr("+ Add exercise","+ Добавить")}</button></div>
      {showForm&&<form onSubmit={add} className="mt-4 space-y-3 rounded-xl border border-[#dce4d9] bg-[#f7f6f0] p-3 sm:p-4"><div><label htmlFor="exercise-name" className="block text-sm text-[#52655a]">{tr("Exercise name","Название упражнения")}</label><input id="exercise-name" value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})} placeholder={tr("e.g. Squats","Например, приседания")} required className="mt-1 min-h-11 w-full rounded-lg border border-[#cbd6c9] bg-[#fffefa] px-3 text-sm"/></div><div className="grid grid-cols-2 gap-3">{[["sets",tr("Sets","Подходы")],["reps",tr("Reps per set","Повторения")]].map(([key,label])=><div key={key}><label htmlFor={"exercise-"+key} className="block text-sm text-[#52655a]">{label}</label><input id={"exercise-"+key} type="number" inputMode="numeric" min="1" step="1" required value={draft[key]} onChange={e=>setDraft({...draft,[key]:e.target.value})} className="mt-1 min-h-11 w-full rounded-lg border border-[#cbd6c9] bg-[#fffefa] px-3 text-lg tabular-nums"/></div>)}</div><button type="submit" disabled={!persistenceEnabled||!valid||saving} className="min-h-11 w-full rounded-full bg-[#294d3a] px-4 text-sm font-medium text-white disabled:opacity-50">{saving?tr("Saving…","Сохранение…"):tr("Save exercise","Сохранить")}</button></form>}
      {!persistenceEnabled&&<p className="mt-3 text-xs text-[#52655a]">{tr("Preview: exercise saving is unavailable until storage is verified.","Предпросмотр: сохранение упражнений недоступно до проверки хранения.")}</p>}
      {error&&<div role="alert" className="mt-3 text-sm text-red-800">{error} <button type="button" onClick={()=>{setError("");load();}} className="underline">{tr("Reload","Обновить")}</button></div>}
      {exercises.length===0&&!showForm?<p className="mt-4 rounded-lg bg-[#f7f6f0] p-4 text-sm text-[#52655a]">{tr("No exercises recorded today. Add your first exercise whenever you're ready.","Сегодня нет записей. Добавьте первое упражнение.")}</p>:<div className="mt-3">{exercises.map(e=><div key={e.id} className="flex items-center gap-3 border-b border-[#dce4d9] py-3"><div className="min-w-0 flex-1"><p className="break-words text-sm font-medium">{e.name}</p><p className="mt-1 text-xs text-[#52655a]">{e.sets} {tr("sets","подх.")} × {e.reps} {tr("reps","повт.")}</p></div><button type="button" disabled={!persistenceEnabled||saving} aria-label={tr("Remove ","Удалить ")+e.name} onClick={()=>persist(old=>old.filter(x=>x.id!==e.id))} className="min-h-11 px-2 text-xs text-[#52655a] underline disabled:opacity-50">{tr("Remove","Удалить")}</button></div>)}</div>}
    </section>
    </>}
  </div></section>;
}
