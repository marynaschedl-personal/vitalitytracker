import { useState, useEffect } from "react";
import { apiClient } from "@/api/apiClient";
import { useNavigate, useParams } from "react-router-dom";
import { useLanguage } from "@/lib/LanguageContext";
import { LineChart, Line, XAxis, YAxis, ResponsiveContainer, Tooltip } from "recharts";
import moment from "moment";

const labels={weight:"measurements_weight",shoulder:"measurements_shoulder",chest:"measurements_chest",waist:"measurements_waist",hips:"measurements_hip",thigh:"measurements_thigh"};
const num=n=>Number(n).toLocaleString(undefined,{maximumFractionDigits:1});
const delta=n=>(n>0?"+":"")+num(n);

export default function MeasurementDetail(){
  const {type}=useParams();
  const navigate=useNavigate();
  const {t,lang}=useLanguage();
  const tr=(en,ru)=>lang==="ru"?ru:en;
  const [measurements,setMeasurements]=useState([]);
  const [loading,setLoading]=useState(true);
  const [loadError,setLoadError]=useState(false);
  const [attempt,setAttempt]=useState(0);
  const [showForm,setShowForm]=useState(true);
  const [valueInput,setValueInput]=useState("");
  const [goalInput,setGoalInput]=useState("");
  const [saving,setSaving]=useState(false);
  const [saveError,setSaveError]=useState("");
  const unit=type==="weight"?"kg":"cm",label=t(labels[type]||"measurements_title");
  useEffect(()=>{
    let active=true;
    setLoading(true);setLoadError(false);setMeasurements([]);setValueInput("");setGoalInput("");setShowForm(true);setSaveError("");
    if(!Object.hasOwn(labels,type)){setLoading(false);return;}
    apiClient.entities.Measurement.list().then(data=>{
      if(!active)return;
      if(!Array.isArray(data))throw new Error("Invalid measurements");
      setMeasurements(data.filter(m=>m.type===type&&(m.unit==null||m.unit===unit)&&m.value!==null&&Number.isFinite(Number(m.value))&&Number(m.value)>0&&moment(m.date).isValid()).sort((a,b)=>new Date(a.date)-new Date(b.date)));
    }).catch(()=>{if(active)setLoadError(true);}).finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  },[type,attempt,unit]);
  const latest=measurements.at(-1),first=measurements[0],previous=measurements.at(-2);
  const goal=[...measurements].reverse().find(m=>Number(m.goal_value)>0)?.goal_value;
  const value=Number(valueInput),newGoal=Number(goalInput);
  const valid=valueInput.trim()!==""&&Number.isFinite(value)&&value>0&&(!goalInput.trim()||(Number.isFinite(newGoal)&&newGoal>0));
  async function addMeasurement(e){
    e.preventDefault();
    if(!valid||saving||loading||loadError||!Object.hasOwn(labels,type))return;
    setSaving(true);setSaveError("");
    try{
      const payload={type,value,unit,date:moment().format("YYYY-MM-DD")};
      if(!latest&&goalInput.trim())payload.goal_value=newGoal;
      await apiClient.entities.Measurement.create(payload);
      setValueInput("");setGoalInput("");setAttempt(a=>a+1);
    }catch{setSaveError(tr("Could not confirm the save. Check your history before retrying.","Не удалось подтвердить сохранение. Проверьте историю перед повтором."));}
    finally{setSaving(false);}
  }
  return <section className="min-h-screen bg-[#f7f6f0] px-4 py-6 text-[#23372d] sm:px-7"><div className="mx-auto max-w-3xl">
    <button type="button" onClick={()=>navigate("/measurements")} className="mb-4 text-sm text-[#52655a] underline underline-offset-4">{tr("← All measurements","← Все измерения")}</button>
    <h1 className="mb-5 font-serif text-3xl sm:text-4xl">{label}</h1>
    {!Object.hasOwn(labels,type)?<p>{tr("Unknown measurement.","Неизвестный тип измерения.")}</p>:loading?<p role="status" className="rounded-2xl bg-[#fffefa] p-5">{tr("Loading measurements…","Загрузка измерений…")}</p>:loadError?<div role="alert" className="rounded-2xl bg-[#fffefa] p-5"><p>{tr("Could not load measurements.","Не удалось загрузить измерения.")}</p><button className="mt-2 underline" onClick={()=>setAttempt(a=>a+1)}>{tr("Retry","Повторить")}</button></div>:<>
    <section className="rounded-2xl bg-[#fffefa] p-4 sm:p-6">
      <p className="text-sm text-[#52655a]">{tr("Latest entry","Последняя запись")}</p>
      <div className="mt-2 flex items-baseline gap-2"><p className="text-4xl font-semibold tabular-nums">{latest?num(latest.value):"—"}</p><span>{unit}</span></div>
      {latest&&<p className="mt-1 text-xs text-[#52655a]">{moment(latest.date).format("DD MMM YYYY")}</p>}
      {latest&&<div className="mt-5 grid grid-cols-2 gap-3 border-t border-[#dce4d9] pt-4"><div><p className="text-xs text-[#52655a]">{tr("Since last entry","С прошлой записи")}</p><p className="mt-1 text-lg font-medium">{previous?delta(Number(latest.value)-Number(previous.value))+" "+unit:"—"}</p></div><div><p className="text-xs text-[#52655a]">{tr("Since first entry","С первой записи")}</p><p className="mt-1 text-lg font-medium">{measurements.length>1?delta(Number(latest.value)-Number(first.value))+" "+unit:"—"}</p></div></div>}
      {goal&&<p className="mt-3 text-sm text-[#52655a]">{tr("Recorded goal","Сохранённая цель")}: {num(goal)} {unit}</p>}
      {measurements.length>=2?<div className="mt-5 h-48 min-w-0"><ResponsiveContainer width="100%" height="100%"><LineChart data={measurements.map(m=>({date:moment(m.date).format("DD MMM"),value:Number(m.value)}))} margin={{top:8,right:12,bottom:0,left:0}}><XAxis dataKey="date" tick={{fill:"#52655a",fontSize:10}} axisLine={false} tickLine={false} interval="preserveStartEnd"/><YAxis width={42} tick={{fill:"#52655a",fontSize:10}} axisLine={false} tickLine={false} domain={["dataMin - 0.5","dataMax + 0.5"]}/><Tooltip formatter={v=>[num(v)+" "+unit,label]}/><Line dataKey="value" type="linear" stroke="#547c60" strokeWidth={2} dot={{r:3}} isAnimationActive={false}/></LineChart></ResponsiveContainer></div>:<p className="mt-4 text-sm text-[#52655a]">{tr("Your trend will appear after two entries.","Динамика появится после двух записей.")}</p>}
    </section>
    <section className="mt-5 rounded-2xl border border-[#dce4d9] bg-[#fffefa] p-4 sm:p-6">
      <div className="flex items-center justify-between"><h2 className="font-semibold">{tr("Add measurement","Добавить измерение")}</h2><button type="button" aria-expanded={showForm} onClick={()=>setShowForm(v=>!v)} className="text-sm underline">{showForm?tr("Hide","Скрыть"):tr("Open","Открыть")}</button></div>
      {showForm&&<form onSubmit={addMeasurement} className="mt-4 space-y-3"><label htmlFor="measurement-value" className="block text-sm text-[#52655a]">{tr("Today's value","Сегодняшнее значение")}</label><div className="flex items-center gap-2"><input id="measurement-value" type="number" inputMode="decimal" min="0.01" step="any" value={valueInput} onChange={e=>setValueInput(e.target.value)} className="min-h-12 min-w-0 flex-1 rounded-lg border border-[#cbd6c9] bg-[#fffefa] px-3 text-xl tabular-nums" required/><span>{unit}</span></div>{!latest&&<><label htmlFor="measurement-goal" className="block text-sm text-[#52655a]">{tr("Personal goal (optional)","Личная цель (необязательно)")}</label><div className="flex items-center gap-2"><input id="measurement-goal" type="number" inputMode="decimal" min="0.01" step="any" value={goalInput} onChange={e=>setGoalInput(e.target.value)} className="min-h-11 min-w-0 flex-1 rounded-lg border border-[#cbd6c9] bg-[#fffefa] px-3"/><span>{unit}</span></div></>}{saveError&&<p role="alert" className="text-sm text-red-800">{saveError}</p>}<button type="submit" disabled={!valid||saving} className="min-h-11 w-full rounded-full bg-[#294d3a] px-4 font-medium text-white disabled:opacity-50">{saving?tr("Saving…","Сохранение…"):tr("Save measurement","Сохранить")}</button></form>}
    </section>
    <section className="mt-6"><h2 className="mb-2 font-semibold">{tr("History","История")}</h2>{!latest?<p className="text-sm text-[#52655a]">{tr("No entries yet.","Записей пока нет.")}</p>:<div className="border-t border-[#dce4d9]">{[...measurements].reverse().map((m,i)=><div key={m.id||i} className="flex items-center justify-between gap-3 border-b border-[#dce4d9] py-3 text-sm"><span className="text-[#52655a]">{moment(m.date).format("DD MMM YYYY")}</span><span className="font-medium tabular-nums">{num(m.value)} {unit}</span></div>)}</div>}</section>
    </>}
  </div></section>;
}
