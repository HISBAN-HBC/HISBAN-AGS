'use strict';
const $=id=>document.getElementById(id), A=window.AGS;
let custom=null,data=null,selected='algiers',exporting=false,runCancel=false,activeSearch=false;
const txt=(id,v)=>$(id).textContent=v;
const deg=(v,n=2)=>v==null||!Number.isFinite(v)?'—':v.toFixed(n)+'°';
const offset=v=>v==null?'—':(Math.abs(v)<0.005?'0.00':(v>0?'+':'')+v.toFixed(2))+'°';
const hr=v=>v==null?'—':v.toFixed(3)+' س';
function iso(t){if(t==null)return '—';return new Date(Math.round(t/1000)*1000).toISOString().slice(0,19).replace('T',' ')+'Z';}
function duration(hg){if(hg==null)return 'لا يوجد غروب محدد';const min=Math.round(Math.abs(hg)*4),h=Math.floor(min/60),m=min%60;return min===0?'متزامن تقريبًا':(hg<0?'بعد مكة بـ ':'قبل مكة بـ ')+h+' س '+m+' د';}
const statusText={OK:'دورة مكتملة',NO_SUNSET_IN_WINDOW:'لا غروب ضمن النافذة',AMBIGUOUS_SUNSET:'اختيار الغروب ملتبس',INCOMPLETE_CYCLE:'دورة غير مكتملة'};
const points=()=>custom?[...A.cities,custom]:A.cities;
function options(){const s=$('city');s.replaceChildren(...points().map(p=>new Option(p.name+' — '+p.country,p.id)));s.value=selected;}
function showLocation(){
 if(!data)return;
 const r=data.rows.find(p=>p.id===selected)||data.rows[0];selected=r.id;$('city').value=r.id;
 txt('location',r.name);txt('coords',r.lat.toFixed(4)+'°, '+r.lon.toFixed(4)+'°');
 txt('offset',offset(r.Hg));txt('difference',duration(r.Hg));txt('cycleState',statusText[r.status]||r.status);
 txt('cycleHours',r.T==null?'—':r.T.toFixed(4));txt('nightArc',deg(r.omegaN));txt('dayArc',deg(r.omegaD));txt('nightHours',hr(r.N));txt('dayHours',hr(r.D));
 $('dial').style.background=r.status==='OK'?'conic-gradient(#244153 0deg,#244153 '+r.omegaN+'deg,#e8b75b '+r.omegaN+'deg,#e8b75b 360deg)':'#dce4df';
 $('dial').setAttribute('aria-label',r.status==='OK'?'قوس الليل '+deg(r.omegaN)+'، قوس النهار '+deg(r.omegaD):'دورة غير مكتملة');
 txt('s0',iso(r.S0));txt('r1',iso(r.R1));txt('s1',iso(r.S1));txt('instant',iso(data.t));txt('decl',deg(r.declination));txt('sunAlt',deg(r.sun.alt));txt('sunAz',deg(r.sun.az));txt('moonAlt',deg(r.moon.alt));txt('moonAz',deg(r.moon.az));txt('illum',r.moon.illum.toFixed(1)+'%');
 renderTable();
}
function renderTable(){
 if(!data)return;
 const needle=$('filter').value.trim().toLowerCase(),sort=$('sort').value;
 const rows=data.rows.filter(p=>(p.name+' '+p.country+' '+p.id).toLowerCase().includes(needle));
 if(sort==='offset')rows.sort((a,b)=>(a.Hg??Infinity)-(b.Hg??Infinity));
 if(sort==='near')rows.sort((a,b)=>Math.abs(a.Hg??Infinity)-Math.abs(b.Hg??Infinity));
 const body=$('rows');body.replaceChildren();
 for(const p of rows){
  const tr=document.createElement('tr');if(p.id===selected)tr.className='selected';const name=document.createElement('td');const btn=document.createElement('button');btn.type='button';btn.textContent=p.name;btn.addEventListener('click',()=>{selected=p.id;showLocation();});name.append(btn);
  const small=document.createElement('small');small.textContent=p.country;name.append(small);tr.append(name);
  const vals=[offset(p.Hg),p.Hg==null?statusText[p.status]:duration(p.Hg),iso(p.S1),deg(p.omegaD),deg(p.omegaN),deg(p.sun.alt),deg(p.moon.alt)];
  vals.forEach((v,i)=>{const td=document.createElement('td');td.textContent=v;if(i===0)td.className='offset-cell '+(p.Hg<0?'neg':p.Hg>0?'pos':'');tr.append(td);});body.append(tr);
 }
 txt('count',rows.length+' من '+data.rows.length+' نقطة · '+data.rows.filter(r=>r.status==='OK').length+' دورة مكتملة');
}
function compute(){
 try{
  const date=$('date').value;
  const mt=$('timeMode').value==='manual'?Date.parse(date+'T'+$('time').value+( $('time').value.length===5?':00':'')+'Z'):null;
  data=A.matrix(date,mt,points());txt('refTime',iso(data.ref).slice(11));txt('refDate',iso(data.ref).slice(0,10));
  txt('notice','');showLocation();if(activeSearch)renderMatches();return true;
 }catch(e){data=null;txt('notice',e.message||'تعذّر الحساب');for(const id of ['refTime','refDate','location','coords','offset','difference','cycleState','cycleHours','nightArc','dayArc','nightHours','dayHours','s0','r1','s1','instant','decl','sunAlt','sunAz','moonAlt','moonAz','illum','count'])txt(id,'—');$('rows').replaceChildren();$('matches').replaceChildren();$('dial').style.background='#dce4df';return false;}
}
function num(id){return $(id).value.trim()===''?null:Number($(id).value);}
function renderMatches(){
 if(!data||!$('matchForm').checkValidity())return;
 const q={Hg:num('hg'),omegaD:num('obsArc'),sunAlt:num('obsSun'),moonAlt:num('obsMoon')},other=num('otherTol'),m=A.match(data.rows,q,{Hg:num('tol'),omegaD:other,sunAlt:other,moonAlt:other});
 const out=$('matches');out.replaceChildren();
 if(!m.length){out.textContent='لا يوجد مرشح ضمن السماحيات المحددة.';return;}
 const msg=document.createElement('p');msg.className='micro';msg.style.width='100%';msg.textContent=m.length+' مرشح مطابق للسماحيات، مرتّب حسب فرق المعطيات المعياري.';out.append(msg);
 for(const {row:r} of m){const btn=document.createElement('button');btn.type='button';btn.className='match';const v=document.createElement('small');v.textContent=offset(r.Hg);v.dir='ltr';btn.append(r.name,v);btn.addEventListener('click',()=>{selected=r.id;showLocation();});out.append(btn);}
}
const headers=['date_kaaba_utc','reference_sunset_utc','common_observation_utc','id','name_ar','country_ar','latitude_deg','longitude_deg','status','sunset_prev_utc','sunrise_utc','sunset_utc','HG_deg','night_h','day_h','cycle_h','omega_N_deg','omega_D_deg','sun_declination_deg','sun_alt_deg','sun_az_deg','moon_alt_deg_approx','moon_az_deg_approx','moon_illum_pct_approx','model_status'];
const csvCell=v=>v==null?'':'"'+String(v).replaceAll('"','""')+'"';
const timeCsv=t=>t==null?null:new Date(t).toISOString();
function csvRows(m){return m.rows.map(r=>[m.date,timeCsv(m.ref),timeCsv(m.t),r.id,r.name,r.country,r.lat,r.lon,r.status,timeCsv(r.S0),timeCsv(r.R1),timeCsv(r.S1),r.Hg,r.N,r.D,r.T,r.omegaN,r.omegaD,r.declination,r.sun.alt,r.sun.az,r.moon.alt,r.moon.az,r.moon.illum,'RESEARCH_APPROX_NOT_VALIDATED'].map(csvCell).join(','));}
function download(lines,name){const b=new Blob(['\ufeff',lines.join('\r\n')],{type:'text/csv;charset=utf-8'});const u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1500);}
$('city').addEventListener('change',()=>{selected=$('city').value;showLocation();});
$('date').addEventListener('change',compute);
$('time').addEventListener('change',compute);
$('timeMode').addEventListener('change',()=>{$('manualTime').hidden=$('timeMode').value!=='manual';compute();});
$('recalc').addEventListener('click',compute);
$('filter').addEventListener('input',renderTable);$('sort').addEventListener('change',renderTable);
$('matchForm').addEventListener('submit',e=>{e.preventDefault();activeSearch=true;renderMatches();});
$('resetSearch').addEventListener('click',()=>{activeSearch=false;$('matches').replaceChildren();});
$('customForm').addEventListener('submit',e=>{e.preventDefault();custom={id:'custom',name:'نقطة مخصصة',country:'إدخال يدوي',lat:num('customLat'),lon:num('customLon')};selected='custom';options();$('removeCustom').hidden=false;compute();});
$('removeCustom').addEventListener('click',()=>{custom=null;selected='algiers';options();$('removeCustom').hidden=true;compute();});
$('downloadDay').addEventListener('click',()=>{if(data)download([headers.join(','),...csvRows(data)],'HISBAN-AGS-'+data.date+'.csv');});
$('downloadYear').addEventListener('click',async()=>{
 if(exporting){runCancel=true;return;}if(!data)return;
 exporting=true;runCancel=false;const btn=$('downloadYear');btn.textContent='إلغاء التصدير';
 const selectedYear=Number(data.date.slice(0,4)),snapshot=points().map(p=>({...p})),start=Date.UTC(selectedYear,0,1),end=Date.UTC(selectedYear+1,0,1),total=(end-start)/A.DAY;
 const lines=[headers.join(',')];let n=0;
 try{
  for(let t=start;t<end;t+=A.DAY){
   if(runCancel)break;const d=new Date(t).toISOString().slice(0,10);
   lines.push(...csvRows(A.matrix(d,null,snapshot)));n++;
   if(n%2===0||n===total){txt('exportStatus','حساب مصفوفة السنة عند غروب مكة: '+n+' / '+total);await new Promise(resolve=>setTimeout(resolve,0));}
  }
  if(runCancel)txt('exportStatus','أُلغي التصدير؛ لم يُنشأ ملف جزئي.');
  else {download(lines,'HISBAN-AGS-'+selectedYear+'-annual.csv');txt('exportStatus','اكتمل التصدير: '+(lines.length-1)+' سجل عند غروب مكة.');}
 }catch(e){txt('exportStatus','تعذّر التصدير: '+e.message);}
 finally{exporting=false;btn.textContent='CSV السنة';}
});
options();compute();
if('serviceWorker' in navigator && /^https?:$/.test(location.protocol))navigator.serviceWorker.register('./sw.js').catch(()=>{});
