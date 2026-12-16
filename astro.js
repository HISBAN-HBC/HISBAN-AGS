/* HISBAN AGS research demonstrator. Original implementation of approximate astronomical formulae.
   All timestamps are UTC milliseconds, angles east-positive, altitudes geometric. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.AGS=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const RAD=Math.PI/180, H=3600000, DAY=24*H, R=6378.137, H0=-0.833;
const sin=x=>Math.sin(x*RAD),cos=x=>Math.cos(x*RAD),atan2=(y,x)=>Math.atan2(y,x)/RAD,asin=x=>Math.asin(Math.max(-1,Math.min(1,x)))/RAD, norm=x=>((x%360)+360)%360;
const signed=x=>norm(x+180)-180;
const jd=t=>t/DAY+2440587.5;
function solar(t){
  const T=(jd(t)-2451545)/36525;
  const L=norm(280.46646+T*(36000.76983+0.0003032*T));
  const M=norm(357.52911+T*(35999.05029-0.0001537*T));
  const C=(1.914602-T*(0.004817+0.000014*T))*sin(M)+(0.019993-0.000101*T)*sin(2*M)+0.000289*sin(3*M);
  const O=125.04-1934.136*T, lambda=norm(L+C-0.00569-0.00478*sin(O));
  const eps=23+26/60+(21.448-T*(46.815+T*(0.00059-T*0.001813)))/3600+0.00256*cos(O);
  return {ra:norm(atan2(cos(eps)*sin(lambda),cos(lambda))),dec:asin(sin(eps)*sin(lambda)),lambda,eps};
}
function sidereal(t){const d=jd(t)-2451545,T=d/36525;return norm(280.46061837+360.98564736629*d+0.000387933*T*T-T*T*T/38710000);}
function horizontal(ra,dec,t,lat,lon,distanceKm){
 const lst=norm(sidereal(t)+lon);
 let x=cos(dec)*cos(ra),y=cos(dec)*sin(ra),z=sin(dec);
 // approximate topocentric correction for Moon, spherical observer at sea level
 if(distanceKm){x-=R*cos(lat)*cos(lst)/distanceKm;y-=R*cos(lat)*sin(lst)/distanceKm;z-=R*sin(lat)/distanceKm;}
 const topRA=atan2(y,x),topDec=atan2(z,Math.hypot(x,y)),ha=signed(lst-topRA);
 const alt=asin(sin(lat)*sin(topDec)+cos(lat)*cos(topDec)*cos(ha));
 const east=-cos(topDec)*sin(ha),north=sin(topDec)*cos(lat)-cos(topDec)*sin(lat)*cos(ha);
 return {alt,az:Math.hypot(east,north)<1e-9?null:norm(atan2(east,north))};
}
function moon(t,s,lat,lon){
 // Truncated low-precision lunar series, diagnostic only — not an ephemeris reference.
 const d=jd(t)-2451545;
 const L=norm(218.3164477+13.17639648*d), M=norm(134.9633964+13.06499295*d);
 const F=norm(93.272095+13.22935024*d), D=norm(297.8501921+12.19074912*d), Ms=norm(357.5291092+0.98560028*d);
 const l=L+6.289*sin(M)+1.274*sin(2*D-M)+0.658*sin(2*D)+0.214*sin(2*M)-0.186*sin(Ms)-0.114*sin(2*F);
 const b=5.128*sin(F)+0.280*sin(M+F)+0.277*sin(M-F)+0.173*sin(2*D-F)+0.055*sin(2*D-M+F)+0.046*sin(2*D-M-F);
 const dist=385000.56-20905*cos(M)-3699*cos(2*D-M)-2956*cos(2*D)-570*cos(2*M);
 const x=cos(b)*cos(l), y=cos(b)*sin(l)*cos(s.eps)-sin(b)*sin(s.eps),z=cos(b)*sin(l)*sin(s.eps)+sin(b)*cos(s.eps);
 const p=horizontal(atan2(y,x),asin(z),t,lat,lon,dist);
 // Illumination approximation from geocentric elongation (Sun effectively infinitely distant).
 return {...p,illum:50*(1-cos(b)*cos(l-s.lambda))};
}
function alt(t,lat,lon){const s=solar(t);return asin(sin(lat)*sin(s.dec)+cos(lat)*cos(s.dec)*cos(sidereal(t)+lon-s.ra));}
function parseDate(s){if(!/^\d{4}-\d{2}-\d{2}$/.test(s))throw Error('تاريخ غير صالح');const t=Date.parse(s+'T00:00:00Z');if(!Number.isFinite(t)||new Date(t).toISOString().slice(0,10)!==s||s<'2000-01-01'||s>'2099-12-31')throw Error('اختر تاريخًا بين 2000 و2099');return t;}
function events(start,end,lat,lon){
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)throw Error('إحداثيات غير صالحة');
 const out=[],step=15*60000;
 let a=start,fa=alt(a,lat,lon)-H0;
 while(a<end){
  const b=Math.min(a+step,end),fb=alt(b,lat,lon)-H0;
  if((fa<0&&fb>=0)||(fa>=0&&fb<0)){
   const rise=fa<0;let lo=a,hi=b;
   for(let i=0;i<18;i++){const mid=(lo+hi)/2, fm=alt(mid,lat,lon)-H0;if((fm>=0)===rise)hi=mid;else lo=mid;}
   out.push({t:(lo+hi)/2,type:rise?'rise':'set'});
  }
  a=b;fa=fb;
 }
 return out;
}
const cities=[
 ['kaaba','الكعبة المكرمة','السعودية',21.4225,39.8262],
 ['algiers','الجزائر العاصمة','الجزائر',36.7538,3.0588],['ghardaia','غرداية','الجزائر',32.4909,3.6735],['tebessa','تبسة','الجزائر',35.4042,8.1242],['tindouf','تندوف','الجزائر',27.6742,-8.1474],['tamanrasset','تمنراست','الجزائر',22.786,5.5228],
 ['cairo','القاهرة','مصر',30.0444,31.2357],['tripoli','طرابلس','ليبيا',32.8872,13.1913],['casablanca','الدار البيضاء','المغرب',33.5731,-7.5898],['tunis','تونس','تونس',36.8065,10.1815],
 ['dakar','داكار','السنغال',14.7167,-17.4677],['nairobi','نيروبي','كينيا',-1.2921,36.8219],['cape','كيب تاون','جنوب أفريقيا',-33.9249,18.4241],
 ['istanbul','إسطنبول','تركيا',41.0082,28.9784],['dubai','دبي','الإمارات',25.2048,55.2708],['riyadh','الرياض','السعودية',24.7136,46.6753],
 ['london','لندن','المملكة المتحدة',51.5074,-0.1278],['paris','باريس','فرنسا',48.8566,2.3522],['madrid','مدريد','إسبانيا',40.4168,-3.7038],['rome','روما','إيطاليا',41.9028,12.4964],['moscow','موسكو','روسيا',55.7558,37.6173],['tromso','ترومسو','النرويج',69.6492,18.9553],
 ['delhi','نيودلهي','الهند',28.6139,77.2090],['jakarta','جاكرتا','إندونيسيا',-6.2088,106.8456],['beijing','بكين','الصين',39.9042,116.4074],['tokyo','طوكيو','اليابان',35.6762,139.6503],['singapore','سنغافورة','سنغافورة',1.3521,103.8198],['sydney','سيدني','أستراليا',-33.8688,151.2093],['auckland','أوكلاند','نيوزيلندا',-36.8509,174.7645],
 ['ny','نيويورك','الولايات المتحدة',40.7128,-74.0060],['la','لوس أنجلوس','الولايات المتحدة',34.0522,-118.2437],['mexico','مكسيكو','المكسيك',19.4326,-99.1332],['rio','ريو دي جانيرو','البرازيل',-22.9068,-43.1729],['buenos','بوينس آيرس','الأرجنتين',-34.6037,-58.3816],['lima','ليما','بيرو',-12.0464,-77.0428],['honolulu','هونولولو','الولايات المتحدة',21.3069,-157.8583]
 ].map(([id,name,country,lat,lon])=>({id,name,country,lat,lon}));
function reference(date){
 const start=parseDate(date),k=cities[0],sets=events(start,start+DAY,k.lat,k.lon).filter(e=>e.type==='set');
 if(sets.length!==1)throw Error('لم يحدد غروب مكة لهذا اليوم');return sets[0].t;
}
function cycle(ref,p){
 const ev=events(ref-50*H,ref+13*H,p.lat,p.lon);
 const sets=ev.filter(e=>e.type==='set'&&Math.abs(e.t-ref)<=12*H).sort((a,b)=>Math.abs(a.t-ref)-Math.abs(b.t-ref));
 if(!sets.length)return {status:'NO_SUNSET_IN_WINDOW'};
 if(sets.length>1&&Math.abs(Math.abs(sets[0].t-ref)-Math.abs(sets[1].t-ref))<60000)return {status:'AMBIGUOUS_SUNSET'};
 const S1=sets[0].t,prev=ev.filter(e=>e.type==='set'&&e.t<S1).pop();
 const Hg=p.id==='kaaba'?0:-15*(S1-ref)/H;
 if(!prev)return {status:'INCOMPLETE_CYCLE',S1,Hg};
 const S0=prev.t,rises=ev.filter(e=>e.type==='rise'&&e.t>S0&&e.t<S1);
 if(rises.length!==1||S1-S0>36*H)return {status:'INCOMPLETE_CYCLE',S1,Hg};
 const R1=rises[0].t,N=(R1-S0)/H,D=(S1-R1)/H,T=N+D;
 return {status:'OK',S0,R1,S1,Hg,N,D,T,omegaN:360*N/T,omegaD:360*D/T};
}
function row(ref,t,p,s=solar(t)){
 const c=cycle(ref,p);
 return {...p,...c,utc:t,declination:s.dec,sun:horizontal(s.ra,s.dec,t,p.lat,p.lon),moon:moon(t,s,p.lat,p.lon)};
}
function matrix(date,time=null,points=cities){
 const ref=reference(date);
 const t=time==null?ref:time;
 if(!Number.isFinite(t))throw Error('وقت غير صالح');
 const s=solar(t);return {date,ref,t,rows:points.map(p=>row(ref,t,p,s))};
}
function match(rows,q,tolerances){
 const keys=Object.keys(q).filter(k=>q[k]!=null);
 if(!keys.length)return [];
 const vals=(r,k)=>k==='Hg'?r.Hg:k==='omegaD'?r.omegaD:k==='sunAlt'?r.sun.alt:k==='sunAz'?r.sun.az:k==='moonAlt'?r.moon.alt:k==='moonAz'?r.moon.az:r.moon.illum;
 return rows.map(r=>{
  let score=0;
  for(const k of keys){const v=vals(r,k);if(v==null)return null;const diff=(k==='sunAz'||k==='moonAz')?Math.abs(signed(v-q[k])):Math.abs(v-q[k]);if(diff>tolerances[k])return null;score+=(diff/tolerances[k])**2;}
  return {row:r,score:Math.sqrt(score/keys.length)};
 }).filter(Boolean).sort((a,b)=>a.score-b.score);
}
return {H,DAY,H0,cities,solar,alt,events,cycle,row,matrix,reference,match,parseDate,signed};
});
