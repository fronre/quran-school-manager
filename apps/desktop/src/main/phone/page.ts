/** The single page a phone loads (mobile-first, Arabic, right-to-left, no external files, no frameworks). Everything the server returns is written with textContent, never innerHTML. */
export function phonePage(nonce: string): string {
  return `<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="theme-color" content="#064E3B"><title>الشهاب</title>
<style nonce="${nonce}">
:root{--em:#064E3B;--deep:#003527;--brass:#8A6A2B;--ivory:#F4F5F0;--ink:#0F172A;--ink2:#334155;--line:#D5D9CC;--ok:#166534;--okt:#E6F2EA;--warn:#92400E;--warnt:#FBF0E1;--bad:#B42318;--badt:#FBEAE8;--teal:#0F766E;--tealt:#E1F0EE}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--ivory);color:var(--ink);font:17px/1.6 "Noto Sans Arabic","Segoe UI",Tahoma,system-ui,sans-serif}
header{position:sticky;top:0;z-index:5;background:var(--deep);color:#fff;padding:12px 16px;display:flex;align-items:center;gap:12px}
header h1{margin:0;font-size:18px;flex:1}header button{background:transparent;color:#fff;border:1px solid #fff5;border-radius:8px;padding:6px 12px;font:inherit}
main{padding:16px 16px 96px;max-width:640px;margin:0 auto}
h2{font-size:18px;color:var(--em);margin:18px 0 8px}
.card{background:#fff;border:1px solid var(--line);border-radius:10px;padding:12px 14px;margin:10px 0}
button.row,a.row{display:flex;width:100%;text-align:start;gap:8px;align-items:center;justify-content:space-between;background:#fff;border:1px solid var(--line);border-radius:10px;padding:14px;margin:8px 0;font:inherit;color:inherit;min-height:56px}
.btn{min-height:48px;border-radius:10px;border:1px solid var(--em);background:#fff;color:var(--em);padding:0 16px;font:inherit;font-weight:600}.btn.primary{background:var(--em);color:#fff}.btn:disabled{opacity:.45}
input,select,textarea{width:100%;min-height:48px;border:1px solid #8a948a;border-radius:10px;padding:8px 12px;font:inherit;background:#fff;color:var(--ink)}
label{display:block;font-weight:600;margin:12px 0 4px}
.muted{color:var(--ink2);font-size:15px}.err{background:var(--badt);color:var(--bad);border-radius:10px;padding:10px 12px;margin:10px 0}.info{background:var(--tealt);color:var(--teal);border-radius:10px;padding:10px 12px;margin:10px 0}
.pill{display:inline-block;border-radius:99px;padding:0 10px;font-size:14px;font-weight:600}.p-done{background:var(--okt);color:var(--ok)}.p-part{background:var(--warnt);color:var(--warn)}.p-none{background:var(--warnt);color:var(--warn)}.p-can{background:#eee;color:var(--ink2)}
.st{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:8px}.st button{min-height:46px;border:1px solid var(--line);border-radius:8px;background:#fff;font:inherit;font-size:15px}
.st button[aria-pressed=true].present{background:var(--okt);color:var(--ok);border-color:var(--ok)}.st button[aria-pressed=true].late{background:var(--warnt);color:var(--warn);border-color:var(--warn)}
.st button[aria-pressed=true].absent{background:var(--badt);color:var(--bad);border-color:var(--bad)}.st button[aria-pressed=true].excused{background:var(--tealt);color:var(--teal);border-color:var(--teal)}
.bar{position:fixed;inset-inline:0;bottom:0;background:#fff;border-top:1px solid var(--line);padding:10px 16px calc(10px + env(safe-area-inset-bottom));display:flex;gap:10px}.bar .btn{flex:1}
.num{direction:ltr;unicode-bidi:isolate;display:inline-block}.rec{display:flex;justify-content:space-between;gap:8px;padding:8px 0;border-bottom:1px solid var(--line)}.rec.v{text-decoration:line-through;color:var(--ink2)}
.tabs{display:flex;gap:8px;margin:8px 0}.tabs button{flex:1;min-height:46px;border-radius:10px;border:1px solid var(--line);background:#fff;font:inherit}.tabs button[aria-selected=true]{background:var(--em);color:#fff;border-color:var(--em)}
.sum{display:flex;flex-wrap:wrap;gap:16px;margin:8px 0}.sum b{display:block;font-size:24px;color:var(--em);line-height:1.2}
.tog{min-width:120px;min-height:46px;border-radius:10px;border:1px solid #9CC9AE;background:var(--okt);color:var(--ok);font:inherit;font-weight:700}.tog.absent{border-color:#E8A79F;background:var(--badt);color:var(--bad)}.tog.late{border-color:#E6C08F;background:var(--warnt);color:var(--warn)}.tog.excused{border-color:#9ECFC8;background:var(--tealt);color:var(--teal)}
.card.absent{background:#FDF5F4}.line{display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap}.small{min-height:40px;font-size:15px;padding:0 12px}.ex{margin-top:10px;border-top:1px dashed var(--line);padding-top:8px}.ex .st{grid-template-columns:repeat(2,1fr)}.memo-item{display:flex;justify-content:space-between;gap:8px;align-items:center;background:var(--tealt);border-radius:8px;padding:6px 10px;margin:6px 0;font-size:15px}
.grid2{display:grid;grid-template-columns:2fr 1fr;gap:8px}
</style></head><body>
<header><h1 id="title">الشهاب</h1><button id="out" hidden>خروج</button></header>
<main id="app" aria-live="polite"></main>
<script nonce="${nonce}">
(function(){
'use strict';
var app=document.getElementById('app'),title=document.getElementById('title'),outBtn=document.getElementById('out');
var TOKEN=null;try{TOKEN=localStorage.getItem('mishkat_phone_token')}catch(e){}
var ME=null,QURAN=null,STATUS={present:'حاضر',late:'متأخر',absent:'غائب',excused:'بعذر'};
var TN={new:'حفظ جديد',revision:'مراجعة',consolidation:'تثبيت'},LEFT='خرج مبكراً على الساعة';
var ERR={bad_code:'الرمز غير صحيح أو انتهت صلاحيته. اطلبوا رمزاً جديداً من الحاسوب.',name_required:'اكتبوا اسم هذا الهاتف.',too_many_attempts:'محاولات كثيرة. انتظروا خمس دقائق.',future_date:'لا يمكن إرسال يوم لم يأتِ بعد.',outside_year:'هذا التاريخ خارج العام الدراسي.',group_closed:'الفوج مغلق.',not_enrolled:'بعض الطلاب لم يكونوا في الفوج في ذلك اليوم.',not_found:'هذا الفوج غير متاح لكم.',invalid:'راجعوا البيانات (الوقت، الدقائق، الملاحظات).',invalid_range:'مدى الحفظ غير صحيح: تأكدوا من الآيتين وأن البداية قبل النهاية.',eval_required:'التقدير مطلوب للحفظ الجديد.',invalid_eval:'التقدير غير معروف.',empty:'لا يوجد ما يُرسل.',needs_teacher:'هذا الهاتف رُبط بالطريقة القديمة. اطلبوا رمز ربط جديداً باسمكم من الإدارة.'};
function el(t,a,k){var e=document.createElement(t);if(a)for(var x in a){if(x==='text')e.textContent=a[x];else if(x==='class')e.className=a[x];else if(x.slice(0,2)==='on')e.addEventListener(x.slice(2),a[x]);else e.setAttribute(x,a[x])}(k||[]).forEach(function(c){if(c!=null)e.appendChild(typeof c==='string'?document.createTextNode(c):c)});return e}
function clear(n){while(n.firstChild)n.removeChild(n.firstChild)}
function msg(c,t){return el('div',{class:c,text:t,role:'alert'})}
function today(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function api(method,path,body){return fetch(path,{method:method,headers:Object.assign({'Content-Type':'application/json'},TOKEN?{Authorization:'Bearer '+TOKEN}:{}),body:body?JSON.stringify(body):undefined}).then(function(r){return r.json().then(function(j){return{status:r.status,body:j}})}).catch(function(){return{status:0,body:{error:'network'}}})}
function errText(j){var e=j&&j.error;return ERR[e]||(e==='network'?'تعذّر الاتصال بالحاسوب. تأكدوا أنه يعمل وأنكم على شبكة الواي فاي نفسها.':'تعذّر تنفيذ الإجراء.')}
function signOut(m){try{localStorage.removeItem('mishkat_phone_token')}catch(e){}TOKEN=null;ME=null;pairView(m)}
outBtn.addEventListener('click',function(){signOut()});

function pairView(msgText){title.textContent='الشهاب';outBtn.hidden=true;clear(app);
 var code=el('input',{id:'code',inputmode:'numeric',autocomplete:'one-time-code',maxlength:'6',placeholder:'••••••'});var name=el('input',{id:'dev',maxlength:'40',placeholder:'مثال: هاتف الأستاذ أحمد'});
 var go=el('button',{class:'btn primary',text:'ربط هذا الهاتف',onclick:function(){go.disabled=true;api('POST','/api/pair',{code:code.value,name:name.value}).then(function(r){go.disabled=false;if(r.status===200){TOKEN=r.body.token;try{localStorage.setItem('mishkat_phone_token',TOKEN)}catch(e){}boot()}else pairView(errText(r.body))})}});
 app.appendChild(el('h2',{text:'ربط هاتف المعلم بالحاسوب'}));app.appendChild(el('p',{class:'muted',text:'تعطيكم الإدارة رمزاً من 6 أرقام باسمكم (في الحاسوب: الإعدادات ← نسخة الهاتف ← اسم المعلم ← «رمز ربط جديد»). اكتبوه هنا. يصلح مرة واحدة لدقائق قليلة.'}));
 if(msgText)app.appendChild(msg('err',msgText));app.appendChild(el('label',{for:'code',text:'الرمز (6 أرقام)'}));app.appendChild(code);app.appendChild(el('label',{for:'dev',text:'اسم هذا الهاتف'}));app.appendChild(name);app.appendChild(el('p',null,[go]))}

function boot(){api('GET','/api/me').then(function(r){if(r.status===401){signOut(r.body&&r.body.error==='needs_teacher'?ERR.needs_teacher:undefined);return}if(r.status!==200){clear(app);app.appendChild(msg('err',errText(r.body)));return}ME=r.body;homeView(1)})}

function homeView(tab){title.textContent=ME.association||'الشهاب';outBtn.hidden=false;clear(app);
 app.appendChild(el('p',{class:'muted',text:'السلام عليكم '+ME.teacher}));
 var t1=el('button',{'aria-selected':String(tab===1),text:'أفواجي'}),t2=el('button',{'aria-selected':String(tab===2),text:'ما أرسلته'});
 app.appendChild(el('div',{class:'tabs'},[t1,t2]));var body=el('div',null);app.appendChild(body);
 t1.addEventListener('click',function(){homeView(1)});t2.addEventListener('click',function(){homeView(2)});tab===1?groupsView(body):sentView(body)}

function groupsView(body){body.appendChild(el('p',{class:'muted',text:'جارٍ التحميل…'}));
 api('GET','/api/groups').then(function(r){clear(body);if(r.status!==200){body.appendChild(msg('err',errText(r.body)));return}
  if(!r.body.groups.length){body.appendChild(el('p',{class:'muted',text:'لا أفواج مسجَّلة باسمكم. اطلبوا من الإدارة ربطكم بأفواجكم في صفحة «الأفواج».'}));return}
  body.appendChild(el('p',{class:'muted',text:'اختاروا الفوج الذي تدرّسون فيه:'}));
  r.body.groups.forEach(function(g){body.appendChild(el('button',{class:'row',onclick:function(){sheetView(g.id,r.body.today)}},[el('span',null,[el('b',{text:g.name}),el('br'),el('span',{class:'muted',text:g.branchName+' — '+g.members+' طالباً'})]),g.status==='closed'?el('span',{class:'pill p-can',text:'مغلق'}):el('span',{class:'pill p-done',text:'افتح'})]))})})}

function sentView(body){body.appendChild(el('p',{class:'muted',text:'جارٍ التحميل…'}));
 api('GET','/api/submissions').then(function(r){clear(body);if(r.status!==200){body.appendChild(msg('err',errText(r.body)));return}
  if(!r.body.rows.length){body.appendChild(el('p',{class:'muted',text:'لم ترسلوا شيئاً بعد.'}));return}
  r.body.rows.forEach(function(x){var st=x.status==='confirmed'?['أكّدتها الإدارة','p-done']:x.status==='rejected'?['رُفضت','p-none']:['تنتظر التأكيد','p-part'];
   body.appendChild(el('div',{class:'card'},[el('div',{class:'line'},[el('b',{text:x.groupName}),el('span',{class:'pill '+st[1],text:st[0]})]),el('div',{class:'muted num',text:x.date}),x.status==='rejected'&&x.note?el('div',{class:'err',text:'سبب الرفض: '+x.note}):null]))})})}

function sheetView(gid,date){clear(app);title.textContent='الحضور والحفظ';outBtn.hidden=true;
 var back=el('button',{class:'btn',text:'← رجوع',onclick:function(){homeView(1)}});var d=el('input',{type:'date',value:date,max:today()});d.addEventListener('change',function(){if(d.value)sheetView(gid,d.value)});
 app.appendChild(el('p',null,[back]));app.appendChild(d);var box=el('div',null,[el('p',{class:'muted',text:'جارٍ التحميل…'})]);app.appendChild(box);
 Promise.all([QURAN?Promise.resolve({status:200,body:QURAN}):api('GET','/api/quran'),api('GET','/api/sheet?group='+encodeURIComponent(gid)+'&date='+encodeURIComponent(date))]).then(function(rs){clear(box);var r=rs[1];
  if(rs[0].status!==200||r.status!==200){box.appendChild(msg('err',errText(r.body)));return}QURAN=rs[0].body;var s=r.body;
  box.appendChild(el('h2',{text:s.group.name}));
  if(s.pending)box.appendChild(msg('info','أرسلتم ورقة هذا اليوم، وهي تنتظر تأكيد الإدارة. إن أرسلتم من جديد فستحلّ محلّها.'));
  if(s.session&&s.session.status==='cancelled'){box.appendChild(msg('info','يوم بلا حصة: '+(s.session.cancelReason||'')));return}
  if(s.group.status==='closed'){box.appendChild(msg('info','الفوج مغلق.'));return}
  if(!s.rows.length){box.appendChild(el('p',{class:'muted',text:'لا طلاب في هذا الفوج في هذا اليوم.'}));return}
  var open=s.rows.filter(function(x){return!x.confirmed});var draft={};open.forEach(function(x){draft[x.studentId]={status:'present',late:'',leftAt:'',note:'',memo:[]}});
  box.appendChild(el('p',{class:'muted',text:'الكل «حاضر»: اضغطوا على الغائب. «خيارات» للتأخر والخروج المبكر والملاحظة. «تسجيل الحفظ» لما سمّعه الطالب.'}));
  var counter=el('span',{class:'muted'});
  function count(){var n={present:0,absent:0,late:0,excused:0},m=0;open.forEach(function(x){n[draft[x.studentId].status]++;m+=draft[x.studentId].memo.length});counter.textContent='حاضر '+n.present+' · غائب '+n.absent+(n.late?' · متأخر '+n.late:'')+(n.excused?' · بعذر '+n.excused:'')+' · حفظ '+m}
  s.rows.forEach(function(row){var c=el('div',{class:'card'});
   if(row.confirmed){c.appendChild(el('div',{class:'line'},[el('b',{text:row.name}),el('span',{class:'pill p-done',text:'مؤكَّد: '+STATUS[row.status]})]));box.appendChild(c);return}
   var dr=draft[row.studentId];var tog=el('button',{class:'tog',text:'✓ حاضر'});
   function paint(){tog.className='tog '+dr.status;tog.textContent=dr.status==='present'?'✓ حاضر':dr.status==='absent'?'✗ غائب':STATUS[dr.status];c.className='card'+(dr.status==='absent'?' absent':'');late.hidden=dr.status!=='late';count()}
   tog.addEventListener('click',function(){dr.status=dr.status==='present'?'absent':'present';dr.late='';late.value='';paint()});
   var more=el('button',{class:'btn small',text:'خيارات'}),memoB=el('button',{class:'btn small',text:'تسجيل الحفظ'});
   var late=el('input',{inputmode:'numeric',placeholder:'دقائق التأخر',maxlength:'3',hidden:'hidden'});late.addEventListener('input',function(){late.value=late.value.replace(/\\D/g,'').slice(0,3);dr.late=late.value});
   c.appendChild(el('div',{class:'line'},[el('b',{text:row.name}),tog]));c.appendChild(late);c.appendChild(el('div',{class:'line'},[more,memoB]));
   var ex=el('div',{class:'ex',hidden:'hidden'});var st=el('div',{class:'st'});['late','excused'].forEach(function(k){var b=el('button',{class:k,'aria-pressed':'false',text:STATUS[k]});b.addEventListener('click',function(){dr.status=dr.status===k?'present':k;Array.prototype.forEach.call(st.children,function(x){x.setAttribute('aria-pressed',String(dr.status===x.className))});paint()});st.appendChild(b)});
   var left=el('input',{type:'time'});left.addEventListener('change',function(){dr.leftAt=left.value});var note=el('input',{maxlength:'200',placeholder:'ملاحظة (اختياري)'});note.addEventListener('input',function(){dr.note=note.value});
   [st,el('label',{text:LEFT}),left,el('label',{text:'ملاحظة'}),note].forEach(function(n){ex.appendChild(n)});c.appendChild(ex);more.addEventListener('click',function(){ex.hidden=!ex.hidden;more.textContent=ex.hidden?'خيارات':'إخفاء'});
   var mlist=el('div',null);var mf=el('div',{class:'ex',hidden:'hidden'});c.appendChild(mlist);c.appendChild(mf);
   function drawMemo(){clear(mlist);dr.memo.forEach(function(m,i){mlist.appendChild(el('div',{class:'memo-item'},[el('span',{text:TN[m.type]+': '+m.label}),el('button',{class:'btn small',text:'حذف',onclick:function(){dr.memo.splice(i,1);drawMemo();count()}})]))})}
   memoB.addEventListener('click',function(){mf.hidden=!mf.hidden;if(!mf.hidden&&!mf.firstChild)buildMemoForm()});
   function buildMemoForm(){var f={type:'new',s1:1,s2:1};var type=el('select',null,QURAN.types.map(function(t){return el('option',{value:t,text:TN[t]})}));type.addEventListener('change',function(){f.type=type.value});
    function surahSel(k){var x=el('select',null,QURAN.surahs.map(function(z){return el('option',{value:String(z[0]),text:z[0]+'. '+z[1]})}));x.addEventListener('change',function(){f['s'+k]=Number(x.value);if(k===1){f.s2=f.s1;s2.value=String(f.s1)}});return x}
    var s1=surahSel(1),s2=surahSel(2);var a1=el('input',{inputmode:'numeric',placeholder:'آية',maxlength:'3'}),a2=el('input',{inputmode:'numeric',placeholder:'آية',maxlength:'3'});[a1,a2].forEach(function(x){x.addEventListener('input',function(){x.value=x.value.replace(/\\D/g,'')})});
    var rank=el('select',null,[el('option',{value:'',text:'بلا تقدير'})].concat(QURAN.scale.map(function(z){return el('option',{value:String(z.rank),text:z.label})})));rank.value=String(QURAN.passRank+1);
    var out=el('div',null);var add=el('button',{class:'btn primary small',text:'إضافة',onclick:function(){clear(out);var A1=Number(a1.value),A2=Number(a2.value);var c1=QURAN.surahs[f.s1-1][2],c2=QURAN.surahs[f.s2-1][2];
     if(!A1||!A2){out.appendChild(msg('err','اكتبوا رقمَي الآيتين.'));return}if(A1>c1||A2>c2||f.s1>f.s2||(f.s1===f.s2&&A1>A2)){out.appendChild(msg('err',ERR.invalid_range));return}if(f.type==='new'&&!rank.value){out.appendChild(msg('err',ERR.eval_required));return}
     var lbl=QURAN.surahs[f.s1-1][1]+' '+A1+(f.s1===f.s2?'–'+A2:' ← '+QURAN.surahs[f.s2-1][1]+' '+A2)+(rank.value?' ('+rank.options[rank.selectedIndex].text+')':'');
     dr.memo.push({type:f.type,start:{surah:f.s1,ayah:A1},end:{surah:f.s2,ayah:A2},evalRank:rank.value===''?null:Number(rank.value),label:lbl});a1.value='';a2.value='';drawMemo();count()}});
    [el('label',{text:'النوع'}),type,el('label',{text:'من سورة / آية'}),el('div',{class:'grid2'},[s1,a1]),el('label',{text:'إلى سورة / آية'}),el('div',{class:'grid2'},[s2,a2]),el('label',{text:'التقدير'}),rank,out,el('p',null,[add])].forEach(function(n){mf.appendChild(n)})}
   box.appendChild(c);paint()});
  if(!open.length){box.appendChild(msg('info','حضور هذا اليوم مؤكَّد كله في البرنامج.'));return}
  var times={s:'16:00',e:'17:00'};
  if(!s.session){box.appendChild(el('div',{class:'card'},[el('b',{text:'وقت الحصة'}),el('label',{for:'ts',text:'من'}),el('input',{id:'ts',type:'time',value:times.s,onchange:function(e){times.s=e.target.value}}),el('label',{for:'te',text:'إلى'}),el('input',{id:'te',type:'time',value:times.e,onchange:function(e){times.e=e.target.value}})]))}else{times.s=s.session.startTime;times.e=s.session.endTime}
  var send=el('button',{class:'btn primary',text:'إرسال للإدارة'});
  send.addEventListener('click',function(){send.disabled=true;var memo=[];
   var att=open.map(function(x){var dr=draft[x.studentId];dr.memo.forEach(function(m){memo.push({studentId:x.studentId,type:m.type,start:m.start,end:m.end,evalRank:m.evalRank})});
    var parts=[dr.leftAt?LEFT+' '+dr.leftAt:'',dr.note.trim()].filter(Boolean);return{studentId:x.studentId,status:dr.status,lateMinutes:dr.status==='late'&&dr.late?Number(dr.late):null,note:parts.length?parts.join(' — ').slice(0,300):null}});
   api('POST','/api/submit',{groupId:gid,date:date,startTime:times.s,endTime:times.e,attendance:att,memo:memo}).then(function(r){
    if(r.status===200){clear(app);title.textContent='تم الإرسال';app.appendChild(msg('info','وصلت الورقة إلى الإدارة، وتنتظر التأكيد. لا يُحسب شيء قبل أن تؤكدها الإدارة.'));app.appendChild(el('p',null,[el('button',{class:'btn primary',text:'رجوع إلى أفواجي',onclick:function(){homeView(1)}})]));app.appendChild(el('p',null,[el('button',{class:'btn',text:'ما أرسلته',onclick:function(){homeView(2)}})]))}
    else{send.disabled=false;box.insertBefore(msg('err',errText(r.body)),box.firstChild);window.scrollTo(0,0)}})});
  app.appendChild(el('div',{class:'bar'},[counter,send]));count()})}

if(TOKEN)boot();else pairView();
})();
</script></body></html>`;
}
