'use strict';
const D=window.DATA, M=window.MORE, N=window.NOTES;
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const md=s=>esc(s).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/\[\[(.+?)\]\]/g,'<b>$1</b>').replace(/\*(.+?)\*/g,'<i>$1</i>');
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const L='ABCD';
const day0=(d=new Date())=>Math.floor((d.getTime()-d.getTimezoneOffset()*6e4)/864e5);
const dnum=s=>Math.floor(Date.parse(s+'T00:00:00Z')/864e5);
const isoToday=()=>new Date(day0()*864e5).toISOString().slice(0,10);
const VOC=new Map(D.vocab.map(v=>[v.id,v])), QZ=new Map(D.quiz.map(q=>[q.id,q]));
const LES=new Map(D.lessons.map(l=>[l.id,l])), PACK=new Map(D.packs.map(p=>[p.id,p]));
const RD=new Map(D.reading.map(r=>[r.id,r]));
const TQ=new Map();
D.tests.forEach(t=>{t.R.p5.forEach(q=>TQ.set(q.id,q));[...t.R.p6,...t.R.p7].forEach(r=>RD.set(r.id,r))});

/* ---------- lưu trữ ---------- */
const KEY='toeic7_v1', AKEY='toeic7_auth';
const fresh=()=>({start:isoToday(),exam:'2027-01-01',done:{},srs:{},err:{},seen:{},unlock:{},log:{},upd:0});
let S=fresh();try{S=Object.assign(S,JSON.parse(localStorage.getItem(KEY)||'{}'))}catch(e){}
let auth=null;try{auth=JSON.parse(localStorage.getItem(AKEY))}catch(e){}
let cloudBase=0, cloudRest={}, syncT=null, syncMsg='';
function store(){localStorage.setItem(KEY,JSON.stringify(S))}
function save(){S.upd=Date.now();store();if(auth){clearTimeout(syncT);syncT=setTimeout(push,1500)}}
async function api(path,method,body){
  const r=await fetch('/api/'+path,{method,headers:{'Content-Type':'application/json',...(auth?{Authorization:'Bearer '+auth.token}:{})},body:body?JSON.stringify(body):undefined});
  const j=await r.json().catch(()=>({error:'Máy chủ không phản hồi'}));
  if(!r.ok){const e=new Error(j.error||r.status);e.status=r.status;throw e}return j;
}
async function pull(){
  if(!auth)return;
  try{const j=await api('progress','GET');cloudBase=j.upd||0;cloudRest=j.data||{};
    const c=cloudRest.r7;
    if(c&&c.upd>S.upd){S=Object.assign(fresh(),c);store();draw()}else if(S.upd)await push();
    syncMsg='Đã đồng bộ';
  }catch(e){syncMsg='Chưa đồng bộ: '+e.message;if(e.status===401)logout()}
}
async function push(again){
  if(!auth)return;
  try{const j=await api('progress','PUT',{data:{...cloudRest,r7:S},base:cloudBase});cloudBase=j.upd;syncMsg='Đã đồng bộ'}
  catch(e){if(e.status===409&&!again){await pull()}else syncMsg='Chưa đồng bộ: '+e.message}
}
function logout(){auth=null;cloudRest={};cloudBase=0;localStorage.removeItem(AKEY)}

/* ---------- lộ trình ---------- */
const P5=(n,topics,id)=>({id,k:'p5',n,topics,name:`Part 5: ${n} câu`,sub:topics.map(t=>D.topics[t]||t).join(', ')});
const Rev=(n,topics,id)=>({id,k:'rev',n,topics,name:`Học ngược: ${n} câu (xem đáp án trước, rồi làm lại)`,sub:topics.map(t=>D.topics[t]||t).join(', ')});
const Ls=(...ids)=>ids.map(x=>({id:'les_'+x,k:'lesson',ref:x,name:'Ngữ pháp: '+LES.get(x).title}));
const Pk=(a,b)=>{const r=[];for(let i=a;i<=b;i++){const x='v'+String(i).padStart(2,'0');r.push({id:'pack_'+x,k:'pack',ref:x,name:'Từ vựng: '+PACK.get(x).title})}return r};
const Rd=(id,ids,name)=>({id,k:'read',ids,name});
const Fam=(id,from,n)=>({id,k:'fam',from,n,name:`Họ từ (word form): ${n} câu`});
const Mix=(id,from,n)=>({id,k:'mix',from,n,name:`Cụm cố định & từ dễ nhầm: ${n} câu`});
const Para=(id,from,n)=>({id,k:'para',from,n,name:`Từ đồng nghĩa (Part 7): ${n} câu`});
const Mock=(id,test,opt)=>({id,k:'mock',test,opt,name:`Thi thử Reading đủ 100 câu · 75 phút (đề ${test.slice(1)})`});
const Nt=id=>({id:'note_'+id,k:'note',ref:id,name:'Hiểu gốc: '+N.find(n=>n.id===id).title});
const PLAN=[
 {t:'Đo trình độ + nền móng',tasks:[{id:'diag',k:'diag',name:'Kiểm tra đầu vào: 30 câu Part 5 (10 phút)'},Nt('roots'),Nt('other'),...Ls('wordform','tense','art'),...Pk(1,5),Fam('fam1',0,20),P5(25,['wordform','tense','art'],'p5_1')]},
 {t:'Giới từ, liên từ, chủ vị, bị động',tasks:[Nt('inonat'),...Ls('prep','conj','agree','passive'),...Pk(6,11),Mix('mix1',0,20),P5(40,['prep','conj','agree','passive'],'p5_2'),Rd('rd2',['rp6_1','rp6_2','p7_single_01','p7_single_02'],'Đọc: 2 bài Part 6 + 2 bài Part 7'),Rd('rd2b',['p6_01','p6_02'],'Đọc thêm: 2 bài Part 6')]},
 {t:'Câu điều kiện, quan hệ, V-ing/To V',tasks:[Nt('ing-to'),...Ls('cond','rel','ger','comp','modal'),...Pk(12,17),Fam('fam2',20,20),P5(40,['cond','rel','ger','comp','modal'],'p5_3'),Rev(20,['prep','conj','tense','passive'],'rev3'),Rd('rd3',['p6_03','p7_single_03','p7_single_04','p7_single_05'],'Đọc: 1 bài Part 6 + 3 bài Part 7')]},
 {t:'Bẫy nâng cao + từ đồng nghĩa',tasks:[Nt('phrases'),...Ls('np','colloc','part','inv','subj','reduce'),...Pk(18,23),Para('para1',0,30),P5(40,['np','colloc','part','inv','subj','reduce','vocab'],'p5_4'),Rd('rd4',['p6_04','rp6_3','p7_single_06','rp7s_1','rp7s_2','p7_double_01'],'Đọc: 2 bài Part 6 + 4 bài Part 7')]},
 {t:'Hoàn tất ngữ pháp, tăng tốc Part 7',tasks:[Nt('idioms'),...Ls('pair','nclause','ever','caus'),...Pk(24,28),Mix('mix2',20,20),Para('para2',30,30),Fam('fam3',40,20),P5(40,['pair','nclause','ever','caus','pron','vocab'],'p5_5'),Rd('rd5',['rp6_4','rp7s_3','rp7s_4','rp7s_5','p7_double_02','rp7d_1'],'Đọc: 1 bài Part 6 + 5 bài Part 7')]},
 {t:'Thi thử + sửa lỗi',tasks:[...Ls('timecl','advpos','prepphr'),...Pk(29,32),Mock('mock2','t2'),{id:'err6',k:'err',name:'Làm lại hết câu trong Sổ lỗi sai'},Para('para3',60,17)]},
 {t:'Chốt sổ trước ngày thi',tasks:[{id:'err7',k:'err',name:'Sổ lỗi sai: dọn sạch'},{id:'weak7',k:'weak',name:'Ôn từ đến hạn và từ hay quên'},Rd('rd7',['rp7d_2','rp7t_1','rp7t_2','rp7t_3'],'Đọc: 4 bài Part 7 đoạn đôi/ba'),Rev(30,['wordform','prep','conj','tense','vocab'],'rev7'),Mock('mock3','t3',true)]}
];
const NEED={p5:70,rev:80,fam:70,mix:70,para:70,read:70,pack:80,lesson:70,note:70};
const isDone=id=>!!S.done[id]?.ok;
const dayDone=i=>PLAN[i].tasks.every(t=>t.opt||isDone(t.id));
const isOpen=i=>i===0||!!S.unlock[i]||dayDone(i-1);
const curDay=()=>{const i=PLAN.findIndex((_,i)=>!dayDone(i));return i<0?6:i};
function mark(task,ok,tot,done){
  if(!task)return;const pct=tot?Math.round(ok/tot*100):100;const old=S.done[task.id]||{};
  const pass=done??pct>=(NEED[task.k]||0);
  S.done[task.id]={pct,best:Math.max(pct,old.best||0),ok:old.ok||pass,at:isoToday()};save();return pass;
}

/* ---------- ghi nhận đúng/sai ---------- */
function record(key,right){
  S.log[isoToday()]=(S.log[isoToday()]||0)+1;
  if(key){if(!right)S.err[key]={ok:0,n:(S.err[key]?.n||0)+1};
    else if(S.err[key]){if(++S.err[key].ok>=2)delete S.err[key]}}
}
function srs(id,right){const r=S.srs[id]||{b:0};r.b=right?Math.min(r.b+1,5):0;r.due=day0()+[0,1,2,4,7,14][r.b];S.srs[id]=r}

/* ---------- tạo câu hỏi ---------- */
const remix=it=>it.type!=='type'&&/^(fam|mix|para|w|n):/.test(it.key||'')?mixed(it):it; // câu Part 5/đọc giữ nguyên thứ tự vì lời giải ghi (A)(B)(C)(D)
const fromQ=(q,key)=>({key,q:q.q,o:q.o,a:q.a,e:q.e,tr:q.tr,topic:q.t});
const mixed=it=>{const idx=shuffle(it.o.map((_,i)=>i));return {...it,o:idx.map(i=>it.o[i]),a:idx.indexOf(it.a)}};
function famItem(i){const f=M.fam[i],names=['danh từ','động từ','tính từ','trạng từ'],
  hint=['Ô trống đứng ở vị trí danh từ (sau mạo từ, sở hữu, tính từ, hoặc làm chủ ngữ).','Cần động từ: sau to / will / please / should.','Cần tính từ: trước danh từ hoặc sau be / become / seem.','Cần trạng từ: bổ nghĩa cho động từ, tính từ hoặc cả câu.'][f.a];
  const o=f.f.filter(x=>x!=='—');
  return mixed({key:'fam:'+i,q:f.q,o,a:o.indexOf(f.f[f.a]),e:`${f.f[f.a]} là ${names[f.a]} (${f.vi}). ${hint}\nHọ từ: `+f.f.map((x,k)=>x==='—'?null:`${x} (${names[k]})`).filter(Boolean).join(' · ')})}
const mixItem=i=>mixed({key:'mix:'+i,...M.mix[i]});
function paraItem(i){const [a,b,vi]=M.para[i];
  const others=shuffle(M.para.filter((_,k)=>k!==i)).slice(0,3).map(x=>x[1]);
  return mixed({key:'para:'+i,q:`Trong bài viết "${a}" (${vi}). Đáp án nào diễn đạt lại đúng nghĩa?`,o:[b,...others],a:0,e:`${a} = ${b} (${vi})`})}
const vocabInfo=v=>`${v.w} (${v.pos}) ${v.ipa?'/'+v.ipa+'/ ':''}: ${v.vi}\n${v.ex}${v.exvi?'\n'+v.exvi:''}${v.col?'\nCụm: '+v.col:''}${v.syn?'\nĐồng nghĩa: '+v.syn:''}`;
function distract(v,field){
  const same=D.vocab.filter(x=>x.id!==v.id&&x.pos===v.pos&&x[field]!==v[field]);
  return shuffle(same.length>9?same:D.vocab.filter(x=>x.id!==v.id)).slice(0,3).map(x=>x[field]);
}
const meanItem=v=>mixed({key:'w:'+v.id,vid:v.id,q:`"${v.w}" nghĩa là gì?`,o:[v.vi,...distract(v,'vi')],a:0,e:vocabInfo(v)});
const wordItem=v=>mixed({key:'w:'+v.id,vid:v.id,q:`Từ nào nghĩa là: ${v.vi}?`,o:[v.w,...distract(v,'w')],a:0,e:vocabInfo(v)});
function fillItem(v){
  const stem=v.w.toLowerCase().slice(0,Math.max(3,v.w.length-2));
  const re=new RegExp('\\b'+stem.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'[a-z]*','i');
  const m=!v.w.includes(' ')&&v.ex.match(re);
  if(!m)return wordItem(v);
  return {key:'w:'+v.id,vid:v.id,type:'type',ans:m[0],q:v.ex.replace(m[0],'______')+`\n\n${v.exvi||''}\nGợi ý: ${v.vi} · bắt đầu bằng "${m[0][0]}" · ${m[0].length} chữ cái`,e:vocabInfo(v)};
}
function lessonItems(l){return [...l.steps.flatMap(s=>s.checks||[]).map((c,i)=>mixed({key:`l:${l.id}:c:${i}`,...c})),...l.easy.map((c,i)=>mixed({key:`l:${l.id}:e:${i}`,...c}))]}
const noteItem=(n,i)=>{const [q,o,a,e]=n.quiz[i];return mixed({key:`n:${n.id}:${i}`,q,o,a,e})};
const noteItems=n=>n.quiz.map((_,i)=>noteItem(n,i));
function itemByKey(key){
  const [k,a,b,c]=key.split(':');
  if(k==='q'){const q=QZ.get(a)||TQ.get(a);return q&&fromQ(q,key)}
  if(k==='n'){const n=N.find(x=>x.id===a);return n&&n.quiz[b]&&noteItem(n,+b)}
  if(k==='fam')return M.fam[a]&&famItem(+a);
  if(k==='mix')return M.mix[a]&&mixItem(+a);
  if(k==='para')return M.para[a]&&paraItem(+a);
  if(k==='w'){const v=VOC.get(key.slice(2));return v&&fillItem(v)}
  if(k==='l'){const l=LES.get(a);if(!l)return;const x=b==='c'?l.steps.flatMap(s=>s.checks||[])[c]:l.easy[c];return x&&mixed({key,...x})}
  if(k==='r'){const r=RD.get(a),q=r?.questions[b];return q&&{key,passage:r.passage,q:q.q,o:q.options,a:q.answerIdx,e:q.explain}}
}
function pickP5(n,topics){
  const pool=D.quiz.filter(q=>!topics||topics.includes(q.t));
  const sorted=shuffle(pool).sort((a,b)=>(S.seen[a.id]||0)-(S.seen[b.id]||0));
  return shuffle(sorted.slice(0,n)).map(q=>fromQ(q,'q:'+q.id));
}

/* ---------- giao diện ---------- */
let view='home', arg=null, run=null, tick=null;
const NAV=[['home','🗓 Lộ trình'],['notes','💡 Hiểu gốc'],['vocab','🔤 Từ vựng'],['grammar','📐 Ngữ pháp'],['practice','✍️ Luyện Part 5'],['reading','📄 Part 6–7'],['mock','⏱ Thi thử'],['errors','❗ Sổ lỗi'],['guide','📎 Cẩm nang'],['account','👤 Tài khoản']];
function go(v,a=null){if(run?.exam&&!run.over&&!confirm('Đang thi. Thoát sẽ mất bài làm, bạn chắc chứ?'))return;clearInterval(tick);run=null;view=v;arg=a;draw();scrollTo(0,0)}
function draw(){
  const left=dnum(S.exam)-day0();
  $('#count').textContent=left>0?`Còn ${left} ngày đến ngày thi`:left===0?'Hôm nay thi!':'';
  $('#nav').innerHTML=NAV.map(([k,n])=>`<button class="${k===view?'on':''}" onclick="go('${k}')">${n}${k==='errors'&&Object.keys(S.err).length?` (${Object.keys(S.err).length})`:''}</button>`).join('');
  if(run)return run.draw();
  $('#app').innerHTML=V[view]();
}
const V={};
V.home=()=>{
  const all=PLAN.flatMap(d=>d.tasks).filter(t=>!t.opt), n=all.filter(t=>isDone(t.id)).length;
  const should=Math.min(7,Math.max(1,day0()-dnum(S.start)+1)), at=curDay()+1;
  const open=arg??curDay();
  return `<div class="card"><h1>Hôm nay: Ngày ${at} · ${PLAN[at-1].t}</h1>
  <div class="prog"><i style="width:${n/all.length*100}%"></i></div>
  <p class="mut">${n}/${all.length} nhiệm vụ · hôm nay đã làm ${S.log[isoToday()]||0} câu</p>
  ${should>at?`<p class="fail">Bạn đang trễ ${should-at} ngày. Làm bù ngay hôm nay.</p>`:''}
  <p class="mut">Luật: đạt đủ điểm mới tính xong (từ vựng 80%, còn lại 70%, học ngược 80%). Xong hết ngày trước mới mở ngày sau.</p></div>`+
  PLAN.map((d,i)=>{const c=d.tasks.filter(t=>isDone(t.id)).length, op=isOpen(i);
    return `<div class="card"><div class="row" style="cursor:pointer" onclick="go('home',${i===open?-1:i})"><h3>${dayDone(i)?'✅':op?'▶️':'🔒'} Ngày ${i+1}: ${d.t}</h3><span class="mut sp">${c}/${d.tasks.length}</span></div>`+
    (i===open?(op?d.tasks.map((t,j)=>{const r=S.done[t.id];return `<div class="task"><div class="n">${esc(t.name)}${t.opt?' <span class="mut">(tự chọn)</span>':''}${t.sub?`<div class="mut">${esc(t.sub)}</div>`:''}</div>${r?`<span class="${r.ok?'done':'fail'}">${r.ok?'✓':'✗'} ${r.best}%</span>`:''}<button class="${r?.ok?'':'pri'}" onclick="startTask(${i},${j})">${r?.ok?'Làm lại':r?'Thử lại':'Làm'}</button></div>`}).join(''):
      `<p class="mut">Hoàn thành Ngày ${i} trước.</p><button onclick="unlockDay(${i})">Xin mở khóa (phải ghi lý do)</button>`):'')+`</div>`}).join('');
};
function unlockDay(i){const r=prompt('Vì sao bạn muốn bỏ qua ngày trước? (ghi thật, ít nhất 10 chữ cái)');if(r&&r.trim().length>=10){S.unlock[i]=r.trim();save();draw()}else if(r!==null)alert('Lý do quá ngắn. Quay lại làm ngày trước đi.')}
function startTask(i,j){
  const t=PLAN[i].tasks[j];
  if(t.k==='diag')return startExam({title:'Kiểm tra đầu vào',minutes:10,blocks:[{qs:D.tests[0].R.p5.map(q=>fromQ(q,'q:'+q.id))}],task:t});
  if(t.k==='note')return go('note',{id:t.ref,task:t});
  if(t.k==='lesson')return go('lesson',{id:t.ref,task:t});
  if(t.k==='pack')return go('pack',{id:t.ref,task:t});
  if(t.k==='p5')return quiz(t.name,pickP5(t.n,t.topics),t);
  if(t.k==='rev')return study(t.name,pickP5(t.n,t.topics),t);
  if(t.k==='fam')return quiz(t.name,range(t.from,t.n,M.fam.length).map(famItem),t);
  if(t.k==='mix')return quiz(t.name,range(t.from,t.n,M.mix.length).map(mixItem),t);
  if(t.k==='para')return quiz(t.name,range(t.from,t.n,M.para.length).map(paraItem),t);
  if(t.k==='read')return reading(t.name,t.ids,t);
  if(t.k==='mock')return mock(t.test,t);
  if(t.k==='err')return errors(t);
  if(t.k==='weak')return weak(t);
}
const range=(from,n,len)=>shuffle([...Array(Math.max(0,Math.min(n,len-from)))].map((_,i)=>from+i));

/* ---------- làm từng câu ---------- */
function quiz(title,items,task,opt={}){
  if(!items.length){alert('Chưa có câu nào ở mục này.');mark(task,1,1);return draw()}
  let i=0,ok=0,picked=null,t0=Date.now();const wrong=[],queue=items.slice(),total=items.length;
  clearInterval(tick);
  tick=setInterval(()=>{const el=$('#tm');if(el&&picked===null){const s=(Date.now()-t0)/1000|0;el.textContent=s+'s';el.className='timer'+(s>20&&!opt.noTimer?' fail':'')}},500);
  const answer=(right,val)=>{if(picked!==null)return;picked=val;const it=queue[i];
    if(i<total){if(right)ok++;else wrong.push(it);record(it.key,right);if(it.vid)srs(it.vid,right);if(it.key?.startsWith('q:'))S.seen[it.key.slice(2)]=(S.seen[it.key.slice(2)]||0)+1;save()}
    if(!right&&opt.requeue)queue.push(remix(it));
    draw()};
  run={
    pick:k=>answer(k===queue[i].a,k),
    typed:()=>{const v=$('#typ').value.trim();if(v)answer(v.toLowerCase()===queue[i].ans.toLowerCase(),v)},
    next:()=>{if(picked===null)return;i++;picked=null;t0=Date.now();if(i>=queue.length){clearInterval(tick);finish()}else draw();scrollTo(0,0)},
    key:e=>{if(e.key==='Enter'){e.preventDefault();picked===null?(queue[i].type==='type'&&run.typed()):run.next()}else if(picked===null&&queue[i].type!=='type'){const k='1234'.indexOf(e.key);if(k>=0&&k<queue[i].o.length)run.pick(k)}},
    draw:()=>{const it=queue[i],done=picked!==null;
      const right=done&&(it.type==='type'?picked.toLowerCase()===it.ans.toLowerCase():picked===it.a);
      $('#app').innerHTML=`<div class="row"><button onclick="go(view,arg)">← Thoát</button><h3>${esc(title)}</h3><span class="sp mut">${i+1}/${queue.length}${i>=total?' (làm lại câu sai)':''} · <span id="tm" class="timer"></span></span></div>
      ${it.passage?`<div class="psg">${md(it.passage)}</div>`:''}<div class="card"><div class="q">${esc(it.q)}</div>`+
      (it.type==='type'?`<div class="row" style="margin-top:10px"><input id="typ" autocomplete="off" autocapitalize="off" spellcheck="false" ${done?'disabled':''} value="${done?esc(picked):''}" placeholder="Gõ từ còn thiếu"><button class="pri" onclick="run.typed()" ${done?'disabled':''}>Kiểm tra</button></div>`:
        it.o.map((o,k)=>`<button class="opt ${done?(k===it.a?'ok':k===picked?'no':''):''}" onclick="run.pick(${k})">(${L[k]}) ${esc(o)}</button>`).join(''))+
      (done?`<div class="why"><b class="${right?'done':'fail'}">${right?'Đúng!':'Sai. Đáp án: '+esc(it.type==='type'?it.ans:'('+L[it.a]+') '+it.o[it.a])}</b>\n${md(it.e)}${it.tr?'\n\nDịch: '+esc(it.tr):''}</div><p><button class="pri" onclick="run.next()">${i+1>=queue.length?'Xem kết quả':'Câu tiếp ⏎'}</button></p>`:'')+'</div>';
      const inp=$('#typ');if(inp&&!done)inp.focus();
    }};
  function finish(){
    if(opt.then){return opt.then(ok,total,wrong)}
    result(title,ok,total,task,wrong);
  }
  draw();
}
function result(title,ok,total,task,wrong,extra=''){
  const pct=Math.round(ok/total*100), pass=mark(task,ok,total);
  let again=wrong;
  run={key:()=>{},draw:()=>{$('#app').innerHTML=`<div class="card"><h1>${esc(title)}</h1><div class="word ${pct>=70?'done':'fail'}">${ok}/${total} (${pct}%)</div>
  ${task?`<p class="${pass?'done':'fail'}">${pass?'Đạt. Nhiệm vụ đã xong.':'Chưa đạt '+(NEED[task.k]||0)+'%. Xem lại câu sai rồi làm lại.'}</p>`:''}${extra}
  <div class="row">${again.length?`<button class="pri" onclick="run.redo()">Làm lại ${again.length} câu sai</button>`:''}<button onclick="go(view,arg)">Quay lại</button><button onclick="go('home')">Về lộ trình</button></div></div>`},
  redo:()=>quiz('Làm lại câu sai',again.map(remix),null,{requeue:true})};
  draw();
}

/* ---------- học ngược: xem đáp án trước, rồi làm lại ---------- */
function study(title,items,task){
  let i=0;clearInterval(tick);
  run={
    key:e=>{if(e.key==='Enter'){e.preventDefault();run.next()}},
    next:()=>{i++;if(i>=items.length){quiz('Làm lại (đã che đáp án)',shuffle(items),task)}else draw();scrollTo(0,0)},
    draw:()=>{const it=items[i];$('#app').innerHTML=`<div class="row"><button onclick="go(view,arg)">← Thoát</button><h3>Bước 1: đọc và hiểu vì sao</h3><span class="sp mut">${i+1}/${items.length}</span></div>
    <div class="card"><div class="q">${esc(it.q)}</div>${it.o.map((o,k)=>`<button class="opt ${k===it.a?'ok':''}">(${L[k]}) ${esc(o)}</button>`).join('')}<div class="why">${md(it.e)}${it.tr?'\n\nDịch: '+esc(it.tr):''}</div>
    <p><button class="pri" onclick="run.next()">${i+1<items.length?'Đã hiểu, câu tiếp ⏎':'Che đáp án và làm lại ⏎'}</button></p></div>`}};
  draw();
}

/* ---------- từ vựng ---------- */
V.vocab=()=>{
  const due=Object.entries(S.srs).filter(([id,r])=>r.due<=day0()&&VOC.has(id)).length;
  const tops=[...new Set(D.vocab.map(v=>v.top||'Khác'))];
  return `<div class="card"><h1>Từ vựng TOEIC</h1><p class="mut">${D.vocab.length} từ và cụm. Đã học ${Object.keys(S.srs).length}. Đến hạn ôn: ${due}.</p><div class="row"><button class="pri" onclick="weak()">Ôn từ đến hạn</button></div></div>
  <h2>32 gói cốt lõi (theo lộ trình)</h2><div class="grid">${D.packs.map(p=>`<div class="card"><h3>${esc(p.title)}</h3><p class="mut">${p.words.length} từ ${isDone('pack_'+p.id)?'· <span class="done">✓ '+S.done['pack_'+p.id].best+'%</span>':''}</p><button onclick="go('pack',{id:'${p.id}',task:{id:'pack_${p.id}',k:'pack'}})">Học</button></div>`).join('')}</div>
  <h2>Mở rộng theo chủ đề (mỗi lượt 20 từ chưa học)</h2><div class="grid">${tops.map((t,i)=>{const a=D.vocab.filter(v=>(v.top||'Khác')===t);return `<div class="card"><h3>${esc(t)}</h3><p class="mut">${a.filter(v=>S.srs[v.id]).length}/${a.length} đã học</p><button onclick="go('topic',${i})">Học 20 từ</button></div>`}).join('')}</div>`;
};
const wordTable=ws=>`<div class="tbl"><table><tr><th>Từ</th><th>Nghĩa · cụm · đồng nghĩa</th><th>Ví dụ</th></tr>${ws.map(v=>`<tr><td><b>${esc(v.w)}</b> <span class="mut">${esc(v.pos)}</span>${v.ipa?`<div class="mut">/${esc(v.ipa)}/</div>`:''}<button onclick="say(${esc(JSON.stringify(v.w))})" aria-label="Đọc từ">🔊</button></td><td>${esc(v.vi)}${v.col?`<div class="mut">${esc(v.col)}</div>`:''}${v.syn?`<div class="mut">≈ ${esc(v.syn)}</div>`:''}</td><td><i>${esc(v.ex)}</i><div class="mut">${esc(v.exvi||'')}</div></td></tr>`).join('')}</table></div>`;
function say(w){speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(w);u.lang='en-US';u.rate=.9;speechSynthesis.speak(u)}
let learnWords=[];
function drill(title,ws,task,passage){
  // 2 lượt: nhận nghĩa, rồi gõ từ vào câu ví dụ; thêm bài đọc nếu có. Câu sai lặp lại đến khi đúng.
  quiz(title+' · chọn nghĩa',shuffle(ws).map(meanItem),null,{requeue:true,noTimer:true,then:(a,b)=>
    quiz(title+' · điền từ',shuffle(ws).map(fillItem),null,{requeue:true,noTimer:true,then:(c,d,w)=>{
      if(!passage)return result(title,a+c,b+d,task,w);
      readingRun(title+' · đọc hiểu',[{id:null,title:passage.title,passage:passage.text.replace(/\[\[|\]\]/g,''),questions:passage.questions.map(q=>({q:q.q,options:q.o,answerIdx:q.a,explain:q.e}))}],null,(e,f)=>result(title,a+c+e,b+d+f,task,w,`<div class="why">${md(passage.vi)}</div>`));
    }})});
}
V.pack=()=>{const p=PACK.get(arg.id);learnWords=p.words.map(x=>VOC.get(x)).filter(Boolean);
  return `<h1>${esc(p.title)}</h1><p class="mut">Đọc kỹ bảng, đọc to từng ví dụ, rồi bấm kiểm tra. Cần 80% ở lần trả lời đầu.</p>${wordTable(learnWords)}<p><button class="pri" onclick="drill(PACK.get(arg.id).title,learnWords,arg.task,PACK.get(arg.id).passage)">Che bảng, kiểm tra ngay</button></p>`};
V.topic=()=>{const t=[...new Set(D.vocab.map(v=>v.top||'Khác'))][arg];const a=D.vocab.filter(v=>(v.top||'Khác')===t);
  const nw=a.filter(v=>!S.srs[v.id]);learnWords=(nw.length?nw:shuffle(a)).slice(0,20);
  return `<h1>${esc(t)}</h1>${wordTable(learnWords)}<p><button class="pri" onclick="drill('Từ theo chủ đề',learnWords,null)">Che bảng, kiểm tra ngay</button></p>`};
function weak(task){
  const ids=Object.entries(S.srs).filter(([id,r])=>VOC.has(id)&&(r.due<=day0()||r.b<2)).sort((a,b)=>a[1].b-b[1].b).slice(0,60).map(x=>x[0]);
  if(!ids.length){alert('Chưa có từ đến hạn.');if(task){mark(task,1,1);draw()}return}
  quiz('Ôn từ vựng',shuffle(ids.map(id=>Math.random()<.5?fillItem(VOC.get(id)):meanItem(VOC.get(id)))),null,{requeue:true,noTimer:true,then:(a,b,w)=>{if(task)mark(task,a,b,true);result('Ôn từ vựng',a,b,null,w)}});
}

/* ---------- hiểu gốc ---------- */
const groups=()=>[...new Set(N.map(n=>n.g||'Tổng hợp'))];
V.notes=()=>`<div class="card"><h1>Hiểu gốc</h1><p class="mut">${N.length} bài giải thích bằng logic và gốc từ, đọc xong làm bài ngay. Phần lớn tóm tắt từ video của thầy <a href="https://www.facebook.com/englishwithvincent" target="_blank" rel="noopener">Nguyễn Thắng (English with Vincent)</a>.</p></div>${groups().map(g=>`<h2>${g}</h2><div class="grid">${N.filter(n=>(n.g||'Tổng hợp')===g).map(n=>`<div class="card"><h3>${esc(n.title)}</h3><p class="mut">${isDone('note_'+n.id)?`<span class="done">✓ ${S.done['note_'+n.id].best}%</span>`:n.quiz.length+' câu'}</p><button onclick="go('note',{id:'${n.id}',task:{id:'note_${n.id}',k:'note'}})">Học</button></div>`).join('')}</div>`).join('')}`;
V.note=()=>{const n=N.find(x=>x.id===arg.id);
  return `<h1>${esc(n.title)}</h1>${n.blocks.map(b=>`<div class="card"><h3>${esc(b.h)}</h3><p style="white-space:pre-wrap">${md(b.p)}</p>${(b.ex||[]).map(e=>`<p>▸ ${esc(e[0])}<br><span class="mut">${esc(e[1])}</span></p>`).join('')}</div>`).join('')}${n.src?`<p class="mut">Tham khảo: <a href="${esc(n.src[1])}" target="_blank" rel="noopener">${esc(n.src[0])}</a></p>`:''}${n.vids?`<p class="mut">Video liên quan: ${n.vids.map((v,i)=>`<a href="https://www.facebook.com/watch/?v=${v}" target="_blank" rel="noopener">[${i+1}]</a>`).join(' ')}</p>`:''}<p><button class="pri" onclick="noteQuiz()">Làm bài ${n.quiz.length} câu</button></p>`};
function noteQuiz(){const n=N.find(x=>x.id===arg.id);quiz(n.title,shuffle(noteItems(n)),arg.task,{noTimer:true})}

/* ---------- ngữ pháp ---------- */
V.grammar=()=>`<div class="card"><h1>Ngữ pháp Part 5–6</h1><p class="mut">${D.lessons.length} bài: quy tắc, ví dụ, cách nhận dạng, bẫy, rồi kiểm tra.</p></div><div class="grid">${D.lessons.map(l=>`<div class="card"><h3>${esc(l.title)}</h3><p class="mut">${isDone('les_'+l.id)?`<span class="done">✓ ${S.done['les_'+l.id].best}%</span>`:'Chưa xong'}</p><button onclick="go('lesson',{id:'${l.id}',task:{id:'les_${l.id}',k:'lesson'}})">Học</button></div>`).join('')}</div>`;
V.lesson=()=>{const l=LES.get(arg.id),c=D.coach[l.k];
  return `<h1>${esc(l.title)}</h1><div class="card">${md(l.intro)}</div>`+l.steps.map((s,i)=>`<div class="card"><h3>${i+1}. ${esc(s.title)}</h3><p style="white-space:pre-wrap">${md(s.rule)}</p>${(s.examples||[]).map(e=>`<p>▸ ${md(e.en)}<br><span class="mut">${esc(e.vi)}</span></p>`).join('')}</div>`).join('')+
  (c?`<div class="card"><h3>Nhận dạng trong đề</h3><p>${md(c.sign)}</p><ol>${c.steps.map(x=>`<li>${md(x)}</li>`).join('')}</ol><p class="fail">Bẫy: ${md(c.trap)}</p></div>`:'')+
  `<p class="row"><button class="pri" onclick="quiz(LES.get(arg.id).title,lessonItems(LES.get(arg.id)),arg.task,{noTimer:true})">Kiểm tra bài này</button><button onclick="quiz('Luyện thêm: '+LES.get(arg.id).title,pickP5(15,[LES.get(arg.id).k]),null)">Luyện thêm 15 câu đề</button></p>`};

/* ---------- luyện Part 5 ---------- */
V.practice=()=>{const count={};D.quiz.forEach(q=>count[q.t]=(count[q.t]||0)+1);
  return `<div class="card"><h1>Luyện Part 5 · ${D.quiz.length} câu</h1><p class="mut">Mục tiêu 20 giây một câu. Đồng hồ chuyển đỏ khi quá giờ.</p><div class="row"><button class="pri" onclick="quiz('30 câu trộn',pickP5(30),null)">30 câu trộn</button><button onclick="study('Học ngược 20 câu',pickP5(20),null)">Học ngược 20 câu</button><button onclick="quiz('Họ từ',shuffle([...M.fam.keys()]).slice(0,30).map(famItem),null)">Họ từ (${M.fam.length})</button><button onclick="quiz('Cụm cố định & từ dễ nhầm',shuffle([...M.mix.keys()]).map(mixItem),null)">Cụm & từ dễ nhầm (${M.mix.length})</button><button onclick="quiz('Từ đồng nghĩa',shuffle([...M.para.keys()]).slice(0,30).map(paraItem),null)">Đồng nghĩa (${M.para.length})</button></div></div>
  <div class="grid">${Object.entries(count).map(([k,n])=>`<div class="card"><h3>${esc(D.topics[k]||k)}</h3><p class="mut">${n} câu</p><div class="row"><button onclick="quiz(D.topics['${k}'],pickP5(15,['${k}']),null)">Làm 15</button><button onclick="study(D.topics['${k}'],pickP5(10,['${k}']),null)">Học ngược</button></div></div>`).join('')}</div>
  <h2>Bảng từ đồng nghĩa</h2><div class="tbl"><table><tr><th>Trong bài</th><th>Trong đáp án</th><th>Nghĩa</th></tr>${M.para.map(p=>`<tr><td>${esc(p[0])}</td><td><b>${esc(p[1])}</b></td><td>${esc(p[2])}</td></tr>`).join('')}</table></div>`;
};

/* ---------- Part 6–7 ---------- */
function reading(title,ids,task){readingRun(title,ids.map(id=>RD.get(id)).filter(Boolean),task)}
function readingRun(title,sets,task,then){
  let i=0,sel={},checked=false,ok=0,total=0;const wrong=[];clearInterval(tick);let t0=Date.now();
  tick=setInterval(()=>{const el=$('#tm');if(el&&!checked){const s=(Date.now()-t0)/1000|0;el.textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}},500);
  run={key:()=>{},
    pick:(q,k)=>{if(!checked){sel[q]=k;draw()}},
    check:()=>{const s=sets[i];if(Object.keys(sel).length<s.questions.length&&!confirm('Còn câu chưa chọn. Vẫn chấm?'))return;checked=true;
      s.questions.forEach((q,j)=>{const r=sel[j]===q.answerIdx;total++;if(r)ok++;const key=s.id?`r:${s.id}:${j}`:null;record(key,r);if(!r&&key)wrong.push(itemByKey(key))});save();draw()},
    next:()=>{i++;sel={};checked=false;t0=Date.now();if(i>=sets.length){clearInterval(tick);then?then(ok,total):result(title,ok,total,task,wrong)}else{draw();scrollTo(0,0)}},
    draw:()=>{const s=sets[i];$('#app').innerHTML=`<div class="row"><button onclick="go(view,arg)">← Thoát</button><h3>${esc(title)}</h3><span class="sp mut">Bài ${i+1}/${sets.length} · <span id="tm" class="timer"></span></span></div><h3>${esc(s.title||'')}</h3><div class="psg">${md(s.passage)}</div>`+
      s.questions.map((q,j)=>`<div class="card"><b>${j+1}. ${esc(q.q)}</b>${q.options.map((o,k)=>`<button class="opt ${checked?(k===q.answerIdx?'ok':sel[j]===k?'no':''):sel[j]===k?'sel':''}" onclick="run.pick(${j},${k})">(${L[k]}) ${esc(o)}</button>`).join('')}${checked?`<div class="why">${md(q.explain)}</div>`:''}</div>`).join('')+
      `<button class="pri" onclick="run.${checked?'next':'check'}()">${checked?(i+1<sets.length?'Bài tiếp':'Xem kết quả'):'Chấm bài'}</button>`}};
  draw();
}
V.reading=()=>`<div class="card"><h1>Part 6 và Part 7</h1><p class="mut">Mẹo: đọc câu hỏi trước, tìm từ khóa, rồi tìm từ đồng nghĩa của nó trong bài.</p></div><div class="grid">${D.reading.map(r=>{const k=Object.keys(S.err).filter(x=>x.startsWith(`r:${r.id}:`)).length;return `<div class="card"><h3>${esc(r.part)}</h3><p class="mut">${esc(r.title)} · ${r.questions.length} câu${k?` · <span class="fail">${k} câu sai</span>`:''}</p><button onclick="reading('${esc(r.part)}',['${r.id}'],null)">Làm</button></div>`}).join('')}</div>`;

/* ---------- thi thử ---------- */
function mock(testId,task){
  const t=D.tests.find(x=>x.id===testId);
  const set=r=>({passage:r.passage,title:r.title.replace(/^\[.*?\]\s*/,''),qs:r.questions.map((q,j)=>({key:`r:${r.id}:${j}`,q:q.q,o:q.options,a:q.answerIdx,e:q.explain}))});
  const p5=t.R.p5.map(q=>fromQ(q,'q:'+q.id)), blocks=[];
  for(let i=0;i<p5.length;i+=10)blocks.push({title:'Part 5',qs:p5.slice(i,i+10)});
  blocks.push(...t.R.p6.map(set),...t.R.p7.map(set));
  startExam({title:t.name+' · Reading',minutes:75,blocks,task,full:true});
}
function startExam({title,minutes,blocks,task,full}){
  clearInterval(tick);let b=0,end=Date.now()+minutes*6e4,sel={};
  const all=blocks.flatMap(x=>x.qs);let no=0;blocks.forEach(x=>x.qs.forEach(q=>q.no=++no));
  run={exam:true,over:false,key:()=>{},
    pick:(n,k)=>{sel[n]=k;draw()},
    to:n=>{b=n;draw();scrollTo(0,0)},
    submit:force=>{if(!force&&!confirm(`Đã làm ${Object.keys(sel).length}/${all.length} câu. Nộp bài?`))return;clearInterval(tick);run.over=true;
      let ok=0;const wrong=[],by={};
      all.forEach(q=>{const r=sel[q.no]===q.a;if(r)ok++;record(q.key,r);if(!r)wrong.push({...itemByKey(q.key),key:q.key});const tp=q.topic&&D.topics[q.topic];if(tp){by[tp]=by[tp]||[0,0];by[tp][1]++;if(r)by[tp][0]++}if(q.key.startsWith('q:'))S.seen[q.key.slice(2)]=(S.seen[q.key.slice(2)]||0)+1});
      mark(task,ok,all.length,true);save();
      const est=Math.max(5,Math.min(495,Math.round((ok*5.1-20)/5)*5));
      const weakT=Object.entries(by).filter(([,v])=>v[0]<v[1]).sort((a,b)=>a[1][0]/a[1][1]-b[1][0]/b[1][1]).slice(0,6);
      result(title,ok,all.length,null,wrong,(full?`<p><b>Điểm Reading ước tính: khoảng ${est}/495</b> <span class="mut">(ước lượng thô, không phải bảng quy đổi của ETS)</span></p>`:'')+(weakT.length?`<p>Yếu nhất:</p><ul>${weakT.map(([k,v])=>`<li>${esc(k)}: ${v[0]}/${v[1]}</li>`).join('')}</ul>`:''))},
    draw:()=>{const x=blocks[b];$('#app').innerHTML=`<div class="row"><button onclick="go(view,arg)">← Thoát</button><h3>${esc(title)}</h3><span class="sp"><span id="tm" class="timer"></span> · ${Object.keys(sel).length}/${all.length}</span><button class="pri" onclick="run.submit()">Nộp bài</button></div>
      ${x.passage?`<h3>${esc(x.title)}</h3><div class="psg">${md(x.passage)}</div>`:''}${x.qs.map(q=>`<div class="card"><div class="q">${q.no}. ${esc(q.q)}</div>${q.o.map((o,k)=>`<button class="opt ${sel[q.no]===k?'sel':''}" onclick="run.pick(${q.no},${k})">(${L[k]}) ${esc(o)}</button>`).join('')}</div>`).join('')}
      <div class="row"><button onclick="run.to(${b-1})" ${b?'':'disabled'}>← Trước</button><select onchange="run.to(+this.value)" aria-label="Chuyển đoạn">${blocks.map((y,i)=>`<option value="${i}" ${i===b?'selected':''}>Câu ${y.qs[0].no}–${y.qs.at(-1).no}${y.qs.every(q=>sel[q.no]!=null)?' ✓':''}</option>`).join('')}</select><button onclick="run.to(${b+1})" ${b<blocks.length-1?'':'disabled'}>Sau →</button></div>`;clock()}};
  function clock(){const el=$('#tm');if(!el)return;const s=Math.max(0,(end-Date.now())/1000|0);el.textContent='⏱ '+Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
  tick=setInterval(()=>{clock();if(Date.now()>=end){alert('Hết giờ!');run.submit(true)}},500);
  draw();
}
V.mock=()=>`<div class="card"><h1>Thi thử Reading</h1><p class="mut">100 câu, 75 phút, không xem đáp án giữa chừng. Đề 2 và 3 nằm trong lộ trình ngày 6 và 7, nên để dành đến lúc đó.</p></div><div class="grid">${D.tests.map(t=>`<div class="card"><h3>${esc(t.name)}</h3><p class="mut">${esc(t.desc||'')}</p><button onclick="mock('${t.id}',null)">Bắt đầu</button></div>`).join('')}</div>`;

/* ---------- sổ lỗi ---------- */
function errors(task){
  const items=shuffle(Object.keys(S.err)).map(itemByKey).filter(Boolean);
  if(!items.length){if(task){mark(task,1,1,true);draw()}return alert('Sổ lỗi đang trống. Tốt lắm!')}
  quiz('Sổ lỗi sai',items.slice(0,60),null,{requeue:true,noTimer:true,then:(a,b,w)=>{if(task)mark(task,a,b,true);result('Sổ lỗi sai',a,b,null,w)}});
}
V.errors=()=>`<div class="card"><h1>Sổ lỗi sai</h1><p>${Object.keys(S.err).length} câu đang chờ. Một câu rời sổ khi bạn trả lời đúng 2 lần.</p><button class="pri" onclick="errors()">Làm lại (tối đa 60 câu)</button></div>`;

V.guide=()=>`<div class="card"><h1>Cẩm nang</h1><p>Quy tắc câu, bảng từ đồng nghĩa, từ dễ nhầm, mẹo Part 5–7 trên một trang để in hoặc đọc trước khi ngủ.</p><p><a href="cam-nang.html" target="_blank" rel="noopener"><button class="pri">Mở cẩm nang</button></a></p></div>`;

/* ---------- tài khoản ---------- */
V.account=()=>`<div class="card"><h1>Tài khoản</h1>${auth?`<p>Đang đăng nhập: <b>${esc(auth.user)}</b> <span class="mut">${esc(syncMsg)}</span></p><button onclick="logout();go('account')">Đăng xuất</button>`:`<p class="mut">Đăng nhập để lưu tiến độ giữa điện thoại và máy tính. Tài khoản cũ vẫn dùng được.</p><div class="row"><input id="u" placeholder="Tên đăng nhập" autocomplete="username"><input id="p" type="password" placeholder="Mật khẩu" autocomplete="current-password"><button class="pri" onclick="login('login')">Đăng nhập</button><button onclick="login('register')">Đăng ký</button></div><p class="fail" id="msg"></p>`}</div>
<div class="card"><h3>Ngày thi</h3><input type="date" value="${esc(S.exam)}" onchange="S.exam=this.value;save();draw()"><h3 style="margin-top:14px">Bắt đầu lại lộ trình</h3><button onclick="if(confirm('Xóa toàn bộ tiến độ 7 ngày trên tài khoản này?')){S=fresh();save();go('home')}">Xóa tiến độ</button></div>`;
async function login(action){
  try{const j=await api('auth','POST',{action,user:$('#u').value,pass:$('#p').value});
    const owner=localStorage.getItem('toeic7_owner');if(owner&&owner!==j.user){S=fresh()}
    auth={user:j.user,token:j.token};localStorage.setItem(AKEY,JSON.stringify(auth));localStorage.setItem('toeic7_owner',j.user);await pull();draw();
  }catch(e){$('#msg').textContent=e.message}
}

addEventListener('keydown',e=>{if(run&&e.target.tagName!=='BUTTON'&&e.target.tagName!=='SELECT')run.key(e)});
draw();pull();
if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js');
