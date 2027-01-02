(()=>{'use strict';
const $=id=>document.getElementById(id), $$=(sel,root=document)=>[...root.querySelectorAll(sel)];
const key='forme_pwa_v1';
const iso=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const today=()=>iso(new Date()), localDate=d=>new Date(d+'T12:00:00'), shift=(d,n)=>{let t=localDate(d);t.setDate(t.getDate()+n);return iso(t)};
const validDate=d=>/^\d{4}-\d{2}-\d{2}$/.test(d||'')&&!Number.isNaN(localDate(d).getTime())&&iso(localDate(d))===d;
const dateText=d=>localDate(d).toLocaleDateString('en-AU',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
const shortDate=d=>localDate(d).toLocaleDateString('en-AU',{day:'numeric',month:'short',year:'numeric'});
const timestamp=()=>new Date().toLocaleTimeString('en-AU',{hour:'2-digit',minute:'2-digit'});
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>Number.isFinite(+v)?+v:0, rounded=v=>Math.round(num(v)*10)/10, count=(a,f)=>a.reduce((n,x)=>n+num(x[f]),0);
const empty=(t='Nothing logged for this day yet.')=>'<div class="empty">'+esc(t)+'</div>';
const defaults=()=>({calorieGoal:null,waterGoal:null,habits:['Drink water','Move my body','Eat nourishing meals','Take vitamins','Evening wind-down'],habitDone:{},meals:[],workouts:[],water:[],steps:{},sleep:[],moods:[],journals:[],care:['Morning skincare','Evening skincare','Stretch','Read for 10 minutes'],careDone:{},weights:[],measurements:[],glucose:[],diabetesNotes:[],reflections:[],plans:[],periods:[],goals:[],photos:[],reminders:[],selfCarePlans:[],resetNotes:[],recipes:[],shoppingItems:[],milestones:[],theme:'pink',energy:'kcal',layout:'tabs',name:'',birthday:'',cycleDays:{},bariDays:{},bariPlan:{surgeryDate:'',fluidDays:14,pureeDays:14,softDays:14,proteinGoal:90},supplements:[],retiredSupplements:[],supplementDone:{},appointments:[],program:'Full body',cycleMigrated:false});
const arrays=['habits','meals','workouts','water','sleep','moods','journals','care','weights','measurements','glucose','diabetesNotes','reflections','plans','periods','goals','photos','reminders','selfCarePlans','resetNotes','recipes','shoppingItems','milestones','supplements','retiredSupplements','appointments'];
const maps=['habitDone','careDone','steps','cycleDays','bariDays','supplementDone'];
function normalise(raw){
 const base=defaults(), out={...base,...raw};
 arrays.forEach(k=>{if(!Array.isArray(out[k]))out[k]=base[k]});
 maps.forEach(k=>{if(!out[k]||typeof out[k]!=='object'||Array.isArray(out[k]))out[k]={}});
 out.bariPlan={...base.bariPlan,...(out.bariPlan||{})};
 out.theme=({pinkcream:'pink',pinkgreen:'pink',greencream:'green'})[out.theme]||out.theme;
 if(!['pink','green','blue','purple'].includes(out.theme))out.theme='pink';
 if(!['kcal','kj'].includes(out.energy))out.energy='kcal';
 if(!['tabs','hub'].includes(out.layout))out.layout='tabs';
 if(!out.cycleMigrated){
  for(const p of out.periods){if(!validDate(p.start))continue;let end=validDate(p.end)&&p.end>=p.start?p.end:p.start,d=p.start;
   for(let i=0;d<=end&&i<3660;i++,d=shift(d,1)){
    if(!out.cycleDays[d])out.cycleDays[d]={flow:'Period (unspecified)',symptoms:[],notes:d===p.start?String(p.notes||''):'',migrated:true};
   }
  }out.cycleMigrated=true;
 }
 return out;
}
let db=defaults();try{let raw=JSON.parse(localStorage.getItem(key));if(raw&&typeof raw==='object')db=normalise(raw);else db=normalise({})}catch(e){db=normalise({})}
let date=today(), calendarDate=localDate(date), currentPage='home', editing=null;
const historySections=[['nutrition','Nutrition'],['fitness','Workouts'],['wellness','Wellness'],['habits','Goals & Habits'],['progress','Progress'],['glucose','Glucose'],['journal','Journal'],['cycle','Cycle'],['photos','Photos'],['bariatric','Bariatric']];
let filters=new Set(historySections.map(x=>x[0]));
const items=(k,d=date)=>db[k].filter(x=>x.date===d),sum=(k,f,d=date)=>count(items(k,d),f);
const ratio=(x,g)=>g>0?Math.max(0,Math.min(100,x/g*100)):0;
const energyValue=v=>Math.round(num(v)*(db.energy==='kj'?4.184:1)),energyLabel=()=>db.energy==='kj'?'kJ':'kcal', energy=v=>energyValue(v).toLocaleString('en-AU')+' '+energyLabel(), fromEnergy=v=>num(v)/(db.energy==='kj'?4.184:1);
function persist(){try{localStorage.setItem(key,JSON.stringify(db));return true}catch(e){alert('Could not save to browser storage. Export a backup and free some storage before continuing.');return false}}
function save(){persist();render()}
function add(k,x){db[k].push({...x,date,time:timestamp()});save()}
function replaceDay(k,x){db[k]=db[k].filter(y=>y.date!==date);db[k].push({...x,date,time:timestamp()});save()}
function saveEditable(k,x,single=false){
 if(editing?.key===k){let old=db[k][editing.index];if(old){db[k][editing.index]={...old,...x,date};editing=null;resetEditButtons();save();return}}
 if(single)replaceDay(k,x);else add(k,x);
}
const editBtns={meals:'addMeal',workouts:'addWorkout',sleep:'saveSleep',weights:'saveWeight',measurements:'saveMeasurements',glucose:'saveGlucose',diabetesNotes:'saveDiabetes',reflections:'saveReflection',journals:'saveJournal'};
const btnText={addMeal:'Save meal',addWorkout:'Save workout',saveSleep:'Save sleep',saveWeight:'Save weight',saveMeasurements:'Save measurements',saveGlucose:'Save reading',saveDiabetes:'Save note',saveReflection:'Save reflection',saveJournal:'Save journal note'};
function resetEditButtons(){for(const [id,label] of Object.entries(btnText))if($(id))$(id).textContent=label;$$('[data-cancel-edit]').forEach(x=>x.remove())}
function beginEdit(k,i){
 let x=db[k][i];if(!x)return;setDate(x.date);editing={key:k,index:i};const set=(id,v)=>{$(id).value=v??''};
 let page,focus;
 switch(k){
 case 'meals':page='nutrition';focus='mealName';set('mealType',x.type||'Breakfast');set('mealName',x.name);set('mealCal',energyValue(x.cal));set('mealProtein',x.protein);set('mealCarbs',x.carbs);set('mealFat',x.fat);break;
 case 'workouts':page='fitness';focus='workName';set('workName',x.name);set('workDuration',x.duration);set('workIntensity',x.intensity||'Gentle');set('workNotes',x.notes);set('workSets',x.sets);set('workReps',x.reps);set('workWeight',x.weight);break;
 case 'sleep':page='wellness';focus='sleepHours';set('sleepHours',x.hours);set('sleepQuality',x.quality||'Good');break;
 case 'weights':page='progress';focus='weightInput';set('weightInput',x.value);break;
 case 'measurements':page='progress';focus='waist';['waist','hips','chest','arms','thighs'].forEach(n=>set(n,x.values?.[n]));break;
 case 'glucose':page='glucose';focus='glucoseValue';set('glucoseValue',x.value);set('glucoseContext',x.context||'Other');set('glucoseNotes',x.notes);break;
 case 'diabetesNotes':page='glucose';focus='diabetesNotes';set('diabetesNotes',x.text);break;
 case 'reflections':page='journal';focus='journalWin';set('journalWin',x.win);set('journalGrateful',x.grateful);set('journalTomorrow',x.tomorrow);break;
 case 'journals':page='journal';focus='journalText';set('journalText',x.text);break;
 default:editing=null;return;
 }
 resetEditButtons();let button=$(editBtns[k]);button.textContent='Update entry';button.insertAdjacentHTML('afterend',' <button class="soft" data-cancel-edit="true">Cancel edit</button>');
 go(page,focus);
}
const labelValue=(a,b,c='')=>'<div class="stat"><span class="label">'+esc(a)+'</span><strong>'+esc(b)+'</strong>'+(c?'<small>'+esc(c)+'</small>':'')+'</div>';
const workoutsText=x=>[esc(x.name),num(x.duration)+' min',esc(x.intensity||''),x.sets!=null&&x.sets!==''?esc(x.sets)+' sets':'',x.reps!=null&&x.reps!==''?esc(x.reps)+' reps':'',x.weight!=null&&x.weight!==''?esc(x.weight)+' kg':'',esc(x.notes||'')].filter(Boolean).join(' · ');
const formats={meals:x=>esc(x.type)+' · '+esc(x.name)+' — '+energy(x.cal)+(num(x.protein)?' · '+rounded(x.protein)+'g protein':''),workouts:workoutsText,water:x=>num(x.ml)+' ml',sleep:x=>esc(x.hours)+' hours · '+esc(x.quality||''),weights:x=>esc(x.value)+' kg',measurements:x=>Object.entries(x.values||{}).map(([k,v])=>esc(k)+' '+esc(v)+' cm').join(' · '),glucose:x=>esc(x.value)+' mmol/L · '+esc(x.context||'')+(x.notes?' · '+esc(x.notes):''),diabetesNotes:x=>esc(x.text),moods:x=>esc(x.mood),journals:x=>esc(x.text),reflections:x=>'<b>Went well:</b> '+esc(x.win||'—')+'<br><b>Grateful for:</b> '+esc(x.grateful||'—')+'<br><b>Tomorrow:</b> '+esc(x.tomorrow||'—')};
function entries(k,d=date){let arr=items(k,d);return arr.length?arr.slice().reverse().map(x=>{let i=db[k].indexOf(x);return '<div class="entry"><div class="row"><div><strong>'+formats[k](x)+'</strong>'+(x.time?'<small>'+esc(x.time)+'</small>':'')+'</div><div class="actions">'+((editBtns[k]||k==='water')?'<button class="tiny soft" data-edit="'+k+'" data-index="'+i+'">Edit</button>':'')+'<button class="tiny soft" data-delete="'+k+'" data-index="'+i+'">Delete</button></div></div></div>'}).join(''):empty()}
const checkedList=(kind)=>{let k=kind==='habit'?'habits':'care', done=db[k==='habits'?'habitDone':'careDone'][date]||[];return db[k].length?db[k].map((h,i)=>'<div class="row"><label class="habit" style="flex:1"><input type="checkbox" data-check="'+kind+'" value="'+esc(h)+'" '+(done.includes(h)?'checked':'')+'><span>'+esc(h)+'</span></label><button class="tiny soft" data-remove-list="'+kind+'" data-index="'+i+'">Remove</button></div>').join(''):empty('Add an activity to get started.')};
const periodFlow=f=>['Light','Medium','Heavy','Period (unspecified)'].includes(f);
const cycleSymptoms=['Cramps','Bloating','Headache','Back pain','Breast tenderness','Acne','Fatigue','Mood changes','Cravings','Nausea','Pelvic pain','Other'];
const bariSymptoms=['Nausea','Vomiting','Reflux','Abdominal discomfort','Bloating','Constipation','Diarrhoea','Dizziness','Fatigue','Food intolerance','Difficulty drinking','Other'];
const chips=(id,arr,selected=[])=>$(id).innerHTML=arr.map(v=>'<label class="chip"><input type="checkbox" value="'+esc(v)+'" '+(selected.includes(v)?'checked':'')+'>'+esc(v)+'</label>').join('');
const selectedChips=id=>$$('#'+id+' input:checked').map(x=>x.value);
function recordedDates(){let out=new Set();['meals','workouts','water','sleep','moods','journals','weights','measurements','glucose','diabetesNotes','reflections','photos','appointments'].forEach(k=>db[k].forEach(x=>{if(validDate(x.date)&&x.date<=today())out.add(x.date)}));['habitDone','careDone','supplementDone'].forEach(k=>Object.entries(db[k]).forEach(([d,v])=>{if(v?.length&&validDate(d))out.add(d)}));['cycleDays','bariDays','steps'].forEach(k=>Object.keys(db[k]).forEach(d=>{if(validDate(d))out.add(d)}));return [...out].sort().reverse()}
function renderMain(){
 const meals=items('meals'),work=items('workouts'),ml=sum('water','ml'),done=(db.habitDone[date]||[]).length,steps=num(db.steps[date]),pct=Math.round(ratio(done,db.habits.length));
 $('dashCal').textContent=energyValue(sum('meals','cal')).toLocaleString('en-AU');$('dashWater').textContent=ml+' ml';$('dashSteps').textContent=steps.toLocaleString('en-AU');$('dashHabits').textContent=done+'/'+db.habits.length;$('habitPct').textContent=pct+'%';$('habitBar').style.width=pct+'%';$('dashHabitList').innerHTML=checkedList('habit');
 $('totalCal').textContent=energyValue(sum('meals','cal')).toLocaleString('en-AU');$('calGoal').value=db.calorieGoal?energyValue(db.calorieGoal):'';$('calGoalLabel').textContent=db.calorieGoal?energy(db.calorieGoal):'No goal set';$('calGoalBar').style.width=ratio(sum('meals','cal'),db.calorieGoal)+'%';
 ['Protein','Carbs','Fat'].forEach(f=>$('total'+f).textContent=rounded(sum('meals',f.toLowerCase()))+'g');
 $('mealList').innerHTML=entries('meals');$('habitList').innerHTML=checkedList('habit');$('stepValue').textContent=steps.toLocaleString('en-AU');$('stepsInput').value=Object.hasOwn(db.steps,date)?steps:'';$('workMinutes').textContent=count(work,'duration');$('workList').innerHTML=entries('workouts');$('workoutSummary').innerHTML='<div class="grid">'+labelValue('Workouts logged',db.workouts.length)+labelValue('Total minutes',count(db.workouts,'duration'))+labelValue('Longest workout',Math.max(0,...db.workouts.map(x=>num(x.duration)))+' min')+'</div>';
 $('waterValue').textContent=ml+' ml';$('waterGoal').value=db.waterGoal??'';$('waterBar').style.width=ratio(ml,db.waterGoal)+'%';$('waterList').innerHTML=entries('water');$('careList').innerHTML=checkedList('care');$('sleepList').innerHTML=entries('sleep');
 const careDone=(db.careDone[date]||[]).length;
 // Existing wellness score is a simple habit-log indicator, not a medical rating.
 const parts=[db.habits.length?Math.min(1,done/db.habits.length):null,db.care.length?Math.min(1,careDone/db.care.length):null,Math.min(1,work.length),db.waterGoal?Math.min(1,ml/db.waterGoal):ml>0?1:0,items('sleep').length?1:0].filter(x=>x!==null);
 let score=Math.round(100*parts.reduce((a,b)=>a+b,0)/Math.max(1,parts.length));$('wellnessScore').textContent=score;$('wellnessWins').textContent=done+careDone+work.length;$('wellnessMessage').textContent='A reflection of care activities logged for this day, not a health rating. Every small act counts.';
 $('weightList').innerHTML=entries('weights');$('measureList').innerHTML=entries('measurements');$('glucoseList').innerHTML=entries('glucose');$('diabetesList').innerHTML=entries('diabetesNotes');
 const glucose=items('glucose'),avg=glucose.length?count(glucose,'value')/glucose.length:null;
 $('glucoseInsights').innerHTML='<div class="grid">'+labelValue('Readings on this day',glucose.length)+labelValue('Average recorded value',avg===null?'—':avg.toFixed(1)+' mmol/L')+'</div><p class="muted">Manual readings only; not CGM time-in-range or treatment guidance.</p>';
 $('journalMoodStatus').textContent=items('moods').map(x=>x.mood).join(' · ')||'No mood selected for this day.';$('reflectionHistory').innerHTML=entries('reflections')+ (items('journals').length?entries('journals'):'');
 // Progress summaries remain in Progress; all cross-day record history is in Reports.
 const ws=db.weights.slice().sort((a,b)=>a.date.localeCompare(b.date)),first=ws[0],last=ws[ws.length-1];$('progressSummary').innerHTML='<div class="grid">'+labelValue('Days with entries',recordedDates().length)+labelValue('Weight change',first&&last&&first!==last?((last.value-first.value)>0?'+':'')+(last.value-first.value).toFixed(1)+' kg':'—',first&&last?shortDate(first.date)+' – '+shortDate(last.date):'Optional weight records')+'</div>';
}
function renderGoals(){
 $('goalList').innerHTML=db.goals.length?db.goals.map((g,i)=>'<div class="entry row"><div><strong>'+esc(g.name)+'</strong><small>'+esc(g.category)+' · '+esc(g.target||'')+'</small></div><button class="tiny soft" data-goal-delete="'+i+'">Remove</button></div>').join(''):empty('Add a gentle goal to get started.');
 const days=Object.entries(db.habitDone).filter(([d,v])=>validDate(d)&&v?.length).map(([d])=>d).sort();let best=0,run=0,prev='';
 for(const d of days){run=prev&&shift(prev,1)===d?run+1:1;best=Math.max(best,run);prev=d}
 let current=0,ds=new Set(days),cursor=ds.has(date)?date:shift(date,-1);while(ds.has(cursor)){current++;cursor=shift(cursor,-1)}
 $('streakSummary').innerHTML='<div class="grid">'+labelValue('Streak as of this day',current+' days')+labelValue('Longest streak',best+' days')+'</div>';
 let now=localDate(date),year=now.getFullYear(),month=now.getMonth(),first=new Date(year,month,1),last=new Date(year,month+1,0),s=['M','T','W','T','F','S','S'].map(x=>'<span class="head">'+x+'</span>').join('');
 for(let i=0;i<(first.getDay()+6)%7;i++)s+='<span></span>';for(let i=1;i<=last.getDate();i++){let d=iso(new Date(year,month,i));s+='<span class="'+(ds.has(d)?'done ':'')+(d===date?'today':'')+'">'+i+'</span>'}$('streakCalendar').innerHTML=s;
}
function renderCycle(){
 let y=calendarDate.getFullYear(),m=calendarDate.getMonth(),first=new Date(y,m,1),last=new Date(y,m+1,0);
 $('calendarMonth').textContent=first.toLocaleDateString('en-AU',{month:'long',year:'numeric'});
 let s=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(v=>'<div class="calendar-head">'+v+'</div>').join('');
 for(let i=0;i<(first.getDay()+6)%7;i++)s+='<span></span>';
 for(let i=1;i<=last.getDate();i++){let d=iso(new Date(y,m,i)),x=db.cycleDays[d],klass=x?(periodFlow(x.flow)?'period':x.flow==='Spotting'?'spotting':x.symptoms?.length?'symptoms':''):'';
 s+='<button class="cal-day '+klass+(x?' logged':'')+(d===date?' selected':'')+'" data-cycle-date="'+d+'" aria-label="'+esc(dateText(d)+(x?' · '+(x.flow||'Symptoms logged'):''))+'" '+(d>today()?'disabled':'')+'>'+i+'</button>'}
 $('cycleCalendar').innerHTML=s;let ds=Object.keys(db.cycleDays).filter(d=>periodFlow(db.cycleDays[d]?.flow)).sort(),starts=ds.filter((d,i)=>i===0||shift(ds[i-1],1)!==d);
 $('cycleOverview').innerHTML='<div class="grid" style="margin-top:13px">'+labelValue('Logged period days',ds.length)+labelValue('Latest logged period',starts.length?shortDate(starts.at(-1)):'—')+'</div>';
 $('cycleLogDate').textContent=dateText(date);
}
function loadCycleForm(){const x=db.cycleDays[date]||{};$('cycleFlow').value=x.flow||'';$('cycleNote').value=x.notes||'';chips('cycleSymptoms',cycleSymptoms,x.symptoms||[]);$('cycleStatus').textContent=x.migrated?'Imported from your previous period records. Update the flow if you remember it.':''}
function renderPhotos(){const photoHtml=db.photos.length?db.photos.map((p,i)=>({p,i})).reverse().map(({p,i})=>'<div class="photo-tile"><img src="'+esc(/^data:image\/(?:jpeg|png|webp);base64,/i.test(p.data||'')?p.data:'')+'" alt="Progress photo from '+esc(p.date)+'" loading="lazy"><small>'+esc(shortDate(p.date))+' · '+esc(p.caption||'')+'</small><button class="tiny soft" data-photo-delete="'+i+'">Delete</button></div>').join(''):empty('Your private photo gallery will appear here.');$('photoGallery').innerHTML=photoHtml;$('progressPhotoGallery').innerHTML=photoHtml}
function renderMilestones(){
 let ds=recordedDates(),habit=Object.values(db.habitDone).reduce((a,v)=>a+(v?.length||0),0),care=Object.values(db.careDone).reduce((a,v)=>a+(v?.length||0),0),sleepDays=new Set(db.sleep.map(x=>x.date)).size,waterDays=new Set(db.water.map(x=>x.date)).size;
 let achieved=[['First day logged',ds.length>=1,'A lovely beginning'],['3 days logged',ds.length>=3,'Showing up for yourself'],['7 days logged',ds.length>=7,'A week of recorded days'],['14 days logged',ds.length>=14,'Two weeks of recorded days'],['30 days logged',ds.length>=30,'A month of recorded days'],['60 days logged',ds.length>=60,'Keep making space for you'],['First habit checked',habit>=1,'One small win'],['25 habits completed',habit>=25,'Little things add up'],['50 habits completed',habit>=50,'Building your routines'],['100 habits completed',habit>=100,'Celebrating your consistency'],['10 self-care activities',care>=10,'Making space for yourself'],['First meal logged',db.meals.length>=1,'Noticing your nourishment'],['50 meals logged',db.meals.length>=50,'Keeping a record'],['First workout logged',db.workouts.length>=1,'Your movement journey'],['10 workouts logged',db.workouts.length>=10,'Movement at your pace'],['25 workouts logged',db.workouts.length>=25,'Celebrating your efforts'],['7 days of water logs',waterDays>=7,'Awareness of hydration'],['7 days of sleep logs',sleepDays>=7,'Noticing your rest'],['First journal reflection',db.reflections.length+db.journals.length>=1,'A moment for yourself'],['10 journal reflections',db.reflections.length+db.journals.length>=10,'Making time to reflect'],['First glucose reading',db.glucose.length>=1,'Keeping your own record'],['First cycle log',Object.keys(db.cycleDays).length>=1,'Learning your patterns'],['First progress photo',db.photos.length>=1,'A memory of your journey'],['First recovery check-in',Object.keys(db.bariDays).length>=1,'Making space for recovery'],['7 recovery check-ins',Object.keys(db.bariDays).length>=7,'Recording your recovery journey']];
 $('milestoneList').innerHTML=achieved.map(([n,ok,detail])=>'<div class="milestone '+(ok?'reached':'')+'"><span class="milestone-heart" aria-hidden="true">'+(ok?'♥':'♡')+'</span><div><strong>'+esc(n)+'</strong><small>'+esc(detail)+' · '+(ok?'Reached':'Still to come')+'</small></div></div>').join('');
}
const palette={
 pink:['#fff8fa','#f8e2e9','#eec4d2','#97516b','#49343d','#75636d','#efdce4'],
 green:['#f7faf6','#e4efe0','#c5dec0','#497a50','#344b39','#607466','#dce9d8'],
 blue:['#f5f9fd','#e2edf8','#c4daef','#416f99','#31475d','#607486','#d8e6f1'],
 purple:['#faf7fe','#eee4f8','#dfc9f0','#785198','#493754','#756583','#e8ddf1']
};
function applyTheme(){let p=palette[db.theme]||palette.pink;['--bg','--pink','--pink2','--rose','--ink','--muted','--line'].forEach((k,i)=>document.documentElement.style.setProperty(k,p[i]));document.querySelector('meta[name="theme-color"]').setAttribute('content',p[1]);$('themeChoices').innerHTML=Object.entries(palette).map(([v,c])=>'<button class="theme-option '+(db.theme===v?'active':'')+'" data-theme="'+v+'" aria-pressed="'+(db.theme===v)+'"><span class="theme-swatch" style="background:'+c[2]+';border:1px solid '+c[3]+'"></span>'+v[0].toUpperCase()+v.slice(1)+'</button>').join('');$$('[data-energy]').forEach(b=>{b.classList.toggle('active',b.dataset.energy===db.energy);b.setAttribute('aria-pressed',b.dataset.energy===db.energy)});$$('[data-layout]').forEach(b=>{b.classList.toggle('active',b.dataset.layout===db.layout);b.setAttribute('aria-pressed',b.dataset.layout===db.layout)})}
function renderEnergyLabels(){let kj=db.energy==='kj',name=kj?'Energy':'Calories',u=energyLabel();$('dashEnergyLabel').textContent=name+' logged';$('dashEnergyUnit').textContent=u+' logged';$('totalEnergyLabel').textContent=name;$('totalEnergyUnit').textContent=u+' logged';$('calGoalHeading').textContent='Daily '+(kj?'energy':'calorie')+' goal';$('calGoalInputLabel').textContent='Set optional daily goal ('+u+')';$('mealEnergyLabel').textContent=name+' ('+u+')';$('productEnergyLabel').textContent=name;$('productEnergyUnit').textContent=u;updateScannedNutrition()}
const pageNames={home:'Today',nutrition:'Nutrition',habits:'Goals & Habits',fitness:'Workouts',wellness:'Wellness',progress:'Progress',glucose:'Glucose',journal:'Journal',cycle:'Cycle',photos:'Photos',milestones:'Milestones',bariatric:'Bariatric',reports:'Reports',options:'Options',hub:'Home'};
function showPage(){
 $$('.page').forEach(p=>p.classList.toggle('active',p.id===currentPage));$$('#nav [data-page]').forEach(b=>{let active=b.dataset.page===currentPage;b.classList.toggle('active',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
 $('nav').classList.toggle('hidden',db.layout==='hub');$('homeNav').classList.toggle('hidden',db.layout!=='hub'||currentPage==='hub');$('currentPageLabel').textContent=pageNames[currentPage]||'';
}
function go(page,focus){if(!pageNames[page])return;if(currentPage==='nutrition'&&page!=='nutrition')stopBarcodeScanner();currentPage=page;showPage();if(focus){requestAnimationFrame(()=>{$(focus)?.closest('.card')?.scrollIntoView({behavior:'smooth',block:'start'})})}else window.scrollTo({top:0,behavior:'instant'});let tab=$('nav')?.querySelector('[data-page="'+page+'"]');if(tab&&db.layout==='tabs')tab.scrollIntoView({block:'nearest',inline:'nearest'})}
function renderHeader(){let name=String(db.name||'').trim();$('personalGreeting').textContent=name?'A little more care, '+name+', one day at a time.':'A little more care, one day at a time.';$('home').querySelector('h2').textContent=date===today()?(name?'Today, '+name+' ♡':'Today, for you ♡'):(name?'Your day, '+name:'Your day');$('hubHeading').textContent=name?name+'’s wellness space':'My wellness space';$('today').textContent=dateText(date);$('activeDate').value=date;$('activeDate').max=today();$('nextDay').disabled=date>=today();$('returnToday').disabled=date===today();$('backdateNotice').classList.toggle('hidden',date===today());$('historyDate').value=date;$('historyDate').max=today();$('photoDate').max=today()}
function clearDrafts(){editing=null;resetEditButtons();['mealName','mealCal','mealProtein','mealCarbs','mealFat','workName','workDuration','workNotes','workSets','workReps','workWeight','sleepHours','weightInput','waist','hips','chest','arms','thighs','glucoseValue','glucoseNotes','diabetesNotes','journalWin','journalGrateful','journalTomorrow','journalText','photoCaption','photoFile','barcodeInput'].forEach(i=>{if($(i))$(i).value=''});$('photoDate').value=date;$('photoStatus').textContent='';$('cycleStatus').textContent='';$('bariStatus').textContent='';$('barcodeResult').classList.add('hidden');scannedProduct=null;}
function loadDailyForms(){
 const s=items('sleep').at(-1);if(s){$('sleepHours').value=s.hours;$('sleepQuality').value=s.quality||'Good'}
 const weight=items('weights').at(-1);if(weight)$('weightInput').value=weight.value;
 const m=items('measurements').at(-1);if(m)['waist','hips','chest','arms','thighs'].forEach(k=>$(k).value=m.values?.[k]??'');
 const r=items('reflections').at(-1);if(r){$('journalWin').value=r.win||'';$('journalGrateful').value=r.grateful||'';$('journalTomorrow').value=r.tomorrow||''}
 loadCycleForm();loadBariForm();
}
function setDate(d){if(!validDate(d)||d>today()){$('activeDate').value=date;$('historyDate').value=date;return false}if(d!==date){date=d;calendarDate=localDate(d);clearDrafts();loadDailyForms()}render();return true}
function renderBari(){
 let plan=db.bariPlan, pd=plan.surgeryDate;
 $('bariLogDate').textContent=dateText(date);
 if(validDate(pd)){
  let day=Math.round((Date.parse(date+'T00:00:00Z')-Date.parse(pd+'T00:00:00Z'))/86400000);$('surgeryDay').textContent=day<0?Math.abs(day)+' days until scheduled surgery':day===0?'Surgery day':'Day '+day+' after surgery';
 }else $('surgeryDay').textContent='Add your surgery date to show the planned stage dates.';
 let stages=[['Fluids',num(plan.fluidDays)],['Purée',num(plan.pureeDays)],['Soft foods',num(plan.softDays)]],offset=0;
 $('stageTimeline').innerHTML='<h3 style="margin-top:18px">Planned stages</h3>'+stages.map(([n,len])=>{let from=validDate(pd)?shift(pd,offset):'',to=validDate(pd)&&len>0?shift(pd,offset+len-1):'';offset+=len;return '<div class="stage-row"><strong>'+esc(n)+'</strong><small>'+esc(len+' days'+(from&&to?' · '+shortDate(from)+' – '+shortDate(to):''))+'</small></div>'}).join('')+'<p class="muted">Planned dates only. Choose your actual stage manually as advised by your team.</p>';
 $('bariMealProtein').textContent=rounded(sum('meals','protein'))+'g';$('bariWater').textContent=sum('water','ml')+' ml';updateBariProtein();
 const taken=db.supplementDone[date]||[];$('supplementList').innerHTML=db.supplements.length?db.supplements.map((s,i)=>'<div class="row entry"><label class="habit" style="flex:1"><input type="checkbox" data-supplement="'+esc(s.id)+'" '+(taken.includes(s.id)?'checked':'')+'><span>'+esc(s.name)+(s.details?'<small>'+esc(s.details)+'</small>':'')+'</span></label><button class="tiny soft" data-remove-supplement="'+i+'">Remove</button></div>').join(''):empty('Add your prescribed supplements or medications.');
 $('appointmentList').innerHTML=db.appointments.length?db.appointments.map((a,i)=>({a,i})).sort((x,y)=>x.a.date.localeCompare(y.a.date)).map(({a,i})=>'<div class="entry"><div class="row"><div><strong>'+esc(a.type)+' · '+esc(shortDate(a.date))+'</strong><small>'+esc(a.note||'')+'</small></div><div class="actions"><button class="tiny soft" data-appointment-edit="'+i+'">Edit</button><button class="tiny soft" data-appointment-delete="'+i+'">Delete</button></div></div></div>').join(''):empty('No appointments saved.');
}
function updateBariProtein(){let meal=sum('meals','protein'),extra=num($('extraProtein').value),total=rounded(meal+extra),goal=num(db.bariPlan.proteinGoal);$('bariProteinTotal').textContent=total+' g logged';$('bariProteinTarget').textContent=goal>0?'Personal target: '+goal+' g':'No target set';$('bariProteinBar').style.width=ratio(total,goal)+'%'}
function loadBariForm(){let b=db.bariDays[date]||{};$('bariStage').value=b.stage||'';$('extraProtein').value=b.extraProtein??'';$('bariTolerance').value=b.tolerance||'';$('bariNote').value=b.note||'';chips('bariSymptoms',bariSymptoms,b.symptoms||[]);$('bariStatus').textContent=''}
function loadBariPlan(){const p=db.bariPlan;['surgeryDate','fluidDays','pureeDays','softDays','proteinGoal'].forEach(k=>$(k).value=p[k]??'');$('appointmentDate').value=date}
const exerciseLibrary=[
 ['Walking','Cardio','Outdoor or treadmill walking.'],['Stationary bike','Cardio','Seated cardio machine.'],['Elliptical','Cardio','Low-impact cross trainer.'],['Swimming','Cardio','Pool-based movement, when cleared.'],['Rowing machine','Cardio','Seated whole-body cardio machine.'],['Chair squat','Strength','Lower-body exercise using a chair.'],['Leg press','Strength','Machine-based lower-body exercise.'],['Glute bridge','Strength','Bodyweight hip movement.'],['Step-up','Strength','Lower-body exercise using a stable step.'],['Lat pulldown','Strength','Machine-based upper-back exercise.'],['Seated row','Strength','Machine-based pulling exercise.'],['Dumbbell chest press','Strength','Upper-body pushing exercise.'],['Wall push-up','Strength','Standing upper-body pushing exercise.'],['Dumbbell shoulder press','Strength','Shoulder pushing exercise.'],['Biceps curl','Strength','Arm exercise with optional resistance.'],['Triceps extension','Strength','Arm exercise with optional resistance.'],['Calf raise','Strength','Lower-leg exercise.'],['Gentle shoulder rolls','Mobility','Shoulder mobility.'],['Ankle circles','Mobility','Ankle mobility.'],['Gentle seated stretch','Mobility','Light mobility work.'],['Hip mobility','Mobility','Gentle hip movement.'],['Pilates','Mobility','Mindful movement practice, when cleared.']
];
const programs={'Full body':['Chair squat','Seated row','Wall push-up','Glute bridge','Calf raise'],'Upper body':['Lat pulldown','Seated row','Dumbbell chest press','Biceps curl','Triceps extension'],'Lower body':['Leg press','Chair squat','Glute bridge','Step-up','Calf raise'],'Cardio':['Walking','Stationary bike','Elliptical'],'Gentle mobility':['Gentle shoulder rolls','Ankle circles','Gentle seated stretch','Hip mobility']};
function renderExercises(){let q=$('exerciseSearch').value.trim().toLowerCase(),c=$('exerciseCategory').value,arr=exerciseLibrary.filter(x=>(!c||x[1]===c)&&x.join(' ').toLowerCase().includes(q));$('exerciseLibrary').innerHTML=arr.length?arr.map(x=>'<div class="entry row"><div><strong>'+esc(x[0])+'</strong><small>'+esc(x[1])+' · '+esc(x[2])+'</small></div><button class="tiny soft" data-exercise="'+esc(x[0])+'">Log</button></div>').join(''):empty('No matching exercises.');let p=programs[db.program]||programs['Full body'];$('programChoice').value=Object.hasOwn(programs,db.program)?db.program:'Full body';$('programDetails').innerHTML=p.map(n=>'<div class="entry row"><strong>'+esc(n)+'</strong><button class="tiny soft" data-exercise="'+esc(n)+'">Log exercise</button></div>').join('')}
function cycleText(x){return [esc(x.flow||'Flow not recorded'),(x.symptoms||[]).map(esc).join(', '),esc(x.notes||'')].filter(Boolean).join(' · ')}
function bariText(x){return [esc(x.stage||'Stage not recorded'),x.extraProtein?'Extra protein: '+rounded(x.extraProtein)+' g':'',esc(x.tolerance||''),(x.symptoms||[]).map(esc).join(', '),esc(x.note||'')].filter(Boolean).join(' · ')}
function renderReports(){
 let ds=$('reportPeriod').value==='month'?date.slice(0,7)+'-01':shift(date,-6), de=date,inside=x=>x.date>=ds&&x.date<=de,meals=db.meals.filter(inside),work=db.workouts.filter(inside),water=db.water.filter(inside),sleep=db.sleep.filter(inside),dates=recordedDates();
 $('reportRange').textContent=shortDate(ds)+' – '+shortDate(de);
 let metrics=[['Days logged',dates.filter(d=>d>=ds&&d<=de).length],['Energy logged',energy(count(meals,'cal'))],['Workouts',work.length],['Workout time',count(work,'duration')+' min'],['Steps recorded',Object.entries(db.steps).filter(([d])=>d>=ds&&d<=de).reduce((a,[,v])=>a+num(v),0).toLocaleString('en-AU')],['Water',count(water,'ml')+' ml'],['Sleep average',sleep.length?(count(sleep,'hours')/sleep.length).toFixed(1)+' hrs':'—'],['Recovery check-ins',Object.keys(db.bariDays).filter(d=>d>=ds&&d<=de).length]];
 $('reportMetrics').innerHTML=metrics.map(([k,v])=>labelValue(k,v)).join('');
 $('historyFilters').innerHTML='<label class="chip"><input type="checkbox" id="filterAll" '+(filters.size===historySections.length?'checked':'')+'>All sections</label>'+historySections.map(([k,n])=>'<label class="chip"><input type="checkbox" data-filter="'+k+'" '+(filters.has(k)?'checked':'')+'>'+esc(n)+'</label>').join('');
 let overview=[], out=[];
 if(filters.has('nutrition'))overview.push(labelValue('Energy',energy(sum('meals','cal'))));
 if(filters.has('fitness'))overview.push(labelValue('Steps',num(db.steps[date]).toLocaleString('en-AU')));
 if(filters.has('wellness'))overview.push(labelValue('Water',sum('water','ml')+' ml'));
 if(filters.has('habits'))overview.push(labelValue('Habits',(db.habitDone[date]||[]).length+'/'+db.habits.length));
 $('dayOverview').innerHTML=overview.join('');
 let fields={nutrition:['meals'],fitness:['workouts'],wellness:['water','sleep'],habits:[],progress:['weights','measurements'],glucose:['glucose','diabetesNotes'],journal:['moods','journals','reflections'],cycle:[],photos:[],bariatric:[]};
 for(const [k,label] of historySections){if(!filters.has(k))continue;let content='';
  for(const t of fields[k])if(items(t).length)content+=entries(t);
  if(k==='fitness'&&Object.hasOwn(db.steps,date))content+='<div class="entry"><strong>'+num(db.steps[date]).toLocaleString('en-AU')+' steps</strong></div>';
  if(k==='wellness'&&(db.careDone[date]||[]).length)content+='<div class="entry"><strong>Self-care</strong><small>'+db.careDone[date].map(esc).join(' · ')+'</small></div>';
  if(k==='habits'&&(db.habitDone[date]||[]).length)content+='<div class="entry"><strong>Habit checklist</strong><small>'+db.habitDone[date].map(esc).join(' · ')+'</small></div>';
  if(k==='cycle'&&db.cycleDays[date])content+='<div class="entry"><strong>'+cycleText(db.cycleDays[date])+'</strong></div>';
  if(k==='photos')content+=db.photos.filter(x=>x.date===date).map(p=>'<div class="entry"><strong>Progress photo</strong><small>'+esc(p.caption||'No caption')+'</small></div>').join('');
  if(k==='bariatric'){if(db.bariDays[date])content+='<div class="entry"><strong>'+bariText(db.bariDays[date])+'</strong><small>'+rounded(sum('meals','protein')+num(db.bariDays[date].extraProtein))+' g protein logged · '+sum('water','ml')+' ml fluid logged</small></div>';let done=db.supplementDone[date]||[];if(done.length)content+='<div class="entry"><strong>Supplements checked</strong><small>'+[...db.supplements,...db.retiredSupplements].filter(s=>done.includes(s.id)).map(s=>esc(s.name)).join(' · ')+'</small></div>';content+=db.appointments.filter(a=>a.date===date).map(a=>'<div class="entry"><strong>'+esc(a.type)+'</strong><small>'+esc(a.note||'')+'</small></div>').join('')}
  if(content)out.push('<div class="history-title row"><h3 style="margin:0">'+esc(label)+'</h3><button class="tiny soft" data-jump="'+k+'">Open tracker</button></div>'+content);
 }
 $('dayEntries').innerHTML=filters.size?(out.join('')||empty('No matching entries for this date.')):empty('Choose a section to view its records.');
 $('historyDates').innerHTML='<h3 style="margin-top:22px">Recorded days</h3>'+(dates.filter(d=>d<=today()).length?'<div class="actions">'+dates.filter(d=>d<=today()).map(d=>'<button class="tiny '+(d===date?'primary':'soft')+'" data-history-date="'+d+'">'+esc(shortDate(d))+'</button>').join('')+'</div>':empty('Logged days will appear here.'));
}
function render(){renderHeader();applyTheme();renderEnergyLabels();renderMain();renderGoals();renderCycle();renderPhotos();renderMilestones();renderBari();renderExercises();renderReports();showPage()}
const val=id=>$(id).value.trim(), nonnegative=(id,{optional=true,max=Infinity,integer=false}={})=>{let v=val(id);if(!v&&optional)return null;let n=Number(v);if(v===''||!Number.isFinite(n)||n<0||n>max||(integer&&!Number.isInteger(n)))throw new Error('Enter a valid '+($(id).labels?.[0]?.textContent||'number')+'.');return n;};
function on(id,fn){$(id).onclick=e=>{try{fn(e)}catch(err){alert(err.message||'Please check your entry.')}}}
function reset(ids){ids.forEach(id=>$(id).value='')}
function setStatus(id,str){$(id).textContent=str}
function setCheck(k,v,checked){let a=new Set(db[k][date]||[]);checked?a.add(v):a.delete(v);db[k][date]=[...a];save()}
let appointmentEdit=null;
document.addEventListener('click',e=>{
 let b=e.target.closest('button');if(!b||b.disabled)return;let d=b.dataset;
 if(d.page){go(d.page);return}if(d.jump){go(d.jump,d.focus);return}
 if(d.water){add('water',{ml:+d.water});return}
 if(d.edit){if(d.edit==='water'){let w=db.water[+d.index];if(w){let input=prompt('Correct the recorded amount (ml):',String(w.ml));if(input!==null){let n=Number(input);if(input.trim()&&Number.isFinite(n)&&n>=0){w.ml=n;save()}else alert('Enter a valid amount in ml.')}}}else beginEdit(d.edit,+d.index);return}
 if(d.cancelEdit){editing=null;resetEditButtons();clearDrafts();loadDailyForms();render();return}
 if(d.delete){let idx=+d.index;if(db[d.delete]?.[idx]&&confirm('Delete this entry?')){db[d.delete].splice(idx,1);editing=null;resetEditButtons();if(['sleep','weights','measurements','reflections'].includes(d.delete)){clearDrafts();loadDailyForms()}save()}return}
 if(d.removeList){let isH=d.removeList==='habit',k=isH?'habits':'care',removed=db[k][+d.index];if(confirm('Remove this activity from your checklist? Past completed records are kept.')){db[k].splice(+d.index,1);save()}return}
 if(d.newmood){replaceDay('moods',{mood:d.newmood});return}
 if(d.goalDelete!=null){if(confirm('Remove this goal?')){db.goals.splice(+d.goalDelete,1);save()}return}
 if(d.photoDelete!=null){if(confirm('Delete this photo from your gallery?')){db.photos.splice(+d.photoDelete,1);save()}return}
 if(d.historyDate){setDate(d.historyDate);go('reports','historyDate');return}
 if(d.cycleDate){setDate(d.cycleDate);go('cycle','cycleFlow');return}
 if(d.theme){db.theme=d.theme;persist();render();return}
 if(d.energy){if(db.energy!==d.energy){let draft=val('mealCal')?fromEnergy(val('mealCal')):null;db.energy=d.energy;save();if(draft!==null)$('mealCal').value=energyValue(draft)}return}
 if(d.layout){db.layout=d.layout;persist();render();if(db.layout==='hub')go('hub');else go('options');return}
 if(d.exercise){editing=null;resetEditButtons();$('workName').value=d.exercise;go('fitness','workName');return}
 if(d.removeSupplement!=null){let s=db.supplements[+d.removeSupplement];if(s&&confirm('Remove this supplement from the checklist?')){db.retiredSupplements.push(...db.supplements.splice(+d.removeSupplement,1));save()}return}
 if(d.appointmentDelete!=null){if(confirm('Delete this appointment?')){db.appointments.splice(+d.appointmentDelete,1);appointmentEdit=null;$('saveAppointment').textContent='Save appointment';save()}return}
 if(d.appointmentEdit!=null){let a=db.appointments[+d.appointmentEdit];appointmentEdit=+d.appointmentEdit;$('appointmentDate').value=a.date;$('appointmentType').value=a.type;$('appointmentNote').value=a.note||'';$('saveAppointment').textContent='Update appointment';$('appointmentDate').scrollIntoView({behavior:'smooth',block:'center'});return}
});
document.addEventListener('change',e=>{
 let t=e.target,d=t.dataset;
 if(d.check){setCheck(d.check==='habit'?'habitDone':'careDone',t.value,t.checked);return}
 if(d.supplement){setCheck('supplementDone',d.supplement,t.checked);return}
 if(d.filter){t.checked?filters.add(d.filter):filters.delete(d.filter);renderReports();return}
 if(t.id==='filterAll'){filters=t.checked?new Set(historySections.map(x=>x[0])):new Set();renderReports()}
});
on('previousDay',()=>setDate(shift(date,-1)));on('nextDay',()=>setDate(shift(date,1)));on('returnToday',()=>setDate(today()));$('activeDate').onchange=()=>setDate($('activeDate').value);$('historyDate').onchange=()=>setDate($('historyDate').value);
on('showHub',()=>go('hub'));on('newAffirmation',()=>{let a=['Consistency is built one small choice at a time.','You do not need to do everything today.','Taking care of yourself matters.','Progress can be quiet and still be powerful.','You deserve to feel good in your own life.','Rest is part of your journey.'];let prev=$('affirmation').textContent;let choices=a.filter(x=>x!==prev);$('affirmation').textContent=choices[Math.floor(Math.random()*choices.length)]});
on('addMeal',()=>{if(!val('mealName'))throw Error('Please enter a meal.');let e=nonnegative('mealCal'),p=nonnegative('mealProtein'),c=nonnegative('mealCarbs'),f=nonnegative('mealFat');saveEditable('meals',{type:val('mealType'),name:val('mealName'),cal:fromEnergy(e||0),protein:p||0,carbs:c||0,fat:f||0});reset(['mealName','mealCal','mealProtein','mealCarbs','mealFat'])});
$('calGoal').onchange=()=>{try{let n=nonnegative('calGoal');db.calorieGoal=n?fromEnergy(n):null;save()}catch(e){alert(e.message);renderMain()}};
on('addHabit',()=>{let v=val('newHabit');if(!v)return;if(db.habits.includes(v))throw Error('That habit already exists.');db.habits.push(v);reset(['newHabit']);save()});
on('addCare',()=>{let v=val('newCare');if(!v)return;if(db.care.includes(v))throw Error('That activity already exists.');db.care.push(v);reset(['newCare']);save()});
on('saveGoal',()=>{if(!val('goalName'))throw Error('Enter a goal.');db.goals.push({name:val('goalName'),category:val('goalCategory'),target:val('goalTarget')});reset(['goalName','goalTarget']);save()});
on('saveSteps',()=>{let n=nonnegative('stepsInput',{optional:false,integer:true});db.steps[date]=n;save()});
on('addWorkout',()=>{if(!val('workName'))throw Error('Enter a workout.');let x={name:val('workName'),duration:nonnegative('workDuration')||0,intensity:val('workIntensity'),notes:val('workNotes'),sets:nonnegative('workSets',{integer:true}),reps:nonnegative('workReps',{integer:true}),weight:nonnegative('workWeight')};saveEditable('workouts',x);reset(['workName','workDuration','workNotes','workSets','workReps','workWeight'])});
$('waterGoal').onchange=()=>{try{db.waterGoal=nonnegative('waterGoal');save()}catch(e){alert(e.message);renderMain()}};
on('saveSleep',()=>{let h=nonnegative('sleepHours',{optional:false,max:24});saveEditable('sleep',{hours:h,quality:val('sleepQuality')},true)});
on('saveWeight',()=>{let v=nonnegative('weightInput',{optional:false});if(v===0)throw Error('Enter a weight greater than zero.');saveEditable('weights',{value:v},true)});
on('saveMeasurements',()=>{let values={};['waist','hips','chest','arms','thighs'].forEach(k=>{let n=nonnegative(k);if(n!==null)values[k]=n});if(!Object.keys(values).length)throw Error('Enter a measurement.');saveEditable('measurements',{values},true)});
on('saveGlucose',()=>{let v=nonnegative('glucoseValue',{optional:false});saveEditable('glucose',{value:v,context:val('glucoseContext'),notes:val('glucoseNotes')});reset(['glucoseValue','glucoseNotes'])});
on('saveDiabetes',()=>{if(!val('diabetesNotes'))return;saveEditable('diabetesNotes',{text:val('diabetesNotes')});reset(['diabetesNotes'])});
on('saveReflection',()=>{let x={win:val('journalWin'),grateful:val('journalGrateful'),tomorrow:val('journalTomorrow')};if(!Object.values(x).some(Boolean))throw Error('Add a reflection before saving.');saveEditable('reflections',x,true)});
on('saveJournal',()=>{if(!val('journalText'))return;saveEditable('journals',{text:val('journalText')});reset(['journalText'])});
on('saveCycle',()=>{let x={flow:val('cycleFlow'),symptoms:selectedChips('cycleSymptoms'),notes:val('cycleNote')};if(!x.flow&&!x.symptoms.length&&!x.notes)throw Error('Choose a flow, symptoms or add a note.');db.cycleDays[date]=x;save();setStatus('cycleStatus','Daily cycle log saved.')});
on('clearCycle',()=>{if(db.cycleDays[date]&&confirm('Remove the cycle log for '+shortDate(date)+'?')){delete db.cycleDays[date];loadCycleForm();save()}});
on('prevMonth',()=>{calendarDate=new Date(calendarDate.getFullYear(),calendarDate.getMonth()-1,1,12);renderCycle()});on('nextMonth',()=>{calendarDate=new Date(calendarDate.getFullYear(),calendarDate.getMonth()+1,1,12);renderCycle()});
on('savePhoto',()=>{const f=$('photoFile').files[0],day=val('photoDate')||date,caption=val('photoCaption');if(!f)throw Error('Choose a photo first.');if(!validDate(day)||day>today())throw Error('Choose a valid photo date.');if(db.photos.length>=12)throw Error('Browser storage can be limited. Export a backup then remove older photos before adding more.');let reader=new FileReader();reader.onerror=()=>setStatus('photoStatus','Could not read that image.');reader.onload=()=>{let img=new Image();img.onerror=()=>setStatus('photoStatus','Could not open that image. Try a JPEG or PNG.');img.onload=()=>{const c=document.createElement('canvas'),scale=Math.min(1,850/Math.max(img.width,img.height));c.width=Math.round(img.width*scale);c.height=Math.round(img.height*scale);c.getContext('2d').drawImage(img,0,0,c.width,c.height);const data=c.toDataURL('image/jpeg',.65);db.photos.push({date:day,caption,data});if(persist()){render();reset(['photoFile','photoCaption']);setStatus('photoStatus','Photo saved on this device.')}else db.photos.pop()};img.src=reader.result};reader.readAsDataURL(f)});
on('saveSurgeryPlan',()=>{let d=val('surgeryDate');if(d&&!validDate(d))throw Error('Choose a valid surgery date.');let vals={surgeryDate:d};['fluidDays','pureeDays','softDays'].forEach(k=>vals[k]=nonnegative(k,{optional:false,max:365,integer:true}));vals.proteinGoal=nonnegative('proteinGoal');db.bariPlan=vals;save()});
$('extraProtein').oninput=updateBariProtein;
on('saveBariDay',()=>{let x={stage:val('bariStage'),extraProtein:nonnegative('extraProtein')||0,symptoms:selectedChips('bariSymptoms'),tolerance:val('bariTolerance'),note:val('bariNote')};db.bariDays[date]=x;save();setStatus('bariStatus','Recovery check-in saved.')});
on('addSupplement',()=>{let v=val('supplementName');if(!v)throw Error('Enter the name of your supplement or medication.');db.supplements.push({id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),name:v,details:val('supplementDetails')});reset(['supplementName','supplementDetails']);save()});
on('saveAppointment',()=>{let d=val('appointmentDate');if(!validDate(d)||!val('appointmentType'))throw Error('Enter a date and appointment type.');let x={date:d,type:val('appointmentType'),note:val('appointmentNote')};if(appointmentEdit!==null)db.appointments[appointmentEdit]=x;else db.appointments.push(x);appointmentEdit=null;$('saveAppointment').textContent='Save appointment';reset(['appointmentType','appointmentNote']);save()});
$('exerciseSearch').oninput=renderExercises;$('exerciseCategory').onchange=renderExercises;$('programChoice').onchange=()=>{db.program=val('programChoice');save()};
$('reportPeriod').onchange=renderReports;
on('saveProfile',()=>{let b=val('profileBirthday');if(b&&(!validDate(b)||b>today()))throw Error('Choose a valid birthday.');db.name=val('profileName');db.birthday=b;save();setStatus('profileStatus','Your profile has been saved.')});
function setProfileFields(){$('profileName').value=db.name||'';$('profileBirthday').value=db.birthday||'';$('profileBirthday').max=today()}
function download(name,content,type){let a=document.createElement('a'),u=URL.createObjectURL(new Blob([content],{type}));a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000)}
on('exportJson',()=>download('for-me-backup-'+today()+'.json',JSON.stringify(db,null,2),'application/json'));
on('exportCsv',()=>{let rows=[['type','date','details']];for(const k of ['meals','workouts','water','sleep','moods','journals','reflections','weights','measurements','glucose','diabetesNotes','appointments'])for(const x of db[k])rows.push([k,x.date,JSON.stringify(x)]);for(const k of maps)for(const [d,x] of Object.entries(db[k]))rows.push([k,d,JSON.stringify(x)]);for(const x of db.photos)rows.push(['photo',x.date,x.caption||'']);download('for-me-records-'+today()+'.csv',rows.map(r=>r.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\n'),'text/csv')});
on('restoreBackup',async()=>{let file=$('restoreFile').files[0];if(!file){alert('Choose a For Me JSON backup first.');return}try{let raw=JSON.parse(await file.text());if(!raw||typeof raw!=='object'||!Array.isArray(raw.meals)||!Array.isArray(raw.habits)||!Array.isArray(raw.workouts))throw Error('This does not appear to be a For Me backup.');if(confirm('Replace the current browser records with this backup? Export your current records first if needed.')){let before=db;db=normalise(raw);if(persist()){location.reload()}else db=before}}catch(e){alert(e.message||'Could not restore this backup.')}});
on('clearData',()=>{if(confirm('Permanently clear all For Me data on this browser? Export a backup first if needed.')){localStorage.removeItem(key);location.reload()}});

// Preserve the original barcode lookup and scanner; convert display energy only.
let scannerControls=null,scannerReader=null,scannedProduct=null,scannerLibPromise=null;
function loadScannerLibrary(){if(window.ZXing)return Promise.resolve(window.ZXing);if(scannerLibPromise)return scannerLibPromise;scannerLibPromise=new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='https://unpkg.com/@zxing/library@0.21.3/umd/index.min.js';script.onload=()=>window.ZXing?resolve(window.ZXing):reject(new Error('Scanner library unavailable'));script.onerror=()=>reject(new Error('Could not load scanner library. Check your internet connection.'));document.head.appendChild(script)});return scannerLibPromise}
function stopBarcodeScanner(){try{if(scannerReader){scannerReader.reset();scannerReader=null}}catch(e){}try{if(scannerControls){scannerControls.stop();scannerControls=null}}catch(e){}const video=$('barcodeVideo');if(video&&video.srcObject){video.srcObject.getTracks().forEach(t=>t.stop());video.srcObject=null}if(video)video.classList.add('hidden');$('stopScanner').disabled=true}
async function lookupFoodBarcode(code){code=String(code||'').replace(/\D/g,'');if(!/^[0-9]{8,14}$/.test(code)){ $('scanStatus').textContent='Please enter a valid 8–14 digit barcode.';return} $('scanStatus').textContent='Looking up product…';$('barcodeResult').classList.add('hidden');try{const response=await fetch('https://world.openfoodfacts.org/api/v2/product/'+encodeURIComponent(code)+'.json?fields=code,product_name,product_name_en,brands,quantity,nutriments,serving_size');if(!response.ok)throw new Error('Product database unavailable');const data=await response.json();if(data.status!==1||!data.product)throw new Error('We could not find this product. Try entering its nutrition manually.');const p=data.product,n=p.nutriments||{};const kcal=Number(n['energy-kcal_100g']??(Number(n.energy_100g)/4.184));const protein=Number(n.proteins_100g),carbs=Number(n.carbohydrates_100g),fat=Number(n.fat_100g);if(!Number.isFinite(kcal)&&!Number.isFinite(protein)&&!Number.isFinite(carbs)&&!Number.isFinite(fat))throw new Error('This product has no usable nutrition information in the database.');scannedProduct={name:p.product_name||p.product_name_en||'Scanned food',brand:p.brands||'',barcode:code,per100:{cal:Number.isFinite(kcal)?kcal:0,protein:Number.isFinite(protein)?protein:0,carbs:Number.isFinite(carbs)?carbs:0,fat:Number.isFinite(fat)?fat:0},type:$('mealType').value};$('productTitle').textContent=scannedProduct.name;$('productBrand').textContent=[p.brands,p.quantity].filter(Boolean).join(' · ')||'Nutrition values per 100 g';$('productGrams').value=100;$('barcodeResult').classList.remove('hidden');$('scanStatus').textContent='Product found. Adjust the amount you ate below.';updateScannedNutrition()}catch(err){$('scanStatus').textContent=err.message||'Could not look up this barcode. Please try again.'}}
function updateScannedNutrition(){if(!scannedProduct)return;const factor=(Number($('productGrams').value)||0)/100;const v=scannedProduct.per100;$('productCal').textContent=energyValue(v.cal*factor);$('productProtein').textContent=(v.protein*factor).toFixed(1)+'g';$('productCarbs').textContent=(v.carbs*factor).toFixed(1)+'g';$('productFat').textContent=(v.fat*factor).toFixed(1)+'g'}
$('lookupBarcode').onclick=()=>lookupFoodBarcode($('barcodeInput').value);$('barcodeInput').addEventListener('keydown',e=>{if(e.key==='Enter')lookupFoodBarcode($('barcodeInput').value)});$('productGrams').oninput=updateScannedNutrition;
$('startScanner').onclick=async()=>{stopBarcodeScanner();$('scanStatus').textContent='Starting camera…';try{const ZX=await loadScannerLibrary();const video=$('barcodeVideo');video.classList.remove('hidden');const reader=new ZX.BrowserMultiFormatReader();scannerReader=reader;$('stopScanner').disabled=false;scannerControls=await reader.decodeFromVideoDevice(undefined,video,(result,error,controls)=>{if(result){const code=result.getText();$('barcodeInput').value=code;stopBarcodeScanner();lookupFoodBarcode(code)} });}catch(err){stopBarcodeScanner();$('scanStatus').textContent=err.name==='NotAllowedError'?'Camera permission was denied. Allow camera access in iPhone Settings, or enter the barcode manually.':(err.message||'Could not start camera. Use manual barcode entry instead.')}};
$('stopScanner').onclick=()=>{stopBarcodeScanner();$('scanStatus').textContent='Camera stopped.'};$('addScannedFood').onclick=()=>{if(!scannedProduct)return;const factor=(Number($('productGrams').value)||0)/100;if(factor<=0)return alert('Enter an amount greater than zero.');const v=scannedProduct.per100;add('meals',{type:$('mealType').value,name:scannedProduct.name+' ('+$('productGrams').value+' g)',cal:Math.round(v.cal*factor),protein:+(v.protein*factor).toFixed(1),carbs:+(v.carbs*factor).toFixed(1),fat:+(v.fat*factor).toFixed(1),barcode:scannedProduct.barcode,source:'Open Food Facts'});$('barcodeResult').classList.add('hidden');$('scanStatus').textContent='Added to your food diary.';scannedProduct=null};
// First-run setup: maintain a single database and one active date.
$('programChoice').innerHTML=Object.keys(programs).map(p=>'<option>'+esc(p)+'</option>').join('');
// Connect labels on the original fields to their inputs for accessibility.
$$('.field').forEach(f=>{let label=f.querySelector('label'),input=f.querySelector('input,textarea,select');if(label&&input&&input.id&&!label.htmlFor)label.htmlFor=input.id});
setProfileFields();loadBariPlan();clearDrafts();loadDailyForms();currentPage=db.layout==='hub'?'hub':'home';
persist();render();
if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js').catch(()=>{});
})();
