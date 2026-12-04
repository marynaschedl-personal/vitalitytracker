import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { apiClient } from "@/api/apiClient";
import { useLanguage } from "@/lib/LanguageContext";
import { LineChart, Line, XAxis, YAxis, ResponsiveContainer, Tooltip } from "recharts";
import moment from "moment";

const TYPES = [["weight","measurements_weight","kg"],["shoulder","measurements_shoulder","cm"],["chest","measurements_chest","cm"],["waist","measurements_waist","cm"],["hips","measurements_hip","cm"],["thigh","measurements_thigh","cm"]];
const num = n => Number(n).toLocaleString(undefined,{maximumFractionDigits:1});
const change = n => (n>0?"+":"")+num(n);

function Sparkline({values}) {
  if(values.length<2) return null;
  const min=Math.min(...values), span=Math.max(Math.max(...values)-min,0.5);
  return <svg viewBox="0 0 68 28" className="hidden h-7 w-[68px] shrink-0 sm:block" aria-hidden="true"><polyline points={values.map((v,i)=>[2+i*64/(values.length-1),24-(v-min)*20/span].join(",")).join(" ")} stroke="#719378" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none"/></svg>;
}
export default function Measurements() {
  const navigate=useNavigate();
  const {t,lang}=useLanguage();
  const tr=(en,ru)=>lang==="ru"?ru:en;
  const [records,setRecords]=useState([]);
  const [selected,setSelected]=useState("weight");
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState(false);
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    let active=true;
    setLoading(true);setError(false);
    apiClient.entities.Measurement.list().then(data=>{
      if(!active)return;
      if(!Array.isArray(data))throw new Error("Invalid measurements");
      setRecords(data.filter(m=>m.value!==null&&m.value!==""&&Number.isFinite(Number(m.value))&&Number(m.value)>0&&moment(m.date).isValid()).sort((a,b)=>new Date(a.date)-new Date(b.date)));
    }).catch(()=>{if(active)setError(true);}).finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  },[attempt]);
  const grouped=TYPES.map(([type,key,unit])=>{
    const history=records.filter(m=>m.type===type&&(m.unit==null||m.unit===unit));
    const latest=history.at(-1), previous=history.at(-2);
    return {type,label:t(key),unit,history,latest,delta:latest&&previous?Number(latest.value)-Number(previous.value):null};
  });
  const current=grouped.find(x=>x.type===selected);
  const chart=current.history.map(m=>({date:moment(m.date).format("DD MMM"),value:Number(m.value)}));
  return <section className="min-h-screen bg-[#f7f6f0] px-4 py-6 text-[#23372d] sm:px-7">
    <div className="mx-auto max-w-3xl">
      <header className="mb-5">
        <button type="button" onClick={()=>navigate("/")} className="mb-3 text-sm text-[#52655a] underline underline-offset-4">{tr("← Dashboard","← Главная")}</button>
        <h1 className="font-serif text-3xl sm:text-4xl">{t("measurements_title")}</h1>
        <p className="mt-1 text-sm text-[#52655a]">{tr("Your progress over time, at your own pace.","Ваш прогресс в вашем темпе.")}</p>
      </header>
      {loading?<div role="status" className="rounded-2xl bg-[#fffefa] p-5 text-sm text-[#52655a]">{tr("Loading measurements…","Загрузка измерений…")}</div>:error?<div role="alert" className="rounded-2xl bg-[#fffefa] p-5"><p>{tr("Could not load measurements.","Не удалось загрузить измерения.")}</p><button type="button" className="mt-2 text-sm underline" onClick={()=>setAttempt(a=>a+1)}>{tr("Retry","Повторить")}</button></div>:<>
      <section className="rounded-2xl bg-[#fffefa] p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">{current.label}</h2><button type="button" onClick={()=>navigate("/measurements/"+selected)} className="min-h-10 rounded-full bg-[#294d3a] px-4 text-sm font-medium text-white">{tr("+ Add entry","+ Добавить")}</button></div>
        {current.latest?<><p className="mt-3 text-sm text-[#52655a]">{tr("Latest entry","Последняя запись")} · {moment(current.latest.date).format("DD MMM YYYY")}</p><div className="mt-1 flex flex-wrap items-baseline gap-3"><p className="text-4xl font-semibold tabular-nums">{num(current.latest.value)} <span className="text-base font-normal">{current.unit}</span></p>{current.delta!==null&&<p className="text-sm text-[#52655a]">{change(current.delta)} {current.unit} {tr("since last entry","с прошлой записи")}</p>}</div>{chart.length>=2?<div className="mt-4 h-40 min-w-0"><ResponsiveContainer width="100%" height="100%"><LineChart data={chart} margin={{top:8,right:12,bottom:0,left:0}}><XAxis dataKey="date" tick={{fontSize:10,fill:"#52655a"}} axisLine={false} tickLine={false} interval="preserveStartEnd"/><YAxis width={40} domain={["dataMin - 0.5","dataMax + 0.5"]} tick={{fontSize:10,fill:"#52655a"}} axisLine={false} tickLine={false}/><Tooltip formatter={v=>[num(v)+" "+current.unit,current.label]}/><Line type="linear" dataKey="value" stroke="#547c60" strokeWidth={2} dot={{r:2}} isAnimationActive={false}/></LineChart></ResponsiveContainer></div>:<p className="mt-4 text-sm text-[#52655a]">{tr("Add another entry to see your trend.","Добавьте ещё запись, чтобы увидеть динамику.")}</p>}</>:<p className="mt-4 text-sm text-[#52655a]">{tr("No entries yet. Add your first measurement to begin.","Записей пока нет. Добавьте первое измерение.")}</p>}
      </section>
      <div className="mb-2 mt-6 flex items-center justify-between gap-2"><h2 className="font-semibold">{tr("All measurements","Все измерения")}</h2><span className="text-xs text-[#52655a]">{tr("Latest · Change","Последнее · Изменение")}</span></div>
      <div className="border-t border-[#dce4d9]">
        {grouped.map(m=><div key={m.type} className={`flex items-center border-b border-[#dce4d9] ${selected===m.type?"bg-[#e2e9dd]":""}`}><button type="button" aria-pressed={selected===m.type} onClick={()=>setSelected(m.type)} className="flex min-h-[58px] min-w-0 flex-1 items-center gap-3 px-2 py-2 text-left"><span className="min-w-0 flex-1"><span className="block text-sm font-medium">{m.label}</span><span className="block text-xs text-[#52655a]">{m.delta===null?m.latest?tr("First entry","Первая запись"):tr("Not recorded","Нет записи"):change(m.delta)+" "+m.unit+" "+tr("since last","с прошлой записи")}</span></span><span className="shrink-0 text-sm font-semibold tabular-nums">{m.latest?num(m.latest.value)+" "+m.unit:"—"}</span><Sparkline values={m.history.map(x=>Number(x.value))}/></button><button type="button" aria-label={m.label+": "+tr("Open details","Подробнее")} onClick={()=>navigate("/measurements/"+m.type)} className="min-h-11 min-w-11 text-[#52655a]">›</button></div>)}
      </div></>}
    </div>
  </section>;
}
