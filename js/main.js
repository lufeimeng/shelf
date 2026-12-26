'use strict';
const $=q=>document.querySelector(q), $$=q=>[...document.querySelectorAll(q)];
const dialog=$('#panel'), key='crbk.tracker.'+document.body.classList[0]+'.v1';
const by=id=>shows.find(x=>x.slug===id), pad=n=>String(n).padStart(2,'0');
const day=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const today=()=>day(new Date()), offset=(date,n)=>{const d=new Date(date+'T12:00');d.setDate(d.getDate()+n);return day(d)};
const fmt=sec=>!sec?'0 分钟':(sec>=3600?Math.floor(sec/3600)+'时':'')+(sec%3600>=60?Math.floor(sec%3600/60)+'分':'')+(sec%60?sec%60+'秒':'');
const start=()=>({version:1,records:{},plans:[]});
let db=start(), temp=false, date=today(), filter='all', slide='', timer, lastDay=today();
function validate(o){
 if(!o||o.version!==1||!o.records||typeof o.records!=='object'||Array.isArray(o.records)||!Array.isArray(o.plans))throw Error();
 const clean=start(), seen=new Set();
 for(const [s,a] of Object.entries(o.records)){
  const x=by(s);
  if(!x||typeof a.heart!=='boolean'||!Array.isArray(a.done)||new Set(a.done).size!==a.done.length||!a.done.every(n=>Number.isInteger(n)&&n>0&&n<=x.eps)||!Number.isSafeInteger(a.last)||!Number.isInteger(a.size)||a.size<1||a.size>x.eps)throw Error();
  clean.records[s]={heart:a.heart,done:a.done,last:a.last,size:a.size};
 }
 for(const {id,ep,when,time} of o.plans){
  const a=clean.records[id];
  if(!by(id)||!a||!Number.isInteger(ep)||ep<1||ep>by(id).eps||a.done.includes(ep)||seen.has(id+'-'+ep)||typeof when!=='string'||!/^\d{4}-\d\d-\d\d$/.test(when)||offset(when,0)!==when||typeof time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))throw Error();
  clean.plans.push({id,ep,when,time});seen.add(id+'-'+ep);
 }
 return clean;
}
function warn(){
 temp=true;$('#notice').hidden=false;$('#notice').textContent='本地存储不可用或旧数据无法读取。当前仅临时保存，请及时导出备份。';
}
function read(){try{const raw=localStorage.getItem(key);db=raw?validate(JSON.parse(raw)):start()}catch{warn()}}
function save(){if(!temp)try{localStorage.setItem(key,JSON.stringify(db))}catch{warn()}render()}
function toast(t){clearTimeout(timer);const box=$('#toast');box.textContent=t;box.hidden=false;timer=setTimeout(()=>box.hidden=true,2800)}
const rec=x=>db.records[x.slug]||{done:[],heart:false,last:0,size:x.eps};
function edit(x){return db.records[x.slug]??=rec(x)}
const count=x=>rec(x).done.length, left=x=>x.eps-count(x);
const has=x=>rec(x).heart||count(x)>0||db.plans.some(p=>p.id===x.slug);
const news=x=>has(x)&&x.eps>rec(x).size;
const next=x=>Array.from({length:x.eps},(_,i)=>i+1).find(n=>!rec(x).done.includes(n));
const state=x=>left(x)?(count(x)?'续看第 '+next(x)+' 集':'未开始'):(x.state==='完结'?'已看完':'已追平');
const bar=x=>'<progress value="'+count(x)+'" max="'+x.eps+'"></progress>';
const latest=()=>shows.filter(x=>count(x)&&left(x)).sort((a,b)=>rec(b).last-rec(a).last)[0];
function btn(act,label,k='',id='',cls='',extra=''){
 return '<button type="button" class="'+cls+'" data-act="'+act+'" data-id="'+id+'" '+extra+'>'+(icons[k]||'')+label+'</button>'
}
const heart=x=>btn('heart',rec(x).heart?'已收藏':'收藏','heart',x.slug,'soft','aria-pressed="'+rec(x).heart+'"');
function squares(x){
 return '<div class="squares">'+Array.from({length:x.eps},(_,i)=>btn('ep',i+1,'',x.slug,'','data-ep="'+(i+1)+'" aria-label="'+x.title+' 第 '+(i+1)+' 集已看" aria-pressed="'+rec(x).done.includes(i+1)+'"')).join('')+'</div>'
}
function feature(){
 const recent=latest(),list=[...new Set([...(recent?[recent.slug]:[]),'twins','door','seal','empress'])];
 const x=by(slide)||recent||by('twins'),s=x.slug;
 const img=['twins','door','seal','empress'].includes(s)?'wide-'+s:s;
 $('#feature').innerHTML='<img src="img/'+img+'.webp" alt=""><div class="story"><h1>成人短剧　/　'+(recent===x?'继续追剧':'本期选片')+'</h1><h2><a href="'+s+'.html">'+x.title+'</a></h2><b>'+x.tags.join(' · ')+'　　 '+x.status+'　　 '+x.duration+' / 集</b><p>'+(count(x)?state(x)+'　·　已看 '+count(x)+' / '+x.eps+' 集，预计还剩 '+fmt(x.sec*left(x))+bar(x):x.intro)+'</p><div class="actions">'+btn('track',count(x)?'继续记录':'开始记录','play',s,'primary')+heart(x)+btn('plan','排计划','date',s,'soft')+'</div></div><div class="pager"><span>'+pad(list.indexOf(s)+1)+'　/　'+pad(list.length)+'</span>'+[-1,1].map(d=>btn('slide','',d<0?'back':'next',list[(list.indexOf(s)+d+list.length)%list.length],'','aria-label="'+(d<0?'上一部':'下一部')+'"')).join('')+'</div>'
}
function stats(){
 const all=shows.filter(has), sum=f=>all.reduce((t,x)=>t+f(x),0);
 if($('#meter')){
 const num=sum(count),total=sum(x=>x.eps),perc=total?Math.round(100*num/total):0;
 $('#meter').innerHTML='<div class="ring"><strong>'+perc+'%</strong><span>完成进度</span></div><div class="nums">'+[['已看集数',num+' / '+total],['追踪作品',all.length+' 部'],['估计已看',fmt(sum(x=>x.sec*count(x)))],['预计剩余',fmt(sum(x=>x.sec*left(x)))]].map(([t,n])=>'<div><small>'+t+'</small><strong>'+n+'</strong></div>').join('')+'</div>';
 $('.ring').style.setProperty('--perc',perc+'%')
 }
 if($('#shelftext')){
 const saved=shows.filter(x=>rec(x).heart);
 $('#shelftext').textContent=saved.length?'已收藏 '+saved.length+' 部　·　还剩 '+saved.reduce((t,x)=>t+left(x),0)+' 集待看':'点亮封面上的心形，把想看的故事收在一起。';
 }
}
function filtered(){
 const term=$('#query').value.trim().toLowerCase(),genre=$('#genre').value,budget=Number($('#budget').value)*60;
 const match={all:()=>true,heart:x=>rec(x).heart,watch:x=>count(x)&&left(x),new:news,done:x=>!left(x),end:x=>x.state==='完结'};
 let n=0;
 const sort=$('#sort').value;
 const order=[...shows].sort((a,b)=>[null,b.date.localeCompare(a.date),Number(b.state==='完结')-Number(a.state==='完结')||a.title.localeCompare(b.title,'zh'),a.sec-b.sec,b.eps-a.eps][sort]);
 for(const x of order){
  const card=$('[data-show="'+x.slug+'"]');
  card.hidden=!match[filter](x)||!!(budget&&x.sec>budget)||!!(genre&&!x.tags.includes(genre))||![x.title,x.aliases,x.maker,...x.tags].join(' ').toLowerCase().includes(term);
  if(!card.hidden)n++;
  const h=card.querySelector('.heart');
  h.setAttribute('aria-pressed',rec(x).heart);
  h.setAttribute('aria-label',(rec(x).heart?'取消收藏':'收藏')+x.title);
  const label=news(x)?'新增 '+(x.eps-rec(x).size)+' 集':budget&&left(x)?'可看 '+Math.min(left(x),Math.floor(budget/x.sec))+' 集':state(x);
  card.querySelector('.run').innerHTML='<div class="line"><span>'+label+'</span><span>'+count(x)+' / '+x.eps+' 集</span></div>'+($('#meter')?squares(x):bar(x));
  $('.grid').append(card);
 }
 const changed=shows.filter(news).length;
 $('#filters [data-id=new]').textContent='有新集'+(changed?' ('+changed+')':'');
 $$('#filters button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.id===filter));
 $('#empty').hidden=n>0;
 $('#empty').innerHTML='<p>'+(!term&&!genre&&!budget?({heart:'还没有收藏，先从全部作品里选一部。',new:'目前没有新收录的分集。',watch:'勾选看过的集数后，未追平的作品会出现在这里。',done:'看完当前收录集数的作品会出现在这里。'}[filter]||'没有匹配的作品。'):'没有符合当前条件的作品。')+'</p>'+btn('clear','查看全部作品','','','soft')
}
function planRow(p){
 const x=by(p.id),stale=p.when<today();
 const attr='data-ep="'+p.ep+'"';
 return '<div class="task"><img src="img/'+p.id+'.webp" alt=""><div><strong>'+x.title+' · 第 '+p.ep+' 集</strong><small>'+(stale?'已过期 · ':'')+p.when+'　'+p.time+'　约 '+fmt(x.sec)+'</small></div><div class="actions">'+btn('ep','已看','check',p.id,'soft',attr)+btn('plan','改期','date',p.id,'plain',attr)+btn('remove','移除','close',p.id,'plain',attr)+'</div></div>'
}
function plans(){
 const sorted=[...db.plans].sort((a,b)=>(a.when+a.time).localeCompare(b.when+b.time));
 $('#plans').innerHTML=sorted.length?sorted.map(planRow).join(''):'<p>还没有计划。可以从短剧库选一集，安排到合适的日期。</p>';
 if(!$('#week'))return;
 const chosen=sorted.filter(a=>a.when===date);
 const begin=offset(date,-((new Date(date+'T12:00').getDay()+6)%7));
 $('#week').innerHTML='<div class="line"><b>'+date.slice(0,4)+' 年 '+Number(date.slice(5,7))+' 月</b><div class="actions">'+btn('day','','back',offset(date,-7),'','aria-label="上一周"')+btn('day','今天','',today())+btn('day','','next',offset(date,7),'','aria-label="下一周"')+'</div></div><div class="days">'+[...'一二三四五六日'].map((a,i)=>{
  const d=offset(begin,i);return btn('day','周'+a+'<strong>'+d.slice(-2)+'</strong><i>'+(sorted.filter(p=>p.when===d).length||'')+'</i>','',d,'','aria-pressed="'+(d===date)+'"')
 }).join('')+'</div><div class="dayinfo"><div><b>'+date.slice(5).replace('-',' / ')+'　'+(chosen.length?chosen.length+' 集 · 约 '+fmt(chosen.reduce((a,p)=>a+by(p.id).sec,0)):'暂无安排')+'</b><small>'+(chosen.map(p=>p.time+' '+by(p.id).title+' 第 '+p.ep+' 集').join('　')||'选中日期后即可添加当天计划')+'</small></div>'+(date>=today()?btn('plan','排入当天','plus','','soft'):'')+'</div>'
}
function render(){if($('#feature'))feature();stats();filtered();plans()}
function openBox(title,content){
 dialog.innerHTML='<div class="line"><h2 id="dialogtitle">'+title+'</h2>'+btn('close','','close','','plain','aria-label="关闭"')+'</div>'+content;
 if(!dialog.open)dialog.showModal()
}
function track(x){
 const s=x.slug;
 if(news(x)){edit(x).size=x.eps;save()}
 openBox(x.title,'<p>'+x.status+'　·　单集 '+x.duration+'</p><div class="line"><b>'+state(x)+'</b><span>'+count(x)+' / '+x.eps+' 集</span></div>'+bar(x)+'<p>点选已看集数，再点一次可撤销。</p>'+squares(x)+'<p>预计还剩 '+fmt(left(x)*x.sec)+'　·　'+(temp?'临时记录':'自动保存在本机')+'</p><div class="actions">'+(left(x)?btn('ep','看完第 '+next(x)+' 集','check',s,'primary','data-ep="'+next(x)+'"')+btn('plan','排计划','date',s,'soft'):'')+heart(x)+'</div><div class="line bottom"><a href="'+s+'.html">分集用时表 '+icons.more+'</a>'+(count(x)?btn('reset','重置进度','',s,'plain'):'')+'</div>')
}
function schedule(id,ep){
 const valid=shows.filter(left);
 if(!valid.length){openBox('观看计划','<p>已看完本期所有集数。下次补录新集后可继续安排。</p>');return}
 const fixed=ep?db.plans.find(p=>p.id===id&&p.ep===ep):null;
 if(id&&!left(by(id))){openBox('已追平','<p>这部作品的现有集数均已看完。</p>'+btn('track','管理进度','',id,'primary')+btn('plan','选择其他作品','','','plain'));return}
 openBox(ep?'调整计划':'添加观看计划','<form id="schedule"><label>作品<select id="title" '+(ep?'disabled':'')+'>'+valid.map(x=>'<option value="'+x.slug+'" '+(id===x.slug?'selected':'')+'>'+x.title+'</option>').join('')+'</select></label><label>未看集数<select id="episode" '+(ep?'disabled':'')+'></select></label><div class="pair"><label>日期<input type="date" required min="'+today()+'" max="9999-12-31" value="'+(fixed&&fixed.when>=today()?fixed.when:date<today()?today():date)+'"></label><label>时间<input type="time" required value="'+(fixed?fixed.time:'20:00')+'"></label></div><p id="hint"></p><button class="primary">保存计划</button></form>');
 const pick=()=>{
  const x=by($('#title').value);
  const opts=Array.from({length:x.eps},(_,i)=>i+1).filter(n=>!rec(x).done.includes(n));
  const choice=ep||opts.find(n=>!db.plans.some(p=>p.id===x.slug&&p.ep===n))||opts[0];
  $('#episode').innerHTML=opts.map(n=>'<option value="'+n+'" '+(n===choice?'selected':'')+'>第 '+n+' 集</option>').join('');hint()
 };
 function hint(){
  const x=by($('#title').value),old=db.plans.find(p=>p.id===x.slug&&p.ep===Number($('#episode').value));
  $('#hint').textContent='预计用时 '+fmt(x.sec)+(old?'。已安排于 '+old.when+' '+old.time+'，保存将改期。':'。按本地时间记录，不发送通知。')
 }
 $('#title').onchange=pick;$('#episode').onchange=hint;pick();
 $('#schedule').onsubmit=e=>{
  e.preventDefault();
  const id=$('#title').value,ep=Number($('#episode').value),when=$('input[type=date]').value,time=$('input[type=time]').value;
  if(when<today())return;
  if(db.plans.some(p=>p.when===when&&p.time===time&&(p.id!==id||p.ep!==ep))&&!confirm('同一时间已有其他计划，仍然保存吗？'))return;
  edit(by(id));unplan(id,ep);db.plans.push({id,ep,when,time});date=when;dialog.close();save();toast('已安排在 '+date+' '+time)
 }
}
function unplan(id,ep){db.plans=db.plans.filter(p=>p.id!==id||p.ep!==ep)}
function backup(){
 openBox('数据管理','<p>收藏、观看计划和进度仅存于此浏览器。换设备前请导出备份，并妥善保管。</p><div class="actions">'+btn('export','导出备份','backup','','primary')+btn('import','导入备份','','','soft')+'<input type="file" id="file" accept=".json" hidden></div><p id="result" role="status"></p>'+btn('wipe','清空个人数据','','','plain'));
 $('#file').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;e.target.value='';
 try{
  if(f.size>2000000)throw Error();
  const loaded=validate(JSON.parse(await f.text()));
  if(!confirm('导入会覆盖本版现有记录，确定继续吗？'))return;
  db=loaded;slide='';dialog.close();save();toast('已导入备份')
 }catch{if($('#result'))$('#result').textContent='无法导入，请检查格式、大小或作品集数是否兼容。'}
 }
}
function clear(){filter='all';$('#genre').value=$('#query').value='';$('#budget').value='0'}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-act]');if(!b)return;
 const {act,id}=b.dataset,x=by(id),ep=Number(b.dataset.ep);
 switch(act){
 case 'track':track(x);break;
 case 'slide':slide=id;feature();break;
 case 'clear':clear();filtered();break;
 case 'shelf':clear();filter='heart';filtered();$('#catalog').scrollIntoView();break;
 case 'filter':filter=id;filtered();break;
 case 'day':date=id;plans();break;
 case 'plan':schedule(id,ep);break;
 case 'remove':unplan(id,ep);save();toast('已移除计划');break;
 case 'close':dialog.close();break;
 case 'backup':backup();break;
 case 'export':{
  const a=document.createElement('a');a.download='drama-'+today()+'.json';a.href=URL.createObjectURL(new Blob([JSON.stringify(db)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);break
 }
 case 'import':$('#file').click();break;
 case 'wipe':if(confirm('清空本版收藏、进度和计划？此操作无法撤销。')){try{localStorage.removeItem(key);temp=false;$('#notice').hidden=true}catch{warn()}db=start();slide='';clear();dialog.close();save();toast(temp?'只能清空当前会话记录':'记录已清空')}break;
 case 'heart':edit(x).heart=!rec(x).heart;save();if(dialog.open)track(x);else toast(rec(x).heart?'已加入收藏':'已取消收藏');break;
 case 'reset':if(confirm('清除本剧所有已看标记？')){edit(x).done=[];slide='';save();track(x)}break;
 case 'ep':{
  const a=edit(x),watched=a.done.includes(ep);
  if(watched)a.done=a.done.filter(n=>n!==ep);
  else{a.done.push(ep);unplan(id,ep)}
  a.last=Date.now();a.size=x.eps;slide='';save();
  if(dialog.open)track(x);else toast((watched?'已撤销第 ':'已看第 ')+ep+' 集 · '+x.title);
  break
 }
 }
});
function deep(){
 const m=location.hash.match(/^#(plan|track)-([a-z0-9-]+)$/);
 if(m&&by(m[2])){
  if(m[1]==='plan')schedule(m[2]);else track(by(m[2]));
  try{history.replaceState(null,'',location.href.split('#')[0])}catch{}
 }
}
$('#query').oninput=filtered;
for(const a of $$('.options select'))a.onchange=filtered;
window.addEventListener('hashchange',deep);
window.addEventListener('storage',e=>{if(!temp&&(e.key===key||!e.key)){dialog.close();read();render();toast('已同步其他标签页的更改')}});
window.addEventListener('pageshow',e=>{if(e.persisted&&!temp){dialog.close();read();render()}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&today()!==lastDay){if(date===lastDay)date=today();lastDay=today();plans()}});
read();render();deep();
