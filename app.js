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
// Today cards are independent of menu visibility. New cards start hidden.
const coreDash=['dashReminder','dashStats','dashQuickAdd','dashHabitProgress','dashChecklists'];
const coreDashNames={dashReminder:'A little reminder',dashStats:'Daily statistics',dashQuickAdd:'Quick add',dashHabitProgress:'Daily habit progress',dashChecklists:'Daily habits'};
const logCount=(n,label)=>n?n+' '+label+(n===1?'':'s')+' recorded':'Nothing logged for this day';
const latest=(k)=>items(k).at(-1);
const exCount=(k,label)=>logCount(exRows(k).length,label);
const pinWidgets={
 dashNutrition:{group:'Nutrition',name:'Macros & nutrition',page:'nutrition',focus:'totalProtein',summary:()=>energy(sum('meals','cal'))+' · '+rounded(sum('meals','protein'))+' g protein · '+rounded(sum('meals','carbs'))+' g carbs · '+rounded(sum('meals','fat'))+' g fat · '+rounded(sum('meals','fibre'))+' g fibre · '+rounded(sum('meals','sugar'))+' g sugar',actions:[['Nutrition log','mealName'],['Energy goal','calGoal']]},
 dashMeals:{group:'Nutrition',name:'Food diary & barcode scanner',page:'nutrition',focus:'mealName',summary:()=>logCount(items('meals').length,'meal'),actions:[['Log food','mealName'],['Scan barcode','barcodeInput']]},
 dashRecipes:{group:'Nutrition',name:'Favourite foods & recipes',page:'nutrition',focus:'favoriteSearch',summary:()=>extra().favorites.length+' favourites · '+extra().recipes.length+' recipes',actions:[['Favourites','favoriteSearch'],['Recipes','recipeName'],['Copy meals','copyDate']]},
 dashMealPlan:{group:'Nutrition',name:'Meal planner & shopping list',page:'nutrition',focus:'planMealDate',summary:()=>extra().mealPlans.filter(x=>x.date===date).map(x=>x.name).join(' · ')||'No meals planned for this day'},
 dashWaterTracker:{group:'Wellness',name:'Water tracker',page:'wellness',focus:'waterValue',summary:()=>sum('water','ml')+' ml logged'+(db.waterGoal?' / '+db.waterGoal+' ml personal goal':''),detail:()=>'<div class="bar"><span style="width:'+ratio(sum('water','ml'),db.waterGoal)+'%"></span></div><div class="actions">'+[250,500,750,1000].map(n=>'<button class="soft tiny" data-water="'+n+'">+'+n+' ml</button>').join('')+'</div>'},
 dashSleep:{group:'Wellness',name:'Sleep',page:'wellness',focus:'sleepHours',summary:()=>latest('sleep')?latest('sleep').hours+' hours · '+(latest('sleep').quality||''):'Sleep not recorded'},
 dashEnergyStress:{group:'Wellness',name:'Energy & stress',page:'wellness',focus:'energyLevel',summary:()=>{let r=exRows('energyStress').at(-1);return r?'Energy: '+r.energy+' · Stress: '+r.stress:'Energy and stress not recorded'}},
 dashCare:{group:'Wellness',name:'Self-care checklist',page:'wellness',focus:'careList',summary:()=>((db.careDone[date]||[]).filter(x=>db.care.includes(x)).length)+' of '+db.care.length+' checked',detail:()=>checkedList('care',true)},
 dashCareIdeas:{group:'Wellness',name:'Self-care ideas',page:'wellness',focus:'careIdeas',summary:()=>db.care.length+' activities on your checklist'},
 dashHydrationReminders:{group:'Wellness',name:'Hydration reminders',page:'wellness',focus:'hydrationTime',summary:()=>extra().dailyReminders.filter(x=>x.kind==='hydration'&&x.enabled!==false).length+' active reminders'},
 dashGoals:{group:'Goals & Habits',name:'Personal goals',page:'habits',focus:'goalName',summary:()=>db.goals.length?db.goals.map(x=>x.name).slice(0,3).join(' · '):'No personal goals yet'},
 dashStreaks:{group:'Goals & Habits',name:'Habit streak calendar',page:'habits',focus:'streakCalendar',summary:()=>Object.values(db.habitDone).filter(x=>x?.length).length+' days with habits checked'},
 dashStepsTracker:{group:'Workouts',name:'Daily steps',page:'fitness',focus:'stepsInput',summary:()=>Object.hasOwn(db.steps,date)?num(db.steps[date]).toLocaleString('en-AU')+' steps':'Steps not recorded'},
 dashWorkouts:{group:'Workouts',name:'Workout log',page:'fitness',focus:'workName',summary:()=>logCount(items('workouts').length,'workout')+' · '+sum('workouts','duration')+' min'},
 dashPrograms:{group:'Workouts',name:'Workout programs',page:'fitness',focus:'programChoice',summary:()=>db.program||'Choose a workout template'},
 dashExerciseLibrary:{group:'Workouts',name:'Exercise library & demonstrations',page:'fitness',focus:'exerciseSearch',summary:()=>exerciseLibrary.length+' exercises to explore'},
 dashRoutines:{group:'Workouts',name:'Custom workout routines',page:'fitness',focus:'routineName',summary:()=>extra().routines.length+' saved routines'},
 dashRestTimer:{group:'Workouts',name:'Rest timer',page:'fitness',focus:'restSeconds',summary:()=> 'Choose your rest interval between sets'},
 dashWorkoutPlan:{group:'Workouts',name:'Workout calendar & recovery',page:'fitness',focus:'workPlanDate',summary:()=>extra().workPlans.filter(x=>x.date===date).map(x=>x.name).join(' · ')||exRows('recoveries').at(-1)?.type||'No workout planned for this day',actions:[['Calendar','workPlanDate'],['Recovery log','restDayType']]},
 dashWorkoutTrend:{group:'Workouts',name:'Exercise progression',page:'fitness',focus:'exerciseTrendName',summary:()=>db.workouts.length+' workouts available for trends'},
 dashWeight:{group:'Progress',name:'Weight tracker',page:'progress',focus:'weightInput',summary:()=>latest('weights')?latest('weights').value+' kg':'Weight not recorded for this day'},
 dashMeasurements:{group:'Progress',name:'Body measurements & graphs',page:'progress',focus:'waist',summary:()=>latest('measurements')?'Measurements recorded for this day':'No measurements recorded for this day',actions:[['Log measurements','waist'],['View graphs','measurementMetric']]},
 dashPhotos:{group:'Progress',name:'Progress photos',page:'progress',focus:'photoFile',summary:()=>db.photos.length+' photos in your private gallery',actions:[['Add photo','photoFile'],['Gallery','photoGallery']]},
 dashNSV:{group:'Progress',name:'Non-scale victories',page:'progress',focus:'nsvCategory',summary:()=>exRows('nsv').at(-1)?.note||'Celebrate a small win'},
 dashMilestones:{group:'Progress',name:'Milestones',page:'milestones',focus:'milestoneList',summary:()=>extra().seenMilestones.length+' achievements celebrated'},
 dashGlucose:{group:'Glucose',name:'Glucose readings & trends',page:'glucose',focus:'glucoseValue',summary:()=>latest('glucose')?latest('glucose').value+' mmol/L · latest recorded reading':'No readings logged for this day',actions:[['Log glucose','glucoseValue'],['Trends','glucoseTrendRange']]},
 dashA1c:{group:'Glucose',name:'HbA1c history',page:'glucose',focus:'a1cDate',summary:()=>{let r=extra().a1c.filter(x=>x.date<=date).sort((a,b)=>a.date.localeCompare(b.date)).at(-1);return r?r.result+' '+r.unit+' · '+shortDate(r.date):'No results recorded'}},
 dashInsulin:{group:'Glucose',name:'Insulin delivery record',page:'glucose',focus:'insulinBasal',summary:()=>{let r=exRows('insulin').at(-1);return r?.total!=null?r.total+' U total recorded':logCount(exRows('insulin').length,'delivery record')}},
 dashEpisodes:{group:'Glucose',name:'Hypo & hyperglycaemia episodes',page:'glucose',focus:'episodeType',summary:()=>exCount('episodes','episode')},
 dashDevices:{group:'Glucose',name:'Pump & sensor reminders',page:'glucose',focus:'siteChange',summary:()=>[['Site',extra().devices.siteDue],['Sensor',extra().devices.sensorDue]].filter(x=>validDate(x[1])).map(([s,d])=>s+': '+shortDate(d)).join(' · ')||'No change dates planned'},
 dashDiabetesNotes:{group:'Glucose',name:'Diabetes care notes',page:'glucose',focus:'diabetesNotes',summary:()=>logCount(items('diabetesNotes').length,'note')},
 dashJournal:{group:'Journal',name:'Journal, mood & prompts',page:'journal',focus:'journalText',summary:()=> (latest('moods')?.mood||'Mood not recorded')+' · '+items('journals').length+' journal notes',actions:[['Journal','journalText'],['Mood','journalMoods'],['Prompts','guidedPrompt']]},
 dashGratitude:{group:'Journal',name:'Gratitude & daily reflection',page:'journal',focus:'gratitudeText',summary:()=>exRows('gratitude').length+' gratitude entries · '+items('reflections').length+' reflection(s)',actions:[['Gratitude','gratitudeText'],['Reflection','journalWin']]},
 dashMonthly:{group:'Journal',name:'Monthly reflections',page:'journal',focus:'reflectionMonth',summary:()=>extra().monthlyReflections.some(r=>r.month===date.slice(0,7))?'This month has a reflection':'This month has no reflection yet'},
 dashVision:{group:'Journal',name:'Personal vision board',page:'journal',focus:'visionTitle',summary:()=>extra().vision.length+' saved intentions & images'},
 dashCycle:{group:'Cycle',name:'Cycle log, symptoms & calendar',page:'cycle',focus:'cycleFlow',summary:()=>{let x=db.cycleDays[date];return x?[x.flow,(x.symptoms||[]).join(', ')].filter(Boolean).join(' · '):'No cycle record for this day'},actions:[['Daily log','cycleFlow'],['Period calendar','cycleCalendar']]},
 dashBariatric:{group:'Bariatric',name:'Bariatric recovery & protein',page:'bariatric',focus:'bariStage',summary:()=>rounded(sum('meals','protein')+num(db.bariDays[date]?.extraProtein))+' g protein · '+sum('water','ml')+' ml fluids'+(db.bariDays[date]?.stage?' · '+db.bariDays[date].stage:'')},
 dashVitamins:{group:'Bariatric',name:'Vitamins, supplements & medications',page:'bariatric',focus:'supplementName',summary:()=>db.supplements.filter(s=>(db.supplementDone[date]||[]).includes(s.id)).length+' of '+db.supplements.length+' checked',detail:()=>supplementChecklist(true),actionLabel:'Manage checklist'},
 dashTolerance:{group:'Bariatric',name:'Food tolerance diary',page:'bariatric',focus:'toleranceFood',summary:()=>exCount('foodTolerance','observation')},
 dashSurgery:{group:'Bariatric',name:'Surgery countdown & appointments',page:'bariatric',focus:'surgeryDate',summary:()=>validDate(db.bariPlan.surgeryDate)?$('surgeryDay').textContent:'No surgery date set',actions:[['Surgery plan','surgeryDate'],['Appointments','appointmentDate']]},
 dashBlood:{group:'Bariatric',name:'Blood tests & pathology',page:'bariatric',focus:'bloodDate',summary:()=>extra().bloodTests.length+' results · '+extra().pathology.length+' pathology appointments'},
 dashVaping:{group:'Quit Vaping',name:'Quit vaping journey',page:'vaping',focus:'vapeStatus',summary:()=> (extra().quitVaping.days[date]?.status||'No check-in')+' · '+vapeStats().days+' recorded vape-free days',actions:[['Check-in','vapeStatus'],['Cravings','cravingIntensity'],['Quit plan','vapeQuitDate'],['Calendar','vapeCalendar']]},
 dashReports:{group:'Reports',name:'Reports & daily history',page:'reports',focus:'reportPeriod',summary:()=>recordedDates().length+' days with recorded entries',actions:[['Reports','reportPeriod'],['Daily history','historyDate']]},
 dashReminders:{group:'Options',name:'Daily reminders',page:'options',focus:'reminderTitle',summary:()=>extra().dailyReminders.filter(x=>x.enabled!==false).length+' active reminders'},
 dashAppearance:{group:'Options',name:'Profile & appearance',page:'options',focus:'themeChoices',summary:()=>db.theme[0].toUpperCase()+db.theme.slice(1)+' theme · '+energyLabel(),actions:[['Profile','profileName'],['Appearance','themeChoices'],['Habit & goal categories','newCategory']]},
 dashData:{group:'Options',name:'Your data & backup',page:'options',focus:'exportJson',summary:()=> 'Export or restore your private records'}
};
const dashboardNames={...coreDashNames,...Object.fromEntries(Object.entries(pinWidgets).map(([id,w])=>[id,w.name]))};
const dashboardDefaults=()=>({order:Object.keys(dashboardNames),hidden:Object.keys(pinWidgets)});
function normaliseDashboard(raw){
 let d=dashboardDefaults();if(!raw||typeof raw!=='object'||!Array.isArray(raw.order))return d;
 const prior=[...new Set(raw.order.filter(id=>Object.hasOwn(dashboardNames,id)))],missing=d.order.filter(id=>!prior.includes(id));
 return {order:[...prior,...missing],hidden:[...new Set([...(Array.isArray(raw.hidden)?raw.hidden.filter(id=>Object.hasOwn(dashboardNames,id)):[]),...missing.filter(id=>Object.hasOwn(pinWidgets,id))])]};
}
function supplementChecklist(compact=false){
 const taken=db.supplementDone[date]||[];
 return db.supplements.length?db.supplements.map((s,i)=>'<div class="row entry"><label class="habit" style="flex:1"><input type="checkbox" data-supplement="'+esc(s.id)+'" '+(taken.includes(s.id)?'checked':'')+'><span>'+esc(s.name)+((s.details||s.timing)?'<small>'+esc([s.details,s.timing].filter(Boolean).join(' · '))+'</small>':'')+'</span></label>'+(compact?'':'<div class="actions"><button class="tiny soft" data-edit-supplement="'+i+'">Edit</button><button class="tiny soft" data-remove-supplement="'+i+'">Remove</button></div>')+'</div>').join(''):empty('Add your prescribed supplements or medications.');
}
function renderPinnedCard(id,w){
 let actions=w.actions||[[w.actionLabel||'Open tracker',w.focus]];
 $(id).innerHTML='<h3>'+esc(w.name)+'</h3><p class="pin-summary">'+esc(w.summary())+'</p>'+(w.detail?w.detail():'')+'<div class="actions pin-actions">'+actions.map(([label,focus])=>'<button class="soft tiny" data-pin-page="'+esc(w.page)+'" data-pin-focus="'+esc(focus)+'">'+esc(label)+'</button>').join('')+'</div>';
}

const extraDefaults=()=>({favorites:[],recipes:[],mealPlans:[],shoppingChecks:{},nsv:[],bloodTests:[],pathology:[],foodTolerance:[],a1c:[],insulin:[],episodes:[],devices:{siteChange:'',siteDue:'',sensorChange:'',sensorDue:''},routines:[],workPlans:[],recoveries:[],energyStress:[],gratitude:[],monthlyReflections:[],vision:[],dailyReminders:[],reminderFired:{},habitCategories:['General','Wellbeing','Nutrition','Movement','Personal'],goalCategories:['Movement','Nutrition','Wellbeing','Sleep','Personal'],habitCategoryByName:{},hiddenSections:[],hiddenViews:[],dashboard:dashboardDefaults(),programSessions:{},programOptions:{},seenMilestones:[],milestonesReady:false,uiGeneration:17,quitVaping:{plan:{quitDate:'',weeklyCost:null,reasons:'',support:''},days:{},cravings:[]}});
function normaliseExtra(raw) {let d=extraDefaults(),x={...d,...(raw&&typeof raw==='object'?raw:{})};for(const [k,v] of Object.entries(d)){if(Array.isArray(v)&&!Array.isArray(x[k]))x[k]=v;else if(v&&typeof v==='object'&&!Array.isArray(v)&&(!x[k]||typeof x[k]!=='object'||Array.isArray(x[k])))x[k]=v}x.devices={...d.devices,...x.devices};x.quitVaping={...d.quitVaping,...x.quitVaping};x.quitVaping.plan={...d.quitVaping.plan,...(x.quitVaping.plan||{})};if(!x.quitVaping.days||typeof x.quitVaping.days!=='object'||Array.isArray(x.quitVaping.days))x.quitVaping.days={};if(!Array.isArray(x.quitVaping.cravings))x.quitVaping.cravings=[];x.dashboard=normaliseDashboard(raw?.dashboard);return x}
const defaults=()=>({calorieGoal:null,waterGoal:null,habits:['Drink water','Move my body','Eat nourishing meals','Take vitamins','Evening wind-down'],habitDone:{},meals:[],workouts:[],water:[],steps:{},sleep:[],moods:[],journals:[],care:['Morning skincare','Evening skincare','Stretch','Read for 10 minutes'],careDone:{},weights:[],measurements:[],glucose:[],diabetesNotes:[],reflections:[],plans:[],periods:[],goals:[],photos:[],reminders:[],selfCarePlans:[],resetNotes:[],recipes:[],shoppingItems:[],milestones:[],extraV2:extraDefaults(),theme:'pink',energy:'kcal',layout:'grouped',name:'',birthday:'',cycleDays:{},bariDays:{},bariPlan:{surgeryDate:'',fluidDays:14,pureeDays:14,softDays:14,proteinGoal:90},supplements:[],retiredSupplements:[],supplementDone:{},appointments:[],program:'Full body',cycleMigrated:false});
const arrays=['habits','meals','workouts','water','sleep','moods','journals','care','weights','measurements','glucose','diabetesNotes','reflections','plans','periods','goals','photos','reminders','selfCarePlans','resetNotes','recipes','shoppingItems','milestones','supplements','retiredSupplements','appointments'];
const maps=['habitDone','careDone','steps','cycleDays','bariDays','supplementDone'];
function normalise(raw){
 const base=defaults(), out={...base,...raw};
 arrays.forEach(k=>{if(!Array.isArray(out[k]))out[k]=base[k]});
 maps.forEach(k=>{if(!out[k]||typeof out[k]!=='object'||Array.isArray(out[k]))out[k]={}});
 out.bariPlan={...base.bariPlan,...(out.bariPlan||{})};out.extraV2=normaliseExtra(out.extraV2);for(const g of out.goals)if(g.category&&!out.extraV2.goalCategories.includes(g.category))out.extraV2.goalCategories.push(g.category);
 out.theme=({pinkcream:'pink',pinkgreen:'pink',greencream:'green'})[out.theme]||out.theme;
 if(!['pink','green','blue','purple','orange','yellow'].includes(out.theme))out.theme='pink';
 if(!['kcal','kj'].includes(out.energy))out.energy='kcal';
 if(!['grouped','tabs','hub'].includes(out.layout))out.layout='grouped';if(raw?.extraV2?.uiGeneration!==17&&out.layout==='tabs')out.layout='grouped';out.extraV2.uiGeneration=17;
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
const historySections=[['nutrition','Nutrition'],['fitness','Workouts'],['wellness','Wellness'],['habits','Goals & Habits'],['progress','Progress'],['glucose','Glucose'],['journal','Journal'],['cycle','Cycle'],['photos','Photos'],['bariatric','Bariatric'],['vaping','Quit Vaping']];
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
 case 'meals':page='nutrition';focus='mealName';set('mealType',x.type||'Breakfast');set('mealName',x.name);set('mealCal',energyValue(x.cal));set('mealProtein',x.protein);set('mealCarbs',x.carbs);set('mealFat',x.fat);set('mealFibre',x.fibre);set('mealSugar',x.sugar);break;
 case 'workouts':page='fitness';focus='workName';set('workName',x.name);set('workDuration',x.duration);set('workIntensity',x.intensity||'Gentle');set('workNotes',x.notes);set('workSets',x.sets);set('workReps',x.reps);set('workWeight',x.weight);break;
 case 'sleep':page='wellness';focus='sleepHours';set('sleepHours',x.hours);set('sleepQuality',x.quality||'Good');break;
 case 'weights':page='progress';focus='weightInput';set('weightInput',x.value);break;
 case 'measurements':page='progress';focus='waist';['waist','hips','chest','arms','thighs','neck'].forEach(n=>set(n,x.values?.[n]));break;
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
const formats={meals:x=>esc(x.type)+' · '+esc(x.name)+' — '+energy(x.cal)+(num(x.protein)?' · '+rounded(x.protein)+'g protein':'')+(x.fibre!=null?' · '+rounded(x.fibre)+'g fibre':'')+(x.sugar!=null?' · '+rounded(x.sugar)+'g sugar':''),workouts:workoutsText,water:x=>num(x.ml)+' ml',sleep:x=>esc(x.hours)+' hours · '+esc(x.quality||''),weights:x=>esc(x.value)+' kg',measurements:x=>Object.entries(x.values||{}).map(([k,v])=>esc(k)+' '+esc(v)+' cm').join(' · '),glucose:x=>esc(x.value)+' mmol/L · '+esc(x.context||'')+(x.notes?' · '+esc(x.notes):''),diabetesNotes:x=>esc(x.text),moods:x=>esc(x.mood),journals:x=>esc(x.text),reflections:x=>'<b>Went well:</b> '+esc(x.win||'—')+'<br><b>Grateful for:</b> '+esc(x.grateful||'—')+'<br><b>Tomorrow:</b> '+esc(x.tomorrow||'—')};
function entries(k,d=date){let arr=items(k,d);return arr.length?arr.slice().reverse().map(x=>{let i=db[k].indexOf(x);return '<div class="entry"><div class="row"><div><strong>'+formats[k](x)+'</strong>'+(x.time?'<small>'+esc(x.time)+'</small>':'')+'</div><div class="actions">'+((editBtns[k]||k==='water')?'<button class="tiny soft" data-edit="'+k+'" data-index="'+i+'">Edit</button>':'')+'<button class="tiny soft" data-delete="'+k+'" data-index="'+i+'">Delete</button></div></div></div>'}).join(''):empty()}
const checkedList=(kind,compact=false)=>{let k=kind==='habit'?'habits':'care',done=db[k==='habits'?'habitDone':'careDone'][date]||[];return db[k].length?db[k].map((h,i)=>'<div class="row"><label class="habit" style="flex:1"><input type="checkbox" data-check="'+kind+'" value="'+esc(h)+'" '+(done.includes(h)?'checked':'')+'><span>'+esc(h)+(!compact&&kind==='habit'&&extra().habitCategoryByName[h]?'<small>'+esc(extra().habitCategoryByName[h])+'</small>':'')+'</span></label>'+(compact?'':'<button class="tiny soft" data-remove-list="'+kind+'" data-index="'+i+'">Remove</button>')+'</div>').join(''):empty('Add an activity to get started.')};
const periodFlow=f=>['Light','Medium','Heavy','Period (unspecified)'].includes(f);
const cycleSymptoms=['Cramps','Bloating','Headache','Back pain','Breast tenderness','Acne','Fatigue','Mood changes','Cravings','Nausea','Pelvic pain','Other'];
const bariSymptoms=['Nausea','Vomiting','Reflux','Abdominal discomfort','Bloating','Constipation','Diarrhoea','Dizziness','Fatigue','Food intolerance','Difficulty drinking','Other'];
const chips=(id,arr,selected=[])=>$(id).innerHTML=arr.map(v=>'<label class="chip"><input type="checkbox" value="'+esc(v)+'" '+(selected.includes(v)?'checked':'')+'>'+esc(v)+'</label>').join('');
const selectedChips=id=>$$('#'+id+' input:checked').map(x=>x.value);
function recordedDates(){let out=new Set();['meals','workouts','water','sleep','moods','journals','weights','measurements','glucose','diabetesNotes','reflections','photos','appointments'].forEach(k=>db[k].forEach(x=>{if(validDate(x.date)&&x.date<=today())out.add(x.date)}));['habitDone','careDone','supplementDone'].forEach(k=>Object.entries(db[k]).forEach(([d,v])=>{if(v?.length&&validDate(d))out.add(d)}));['cycleDays','bariDays','steps'].forEach(k=>Object.keys(db[k]).forEach(d=>{if(validDate(d))out.add(d)}));for(const d of extraDates())out.add(d);return [...out].sort().reverse()}
function renderMain(){
 const meals=items('meals'),work=items('workouts'),ml=sum('water','ml'),done=(db.habitDone[date]||[]).length,steps=num(db.steps[date]),pct=Math.round(ratio(done,db.habits.length));
 $('dashCal').textContent=energyValue(sum('meals','cal')).toLocaleString('en-AU');$('dashWater').textContent=ml+' ml';$('dashSteps').textContent=steps.toLocaleString('en-AU');$('dashHabits').textContent=done+'/'+db.habits.length;$('habitPct').textContent=pct+'%';$('habitBar').style.width=pct+'%';$('dashHabitList').innerHTML=checkedList('habit',true);
 $('totalCal').textContent=energyValue(sum('meals','cal')).toLocaleString('en-AU');$('calGoal').value=db.calorieGoal?energyValue(db.calorieGoal):'';$('calGoalLabel').textContent=db.calorieGoal?energy(db.calorieGoal):'No goal set';$('calGoalBar').style.width=ratio(sum('meals','cal'),db.calorieGoal)+'%';
 ['Protein','Carbs','Fat'].forEach(f=>$('total'+f).textContent=rounded(sum('meals',f.toLowerCase()))+'g');
 $('mealList').innerHTML=entries('meals');$('habitList').innerHTML=checkedList('habit');$('stepValue').textContent=steps.toLocaleString('en-AU');$('stepsInput').value=Object.hasOwn(db.steps,date)?steps:'';$('workMinutes').textContent=count(work,'duration');$('workList').innerHTML=entries('workouts');$('workoutSummary').innerHTML='<div class="grid">'+labelValue('Workouts logged',db.workouts.length)+labelValue('Total minutes',count(db.workouts,'duration'))+labelValue('Longest workout',Math.max(0,...db.workouts.map(x=>num(x.duration)))+' min')+'</div>';
 $('waterValue').textContent=ml+' ml';$('waterGoal').value=db.waterGoal??'';$('waterBar').style.width=ratio(ml,db.waterGoal)+'%';$('waterList').innerHTML=entries('water');$('careList').innerHTML=checkedList('care');$('sleepList').innerHTML=entries('sleep');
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
let renderedPhotoRecords=null;function renderPhotos(){if(renderedPhotoRecords&&renderedPhotoRecords.length===db.photos.length&&db.photos.every((x,i)=>x===renderedPhotoRecords[i]))return;renderedPhotoRecords=db.photos.slice();const photoHtml=db.photos.length?db.photos.map((p,i)=>({p,i})).reverse().map(({p,i})=>'<div class="photo-tile"><img src="'+esc(/^data:image\/(?:jpeg|png|webp);base64,/i.test(p.data||'')?p.data:'')+'" alt="Progress photo from '+esc(p.date)+'" loading="lazy"><small>'+esc(shortDate(p.date))+' · '+esc(p.caption||'')+'</small><button class="tiny soft" data-photo-delete="'+i+'">Delete</button></div>').join(''):empty('Your private photo gallery will appear here.');$('photoGallery').innerHTML=photoHtml}
function renderMilestones(){
 let ds=recordedDates(),habit=Object.values(db.habitDone).reduce((a,v)=>a+(v?.length||0),0),care=Object.values(db.careDone).reduce((a,v)=>a+(v?.length||0),0),sleepDays=new Set(db.sleep.map(x=>x.date)).size,waterDays=new Set(db.water.map(x=>x.date)).size;
 let achieved=[['First day logged',ds.length>=1,'A lovely beginning'],['3 days logged',ds.length>=3,'Showing up for yourself'],['7 days logged',ds.length>=7,'A week of recorded days'],['14 days logged',ds.length>=14,'Two weeks of recorded days'],['30 days logged',ds.length>=30,'A month of recorded days'],['60 days logged',ds.length>=60,'Keep making space for you'],['First habit checked',habit>=1,'One small win'],['25 habits completed',habit>=25,'Little things add up'],['50 habits completed',habit>=50,'Building your routines'],['100 habits completed',habit>=100,'Celebrating your consistency'],['10 self-care activities',care>=10,'Making space for yourself'],['First meal logged',db.meals.length>=1,'Noticing your nourishment'],['50 meals logged',db.meals.length>=50,'Keeping a record'],['First workout logged',db.workouts.length>=1,'Your movement journey'],['10 workouts logged',db.workouts.length>=10,'Movement at your pace'],['25 workouts logged',db.workouts.length>=25,'Celebrating your efforts'],['7 days of water logs',waterDays>=7,'Awareness of hydration'],['7 days of sleep logs',sleepDays>=7,'Noticing your rest'],['First journal reflection',db.reflections.length+db.journals.length>=1,'A moment for yourself'],['10 journal reflections',db.reflections.length+db.journals.length>=10,'Making time to reflect'],['First glucose reading',db.glucose.length>=1,'Keeping your own record'],['First cycle log',Object.keys(db.cycleDays).length>=1,'Learning your patterns'],['First progress photo',db.photos.length>=1,'A memory of your journey'],['First recovery check-in',Object.keys(db.bariDays).length>=1,'Making space for recovery'],['7 recovery check-ins',Object.keys(db.bariDays).length>=7,'Recording your recovery journey'],['First non-scale victory',extra().nsv.length>=1,'Celebrate how you feel'],['10 non-scale victories',extra().nsv.length>=10,'Noticing the little wins'],['First gratitude entry',extra().gratitude.length>=1,'Finding something good'],['7 gratitude entries',extra().gratitude.length>=7,'Moments worth remembering'],['First monthly reflection',extra().monthlyReflections.length>=1,'Taking time to reflect'],['First food tolerance entry',extra().foodTolerance.length>=1,'Noticing how foods feel']];
 let vape=vapeStats();achieved.push(['First vape-free day logged',vape.days>=1,'Celebrate a step toward your goal'],['7 vape-free days logged',vape.days>=7,'Your recorded progress'],['30 vape-free days logged',vape.days>=30,'Every step counts']);checkMilestones(achieved);
 const reached=achieved.filter(x=>x[1]),upcoming=achieved.filter(x=>!x[1]),markup=a=>a.map(([n,ok,detail])=>'<div class="milestone '+(ok?'reached':'')+'"><span class="milestone-heart" aria-hidden="true">'+(ok?'♥':'♡')+'</span><div><strong>'+esc(n)+'</strong><small>'+esc(detail)+'</small></div></div>').join('');
 $('milestoneList').innerHTML='<div class="milestone-overview"><strong>'+reached.length+' / '+achieved.length+'</strong><p>Milestones reached</p><div class="bar"><span style="width:'+ratio(reached.length,achieved.length)+'%"></span></div></div><details class="milestone-group" open><summary>Reached · '+reached.length+'</summary>'+(markup(reached)||empty('Your first achievement is waiting.'))+'</details><details class="milestone-group"><summary>Still to come · '+upcoming.length+'</summary>'+markup(upcoming)+'</details>';

}
const accentFill={pink:'#e8b5c8',green:'#b9d7b7',blue:'#b4cfe8',purple:'#d7bfe9',orange:'#f0c3a5',yellow:'#ebd488'};
const palette={
 pink:['#fff8fa','#f8e2e9','#eec4d2','#97516b','#49343d','#75636d','#efdce4'],
 green:['#f7faf6','#e4efe0','#c5dec0','#497a50','#344b39','#607466','#dce9d8'],
 blue:['#f5f9fd','#e2edf8','#c4daef','#416f99','#31475d','#607486','#d8e6f1'],
 purple:['#faf7fe','#eee4f8','#dfc9f0','#785198','#493754','#756583','#e8ddf1'],
 orange:['#fff9f4','#fbe8d9','#f6caa9','#995026','#503a2d','#796457','#efdccf'],
 yellow:['#fffdf4','#fcf0c9','#f1d988','#826317','#4e4128','#746744','#efe3bd']
};
function applyTheme(){let p=palette[db.theme]||palette.pink;document.documentElement.style.setProperty('--accent',accentFill[db.theme]||accentFill.pink);['--bg','--pink','--pink2','--rose','--ink','--muted','--line'].forEach((k,i)=>document.documentElement.style.setProperty(k,p[i]));document.querySelector('meta[name="theme-color"]').setAttribute('content',p[1]);$('themeChoices').innerHTML=Object.entries(palette).map(([v,c])=>'<button class="theme-option '+(db.theme===v?'active':'')+'" data-theme="'+v+'" aria-pressed="'+(db.theme===v)+'"><span class="theme-swatch" style="background:'+c[2]+';border:1px solid '+c[3]+'"></span>'+v[0].toUpperCase()+v.slice(1)+'</button>').join('');$$('[data-energy]').forEach(b=>{b.classList.toggle('active',b.dataset.energy===db.energy);b.setAttribute('aria-pressed',b.dataset.energy===db.energy)});$$('[data-layout]').forEach(b=>{b.classList.toggle('active',b.dataset.layout===db.layout);b.setAttribute('aria-pressed',b.dataset.layout===db.layout)})}
function renderEnergyLabels(){let kj=db.energy==='kj',name=kj?'Energy':'Calories',u=energyLabel();$('dashEnergyLabel').textContent=name+' logged';$('dashEnergyUnit').textContent=u+' logged';$('totalEnergyLabel').textContent=name;$('totalEnergyUnit').textContent=u+' logged';$('calGoalHeading').textContent='Daily '+(kj?'energy':'calorie')+' goal';$('calGoalInputLabel').textContent='Set optional daily goal ('+u+')';$('mealEnergyLabel').textContent=name+' ('+u+')';$('productEnergyLabel').textContent=name;$('productEnergyUnit').textContent=u;updateScannedNutrition()}
const pageNames={home:'Today',nutrition:'Nutrition',habits:'Goals & Habits',fitness:'Workouts',wellness:'Wellness',progress:'Progress',glucose:'Glucose',journal:'Journal',cycle:'Cycle',photos:'Photos',milestones:'Milestones',bariatric:'Bariatric',vaping:'Quit Vaping',reports:'Reports',options:'Options',hub:'Home'};
const pageGroups={home:['home'],track:['nutrition','fitness','wellness','glucose','cycle','journal'],journey:['progress','habits','bariatric','vaping','milestones'],reports:['reports'],options:['options']};
const rememberedGroup={track:'nutrition',journey:'progress'};
const defaultViews={nutrition:'log',habits:'checklist',fitness:'log',wellness:'daily',progress:'overview',glucose:'log',journal:'daily',bariatric:'daily',vaping:'log',reports:'summary',options:'profile'};
const viewSelection={...defaultViews};
let pinVisit=null;
function viewAvailable(page,key){return visibleView(page,key)||(pinVisit?.page===page&&pinVisit?.view===key)}
const optionalViews={nutrition:[['recipes','Favourites & recipes'],['plan','Meal planner']],habits:[['goals','Personal goals'],['streaks','Streak calendar']],fitness:[['programs','Workout programs'],['routines','Exercise library & routines'],['progress','Workout calendar & trends']],wellness:[['care','Self-care ideas'],['reminders','Hydration reminders']],progress:[['measurements','Weight & measurements']],glucose:[['trends','Trends & HbA1c'],['care','Devices & care notes']],journal:[['monthly','Monthly reflections'],['vision','Vision board']],bariatric:[['plan','Surgery & care plan'],['tests','Blood tests']],vaping:[['plan','Quit plan & support'],['progress','Calendar & milestones']]};
function groupFor(page){return Object.keys(pageGroups).find(k=>pageGroups[k].includes(page))||'home'}
function visiblePage(page){return !extra().hiddenSections.includes(page)}
function visibleView(page,key){return !(page==='progress'&&key==='photos'&&extra().hiddenSections.includes('photos'))&&!extra().hiddenViews.includes(page+'/'+key)}
function setView(page,key){if(viewAvailable(page,key)){viewSelection[page]=key;renderViews(page)}}
function renderViews(page){let selected=viewSelection[page];if(!selected)return;if(!viewAvailable(page,selected)){selected=defaultViews[page];viewSelection[page]=selected}for(const panel of $$('[data-view-owner="'+page+'"]')){let active=panel.dataset.viewPanel===selected;panel.classList.toggle('active',active);panel.setAttribute('aria-hidden',String(!active))}for(const b of $$('[data-view-page="'+page+'"]')){let visible=viewAvailable(page,b.dataset.viewKey),active=b.dataset.viewKey===selected;b.classList.toggle('hidden',!visible);b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active))}}
function revealView(id){let node=$(id);if(!node)return;let panel=node.closest('[data-view-owner]');if(panel?.dataset?.viewOwner)setView(panel.dataset.viewOwner,panel.dataset.viewPanel);const detail=node.closest('details');if(detail&&detail!==node)detail.open=true}
function renderGroupedNavigation(){let group=groupFor(currentPage),useGrouped=db.layout==='grouped';$('primaryNav').classList.toggle('hidden',!useGrouped);let sub=$('groupSubnav'),pages=pageGroups[group]||[],visible=pages.filter(visiblePage);sub.classList.toggle('hidden',!useGrouped||pages.length<2);let previousScroll=sub.scrollLeft||0;sub.innerHTML=visible.map(p=>'<button data-page="'+p+'" class="'+(p===currentPage?'active':'')+'" '+(p===currentPage?'aria-current="page"':'')+'>'+esc(pageNames[p])+'</button>').join('');sub.scrollLeft=previousScroll;const activeSub=sub.querySelector('.active');if(activeSub&&sub.clientWidth){let l=activeSub.offsetLeft,r=l+activeSub.offsetWidth;if(l<sub.scrollLeft)sub.scrollLeft=l;else if(r>sub.scrollLeft+sub.clientWidth)sub.scrollLeft=Math.max(0,r-sub.clientWidth)}for(const b of $$('#primaryNav [data-group]')){let active=b.dataset.group===group;b.classList.toggle('active',active);b.setAttribute('aria-current',active?'page':'false');b.disabled=!pageGroups[b.dataset.group]?.some(visiblePage)}}
function showPage(){
 $$('.page').forEach(p=>p.classList.toggle('active',p.id===currentPage));$$('#nav [data-page]').forEach(b=>{let active=b.dataset.page===currentPage;b.classList.toggle('active',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
 $('nav').classList.toggle('hidden',db.layout!=='tabs');$('homeNav').classList.toggle('hidden',db.layout!=='hub'||currentPage==='hub');$('currentPageLabel').textContent=pageNames[currentPage]||'';renderGroupedNavigation();renderViews(currentPage)
}
function go(page,focus,fromPin=false){if(!pageNames[page])return;if(!fromPin)pinVisit=null;if(page==='photos'){page='progress';viewSelection.progress='photos';focus=focus||'photoFile'}if(currentPage==='nutrition'&&page!=='nutrition')stopBarcodeScanner();currentPage=page;const group=groupFor(page);if(group==='track'||group==='journey')rememberedGroup[group]=page;if(focus)revealView(focus);showPage();if(focus){requestAnimationFrame(()=>{$(focus)?.closest('.card')?.scrollIntoView({behavior:'smooth',block:'start'})})}else window.scrollTo({top:0,behavior:'instant'});let tab=$('nav')?.querySelector('[data-page="'+page+'"]');if(tab&&db.layout==='tabs')tab.scrollIntoView({block:'nearest',inline:'nearest'})}
function goPinned(page,focus){let panel=$(focus)?.closest('[data-view-owner]');pinVisit={page,view:panel?.dataset?.viewPanel||null};go(page,focus,true)}
function goGroup(group){let pages=pageGroups[group]||[],remembered=rememberedGroup[group],target=remembered&&visiblePage(remembered)?remembered:pages.find(visiblePage);if(target)go(target)}
function renderHeader(){let name=String(db.name||'').trim();$('personalGreeting').textContent=name?'Welcome, '+name:'Your personal wellness space';$('home').querySelector('h2').textContent=date===today()?(name?'Today, '+name+' ♡':'Today, for you ♡'):(name?'Your day, '+name:'Your day');$('hubHeading').textContent=name?name+'’s wellness space':'My wellness space';$('today').textContent=dateText(date);$('activeDate').value=date;$('activeDate').max=today();$('nextDay').disabled=date>=today();$('returnToday').disabled=date===today();$('backdateNotice').classList.toggle('hidden',date===today());$('historyDate').value=date;$('historyDate').max=today();$('photoDate').max=today()}
function clearDrafts(){editing=null;resetEditButtons();['mealName','mealCal','mealProtein','mealCarbs','mealFat','mealFibre','mealSugar','workName','workDuration','workNotes','workSets','workReps','workWeight','sleepHours','weightInput','waist','hips','chest','arms','thighs','neck','glucoseValue','glucoseNotes','diabetesNotes','journalWin','journalGrateful','journalTomorrow','journalText','photoCaption','photoFile','barcodeInput'].forEach(i=>{if($(i))$(i).value=''});$('photoDate').value=date;$('photoStatus').textContent='';$('cycleStatus').textContent='';$('bariStatus').textContent='';$('barcodeResult').classList.add('hidden');scannedProduct=null;}
function loadDailyForms(){
 const s=items('sleep').at(-1);if(s){$('sleepHours').value=s.hours;$('sleepQuality').value=s.quality||'Good'}
 const weight=items('weights').at(-1);if(weight)$('weightInput').value=weight.value;
 const m=items('measurements').at(-1);if(m)['waist','hips','chest','arms','thighs','neck'].forEach(k=>$(k).value=m.values?.[k]??'');
 const r=items('reflections').at(-1);if(r){$('journalWin').value=r.win||'';$('journalGrateful').value=r.grateful||'';$('journalTomorrow').value=r.tomorrow||''}
 loadCycleForm();loadBariForm();loadNewForms();loadVapeForm();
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
 $('supplementList').innerHTML=supplementChecklist();
 $('appointmentList').innerHTML=db.appointments.length?db.appointments.map((a,i)=>({a,i})).sort((x,y)=>x.a.date.localeCompare(y.a.date)).map(({a,i})=>'<div class="entry"><div class="row"><div><strong>'+esc(a.type)+' · '+esc(shortDate(a.date))+'</strong><small>'+esc(a.note||'')+'</small></div><div class="actions"><button class="tiny soft" data-appointment-edit="'+i+'">Edit</button><button class="tiny soft" data-appointment-delete="'+i+'">Delete</button></div></div></div>').join(''):empty('No appointments saved.');
}
function updateBariProtein(){let meal=sum('meals','protein'),extra=num($('extraProtein').value),total=rounded(meal+extra),goal=num(db.bariPlan.proteinGoal);$('bariProteinTotal').textContent=total+' g logged';$('bariProteinTarget').textContent=goal>0?'Personal target: '+goal+' g':'No target set';$('bariProteinBar').style.width=ratio(total,goal)+'%'}
function loadBariForm(){let b=db.bariDays[date]||{};$('bariStage').value=b.stage||'';$('extraProtein').value=b.extraProtein??'';$('bariTolerance').value=b.tolerance||'';$('bariNote').value=b.note||'';chips('bariSymptoms',bariSymptoms,b.symptoms||[]);$('bariStatus').textContent=''}
function loadBariPlan(){const p=db.bariPlan;['surgeryDate','fluidDays','pureeDays','softDays','proteinGoal'].forEach(k=>$(k).value=p[k]??'');$('appointmentDate').value=date}
const exerciseLibrary=[
 ['Walking','Cardio','Outdoor or treadmill walking.'],['Stationary bike','Cardio','Seated cardio machine.'],['Elliptical','Cardio','Low-impact cross trainer.'],['Swimming','Cardio','Pool-based movement, when cleared.'],['Rowing machine','Cardio','Seated whole-body cardio machine.'],['Chair squat','Strength','Lower-body exercise using a chair.'],['Leg press','Strength','Machine-based lower-body exercise.'],['Glute bridge','Strength','Bodyweight hip movement.'],['Step-up','Strength','Lower-body exercise using a stable step.'],['Lat pulldown','Strength','Machine-based upper-back exercise.'],['Seated row','Strength','Machine-based pulling exercise.'],['Dumbbell chest press','Strength','Upper-body pushing exercise.'],['Wall push-up','Strength','Standing upper-body pushing exercise.'],['Dumbbell shoulder press','Strength','Shoulder pushing exercise.'],['Biceps curl','Strength','Arm exercise with optional resistance.'],['Triceps extension','Strength','Arm exercise with optional resistance.'],['Calf raise','Strength','Lower-leg exercise.'],['Gentle shoulder rolls','Mobility','Shoulder mobility.'],['Ankle circles','Mobility','Ankle mobility.'],['Gentle seated stretch','Mobility','Light mobility work.'],['Hip mobility','Mobility','Gentle hip movement.'],['Pilates','Mobility','Mindful movement practice, when cleared.'],
 ["Goblet squat", "Strength", "Squat variation holding a dumbbell or other suitable resistance."], ["Resistance-band row", "Strength", "Pulling movement with a resistance band."], ["One-arm dumbbell row", "Strength", "Supported single-arm pulling movement."], ["Machine chest press", "Strength", "Seated machine-based pushing movement."], ["Standing hip extension", "Strength", "Supported standing hip movement."], ["Seated hamstring curl", "Strength", "Machine-based leg curl."], ["Seated calf raise", "Strength", "Seated heel raise."], ["Resistance-band pulldown", "Strength", "Band-based pulling movement."], ["Machine shoulder press", "Strength", "Seated machine-based shoulder press."], ["Resistance-band curl", "Strength", "Arm curl using a resistance band."], ["Hammer curl", "Strength", "Arm curl using a neutral grip."], ["Cable triceps pushdown", "Strength", "Cable-based elbow extension."], ["Resistance-band triceps press", "Strength", "Band-based elbow extension."], ["Dumbbell Romanian deadlift", "Strength", "Hip-hinge exercise with suitable resistance."], ["Seated leg extension", "Strength", "Machine-based knee extension."], ["Dumbbell lateral raise", "Strength", "Shoulder raise with suitable resistance."], ["Resistance-band lateral raise", "Strength", "Band-based shoulder raise."], ["Cable face pull", "Strength", "Upper-back and shoulder cable exercise."], ["Supported sit-to-stand", "Strength", "Standing from a stable chair with support if needed."], ["Incline push-up", "Strength", "Push-up against a stable elevated surface."], ["Treadmill walking", "Cardio", "Walking on a treadmill."]
];

// General, editable workout examples. They do not replace an individual post-operative plan.
const strength=(name,sets,reps,rest,alts=[])=>({name,sets,reps,rest,alts,duration:null});
const timed=(name,duration,alts=[],rest=null)=>({name,sets:null,reps:null,rest,alts,duration});
const sq=(s=2,r=10)=>strength('Chair squat',s,r,75,['Leg press','Goblet squat']);
const row=(s=2,r=10)=>strength('Seated row',s,r,75,['Resistance-band row','One-arm dumbbell row']);
const push=(s=2,r=10)=>strength('Wall push-up',s,r,60,['Dumbbell chest press','Machine chest press']);
const bridge=(s=2,r=10)=>strength('Glute bridge',s,r,60,['Standing hip extension','Seated hamstring curl']);
const calf=(s=2,r=12)=>strength('Calf raise',s,r,45,['Seated calf raise']);
const lat=(s=3,r=10)=>strength('Lat pulldown',s,r,75,['Resistance-band pulldown','Seated row']);
const press=(s=2,r=10)=>strength('Dumbbell shoulder press',s,r,60,['Machine shoulder press','Wall push-up']);
const curl=(s=2,r=10)=>strength('Biceps curl',s,r,45,['Resistance-band curl','Hammer curl']);
const triceps=(s=2,r=10)=>strength('Triceps extension',s,r,45,['Cable triceps pushdown','Resistance-band triceps press']);
const step=(s=2,r=8)=>strength('Step-up',s,r,60,['Chair squat','Leg press']);
const hinge=(s=2,r=10)=>strength('Dumbbell Romanian deadlift',s,r,75,['Glute bridge','Standing hip extension']);
const leg=(s=3,r=10)=>strength('Leg press',s,r,90,['Chair squat','Goblet squat']);
const chest=(s=3,r=10)=>strength('Machine chest press',s,r,75,['Dumbbell chest press','Wall push-up']);
const ext=(s=2,r=10)=>strength('Seated leg extension',s,r,60,['Chair squat','Step-up']);
const ham=(s=2,r=10)=>strength('Seated hamstring curl',s,r,60,['Glute bridge','Standing hip extension']);
const lateral=(s=2,r=10)=>strength('Dumbbell lateral raise',s,r,45,['Resistance-band lateral raise','Machine shoulder press']);
const program=(desc,sessions)=>({desc,sessions:sessions.map(([name,exercises])=>({name,exercises}))});
const programs={
 'Full body':program('Two balanced strength sessions with a mix of machines or home-friendly alternatives.',[
 ['Session A — whole body',[sq(),row(),push(),bridge(),calf()]],['Session B — whole body',[step(),lat(2),press(),ham(),curl()]]]),
 'Upper body':program('Push and pull movements for the upper body.',[
 ['Upper A — chest, back & arms',[chest(),row(3),lat(),press(),curl(),triceps()]],['Upper B — variety',[push(3),row(3,12),lateral(),lat(2,12),curl(2,12),triceps(2,12)]]]),
 'Lower body':program('Quads, glutes, hamstrings and calves.',[
 ['Lower A — legs & glutes',[leg(),bridge(3),ham(),step(),calf()]],['Lower B — lower-body variety',[sq(3),hinge(),ext(),ham(),calf(3)]]]),
 'Full body • 3-session rotation':program('Three separate sessions; schedule them at your own pace with recovery days as needed.',[
 ['A — balanced',[leg(),chest(),row(),bridge(),calf()]],['B — posterior chain',[hinge(),lat(),press(),ham(),curl()]],['C — mixed strength',[sq(3),row(3),push(3),step(),triceps()]]]),
 'Upper / lower • 4-session rotation':program('Four different templates covering upper and lower body. Choose the number of sessions that suits you.',[
 ['Upper A',[chest(),row(3),lat(),lateral(),curl(),triceps()]],['Lower A',[leg(),ham(),bridge(),calf()]],['Upper B',[press(3),push(3),row(3),lat(2),curl(2,12),triceps(2,12)]],['Lower B',[sq(3),hinge(),ext(),step(),calf()]]]),
 'Push / pull / legs':program('Three distinct gym templates organised by movement type.',[
 ['Push',[chest(),press(3),lateral(),triceps(3),push()]],['Pull',[lat(),row(3),strength('Cable face pull',2,12,60,['Resistance-band row']),curl(3),strength('Hammer curl',2,10,45,['Biceps curl'])]],['Legs',[leg(),hinge(),ham(),ext(),calf()]]]),
 'Home • minimal equipment':program('Chair-supported, bodyweight or resistance-band alternatives.',[
 ['Home A',[strength('Chair squat',2,8,60,['Supported sit-to-stand']),strength('Wall push-up',2,8,60,['Incline push-up']),strength('Resistance-band row',2,10,60,['One-arm dumbbell row']),bridge(),calf()]],['Home B',[strength('Supported sit-to-stand',2,10,60,['Chair squat']),strength('Standing hip extension',2,10,45,['Glute bridge']),strength('Resistance-band curl',2,10,45,['Biceps curl']),strength('Resistance-band triceps press',2,10,45,['Triceps extension']),timed('Walking',10,['Stationary bike'])]]]),
 'Gym • machines':program('A machine-based option with supported positions and alternatives.',[
 ['Machine circuit',[leg(2),chest(2),row(2),lat(2),ham(),ext(),calf()]]]),
 'Cardio':program('Choose one comfortable cardio option rather than completing every option as a circuit.',[
 ['Walking option',[timed('Walking',15,['Treadmill walking','Stationary bike'])]],['Bike option',[timed('Stationary bike',15,['Walking','Elliptical'])]],['Low-impact variety',[timed('Elliptical',10,['Walking','Stationary bike','Swimming'])]]]),
 'Gentle mobility':program('Editable gentle movement examples; use only activities appropriate for your current stage.',[
 ['Seated mobility',[strength('Gentle shoulder rolls',1,5,30,[]),strength('Ankle circles',1,5,30,[]),timed('Gentle seated stretch',2),timed('Hip mobility',2)]],['Gentle movement',[timed('Walking',5,['Stationary bike']),timed('Gentle seated stretch',3),strength('Ankle circles',1,5,30,[])]]])
};
function selectedProgram(){return Object.hasOwn(programs,db.program)?db.program:'Full body'}
function selectedSession(){let p=programs[selectedProgram()],i=Number(extra().programSessions[selectedProgram()]||0);return Number.isInteger(i)&&i>=0&&i<p.sessions.length?i:0}
function programOptionKey(i){return selectedProgram()+'|'+selectedSession()+'|'+i}
function selectedExercise(i){let base=programs[selectedProgram()].sessions[selectedSession()].exercises[i],n=extra().programOptions[programOptionKey(i)];if(!base)return null;return {...base,name:[base.name,...base.alts].includes(n)?n:base.name}}
function programLabel(){return selectedProgram()+' · '+programs[selectedProgram()].sessions[selectedSession()].name}
function renderExercises(){
 let q=$('exerciseSearch').value.trim().toLowerCase(),c=$('exerciseCategory').value,arr=exerciseLibrary.filter(x=>(!c||x[1]===c)&&x.join(' ').toLowerCase().includes(q));
 $('exerciseLibrary').innerHTML=arr.length?arr.map(x=>'<div class="entry row"><div><strong>'+esc(x[0])+'</strong><small>'+esc(x[1])+' · '+esc(x[2])+'</small></div><button class="tiny soft" data-exercise="'+esc(x[0])+'">Log</button></div>').join(''):empty('No matching exercises.');
 let p=programs[selectedProgram()],session=p.sessions[selectedSession()];$('programChoice').value=selectedProgram();$('programSessionChoice').innerHTML=p.sessions.map((s,i)=>'<option value="'+i+'">'+esc(s.name)+'</option>').join('');$('programSessionChoice').value=String(selectedSession());
 $('programDescription').textContent=p.desc;
 $('programDetails').innerHTML='<div class="program-meta"><span>'+session.exercises.length+' exercises</span><span>Editable example</span></div>'+session.exercises.map((base,i)=>{let x=selectedExercise(i),metrics=[x.sets?x.sets+' sets':null,x.reps?x.reps+' reps / set':null,x.duration?x.duration+' min':null,x.rest?x.rest+' sec rest':null].filter(Boolean);
 return '<div class="program-exercise"><div class="program-exercise-top"><span class="program-num">'+(i+1)+'</span><div><strong>'+esc(x.name)+'</strong><div class="program-metrics">'+metrics.map(t=>'<span>'+esc(t)+'</span>').join('')+'</div></div></div>'+(base.alts.length?'<div class="field"><label for="program-option-'+i+'">Exercise option</label><select id="program-option-'+i+'" data-program-option="'+i+'">'+[base.name,...base.alts].map(n=>'<option '+(x.name===n?'selected':'')+'>'+esc(n)+'</option>').join('')+'</select></div>':'')+'<button class="soft tiny" data-program-log="'+i+'">Log exercise</button></div>'}).join('');
}
function prefillProgramExercise(x){
 if(!x)return;editing=null;resetEditButtons();$('workName').value=x.name;$('workSets').value=x.sets??'';$('workReps').value=x.reps??'';$('workDuration').value=x.duration??'';$('workWeight').value='';$('workIntensity').value='Gentle';$('workNotes').value='';if(x.rest){$('restSeconds').value=x.rest;if(!timerEnd){timerLeft=x.rest;renderTimer()}}go('fitness','workName');
}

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
  for(const t of fields[k]||[])if(items(t).length)content+=entries(t);
  if(k==='fitness'&&Object.hasOwn(db.steps,date))content+='<div class="entry"><strong>'+num(db.steps[date]).toLocaleString('en-AU')+' steps</strong></div>';
  if(k==='wellness'&&(db.careDone[date]||[]).length)content+='<div class="entry"><strong>Self-care</strong><small>'+db.careDone[date].map(esc).join(' · ')+'</small></div>';
  if(k==='habits'&&(db.habitDone[date]||[]).length)content+='<div class="entry"><strong>Habit checklist</strong><small>'+db.habitDone[date].map(esc).join(' · ')+'</small></div>';
  if(k==='cycle'&&db.cycleDays[date])content+='<div class="entry"><strong>'+cycleText(db.cycleDays[date])+'</strong></div>';
  if(k==='photos')content+=db.photos.filter(x=>x.date===date).map(p=>'<div class="entry"><strong>Progress photo</strong><small>'+esc(p.caption||'No caption')+'</small></div>').join('');
  if(k==='bariatric'){if(db.bariDays[date])content+='<div class="entry"><strong>'+bariText(db.bariDays[date])+'</strong><small>'+rounded(sum('meals','protein')+num(db.bariDays[date].extraProtein))+' g protein logged · '+sum('water','ml')+' ml fluid logged</small></div>';let done=db.supplementDone[date]||[];if(done.length)content+='<div class="entry"><strong>Supplements checked</strong><small>'+[...db.supplements,...db.retiredSupplements].filter(s=>done.includes(s.id)).map(s=>esc(s.name)).join(' · ')+'</small></div>';content+=db.appointments.filter(a=>a.date===date).map(a=>'<div class="entry"><strong>'+esc(a.type)+'</strong><small>'+esc(a.note||'')+'</small></div>').join('')}
  content+=reportFeatures(k);if(content)out.push('<div class="history-title row"><h3 style="margin:0">'+esc(label)+'</h3><button class="tiny soft" data-jump="'+k+'">Open tracker</button></div>'+content);
 }
 $('dayEntries').innerHTML=filters.size?(out.join('')||empty('No matching entries for this date.')):empty('Choose a section to view its records.');
 $('historyDates').innerHTML='<h3 style="margin-top:22px">Recorded days</h3>'+(dates.filter(d=>d<=today()).length?'<div class="actions">'+dates.filter(d=>d<=today()).map(d=>'<button class="tiny '+(d===date?'primary':'soft')+'" data-history-date="'+d+'">'+esc(shortDate(d))+'</button>').join('')+'</div>':empty('Logged days will appear here.'));
}
function render(){renderHeader();applyTheme();renderEnergyLabels();renderMain();renderGoals();renderCycle();renderPhotos();renderMilestones();renderBari();renderExercises();renderReports();showPage();renderNewFeatures();renderVaping()}
const val=id=>$(id).value.trim(), nonnegative=(id,{optional=true,max=Infinity,integer=false}={})=>{let v=val(id);if(!v&&optional)return null;let n=Number(v);if(v===''||!Number.isFinite(n)||n<0||n>max||(integer&&!Number.isInteger(n)))throw new Error('Enter a valid '+($(id).labels?.[0]?.textContent||'number')+'.');return n;};
function on(id,fn){$(id).onclick=e=>{try{fn(e)}catch(err){alert(err.message||'Please check your entry.')}}}
function reset(ids){ids.forEach(id=>$(id).value='')}
function setStatus(id,str){$(id).textContent=str}
function setCheck(k,v,checked){let a=new Set(db[k][date]||[]);checked?a.add(v):a.delete(v);db[k][date]=[...a];save()}
let appointmentEdit=null,supplementEdit=null;
document.addEventListener('click',e=>{
 let b=e.target.closest('button');if(!b||b.disabled)return;let d=b.dataset;
 if(d.pinPage){goPinned(d.pinPage,d.pinFocus);return}if(d.group){goGroup(d.group);return}if(d.viewPage){if(pinVisit&&pinVisit.view!==d.viewKey)pinVisit=null;setView(d.viewPage,d.viewKey);window.scrollTo({top:0,behavior:'instant'});return}if(d.page){go(d.page);return}if(d.jump){go(d.jump,d.focus);return}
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
 if(d.energy){if(db.energy!==d.energy){let draft=val('mealCal')?fromEnergy(val('mealCal')):null;recipeDraft=extractIngredients();db.energy=d.energy;renderRecipeDraft();recipePreview();save();if(draft!==null)$('mealCal').value=energyValue(draft)}return}
 if(d.layout){db.layout=d.layout;persist();render();if(db.layout==='hub')go('hub');else go('options');return}
 if(d.exercise){editing=null;resetEditButtons();$('workName').value=d.exercise;reset(['workSets','workReps','workWeight','workDuration','workNotes']);go('fitness','workName');return}
 if(d.editSupplement!=null){let x=db.supplements[+d.editSupplement];if(x){supplementEdit=x.id;$('supplementName').value=x.name;$('supplementDetails').value=x.details||'';$('supplementTiming').value=x.timing||'';$('addSupplement').textContent='Update medication / supplement';$('supplementName').scrollIntoView({behavior:'smooth',block:'center'})}return}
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
on('addMeal',()=>{saveEditable('meals',manualMeal());reset(['mealName','mealCal','mealProtein','mealCarbs','mealFat','mealFibre','mealSugar'])});
$('calGoal').onchange=()=>{try{let n=nonnegative('calGoal');db.calorieGoal=n?fromEnergy(n):null;save()}catch(e){alert(e.message);renderMain()}};
on('addHabit',()=>{let v=val('newHabit');if(!v)return;if(db.habits.includes(v))throw Error('That habit already exists.');db.habits.push(v);extra().habitCategoryByName[v]=val('habitCategory');reset(['newHabit']);save()});
on('addCare',()=>{let v=val('newCare');if(!v)return;if(db.care.includes(v))throw Error('That activity already exists.');db.care.push(v);reset(['newCare']);save()});
on('saveGoal',()=>{if(!val('goalName'))throw Error('Enter a goal.');db.goals.push({name:val('goalName'),category:val('goalCategory'),target:val('goalTarget')});reset(['goalName','goalTarget']);save()});
on('saveSteps',()=>{let n=nonnegative('stepsInput',{optional:false,integer:true});db.steps[date]=n;save()});
on('addWorkout',()=>{if(!val('workName'))throw Error('Enter a workout.');let x={name:val('workName'),duration:nonnegative('workDuration')||0,intensity:val('workIntensity'),notes:val('workNotes'),sets:nonnegative('workSets',{integer:true}),reps:nonnegative('workReps',{integer:true}),weight:nonnegative('workWeight')};saveEditable('workouts',x);reset(['workName','workDuration','workNotes','workSets','workReps','workWeight'])});
$('waterGoal').onchange=()=>{try{db.waterGoal=nonnegative('waterGoal');save()}catch(e){alert(e.message);renderMain()}};
on('saveSleep',()=>{let h=nonnegative('sleepHours',{optional:false,max:24});saveEditable('sleep',{hours:h,quality:val('sleepQuality')},true)});
on('saveWeight',()=>{let v=nonnegative('weightInput',{optional:false});if(v===0)throw Error('Enter a weight greater than zero.');saveEditable('weights',{value:v},true)});
on('saveMeasurements',()=>{let values={};['waist','hips','chest','arms','thighs','neck'].forEach(k=>{let n=nonnegative(k);if(n!==null)values[k]=n});if(!Object.keys(values).length)throw Error('Enter a measurement.');saveEditable('measurements',{values},true)});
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
on('addSupplement',()=>{let v=val('supplementName');if(!v)throw Error('Enter the name of your supplement or medication.');let x={name:v,details:val('supplementDetails'),timing:val('supplementTiming')},old=db.supplements.find(s=>s.id===supplementEdit);if(old)Object.assign(old,x);else db.supplements.push({id:uid(),...x});supplementEdit=null;$('addSupplement').textContent='Add to checklist';reset(['supplementName','supplementDetails','supplementTiming']);save()});
on('saveAppointment',()=>{let d=val('appointmentDate');if(!validDate(d)||!val('appointmentType'))throw Error('Enter a date and appointment type.');let x={date:d,type:val('appointmentType'),note:val('appointmentNote')};if(appointmentEdit!==null)db.appointments[appointmentEdit]=x;else db.appointments.push(x);appointmentEdit=null;$('saveAppointment').textContent='Save appointment';reset(['appointmentType','appointmentNote']);save()});
$('exerciseSearch').oninput=()=>{renderExercises();renderExerciseDemos()};$('exerciseCategory').onchange=()=>{renderExercises();renderExerciseDemos()};$('programChoice').onchange=()=>{if(Object.hasOwn(programs,val('programChoice'))){db.program=val('programChoice');save()}};
$('programSessionChoice').onchange=()=>{extra().programSessions[selectedProgram()]=Number(val('programSessionChoice'));save()};
$('reportPeriod').onchange=renderReports;
on('saveProfile',()=>{let b=val('profileBirthday');if(b&&(!validDate(b)||b>today()))throw Error('Choose a valid birthday.');db.name=val('profileName');db.birthday=b;save();setStatus('profileStatus','Your profile has been saved.')});
function setProfileFields(){$('profileName').value=db.name||'';$('profileBirthday').value=db.birthday||'';$('profileBirthday').max=today()}
function download(name,content,type){let a=document.createElement('a'),u=URL.createObjectURL(new Blob([content],{type}));a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000)}
on('exportJson',()=>download('for-me-backup-'+today()+'.json',JSON.stringify(db,null,2),'application/json'));
on('exportCsv',()=>{let rows=[['type','date','details']];for(const k of ['meals','workouts','water','sleep','moods','journals','reflections','weights','measurements','glucose','diabetesNotes','appointments'])for(const x of db[k])rows.push([k,x.date,JSON.stringify(x)]);for(const k of maps)for(const [d,x] of Object.entries(db[k]))rows.push([k,d,JSON.stringify(x)]);for(const x of db.photos)rows.push(['photo',x.date,x.caption||'']);for(const k of [...dateKeys,'pathology','mealPlans','workPlans','monthlyReflections'])for(const x of extra()[k])rows.push([k,x.date||x.month,JSON.stringify(x)]);for(const [d,x] of Object.entries(extra().quitVaping.days))rows.push(['vapingDay',d,JSON.stringify(x)]);for(const x of extra().quitVaping.cravings)rows.push(['vapingCraving',x.date,JSON.stringify(x)]);download('for-me-records-'+today()+'.csv',rows.map(r=>r.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\n'),'text/csv')});
on('restoreBackup',async()=>{let file=$('restoreFile').files[0];if(!file){alert('Choose a For Me JSON backup first.');return}try{let raw=JSON.parse(await file.text());if(!raw||typeof raw!=='object'||!Array.isArray(raw.meals)||!Array.isArray(raw.habits)||!Array.isArray(raw.workouts))throw Error('This does not appear to be a For Me backup.');if(confirm('Replace the current browser records with this backup? Export your current records first if needed.')){let before=db;db=normalise(raw);if(persist()){location.reload()}else db=before}}catch(e){alert(e.message||'Could not restore this backup.')}});
on('clearData',()=>{if(confirm('Permanently clear all For Me data on this browser? Export a backup first if needed.')){localStorage.removeItem(key);location.reload()}});

// Preserve the original barcode lookup and scanner; convert display energy only.
let scannerControls=null,scannerReader=null,scannedProduct=null,scannerLibPromise=null;
function loadScannerLibrary(){if(window.ZXing)return Promise.resolve(window.ZXing);if(scannerLibPromise)return scannerLibPromise;scannerLibPromise=new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='https://unpkg.com/@zxing/library@0.21.3/umd/index.min.js';script.onload=()=>window.ZXing?resolve(window.ZXing):reject(new Error('Scanner library unavailable'));script.onerror=()=>reject(new Error('Could not load scanner library. Check your internet connection.'));document.head.appendChild(script)});return scannerLibPromise}
function stopBarcodeScanner(){try{if(scannerReader){scannerReader.reset();scannerReader=null}}catch(e){}try{if(scannerControls){scannerControls.stop();scannerControls=null}}catch(e){}const video=$('barcodeVideo');if(video&&video.srcObject){video.srcObject.getTracks().forEach(t=>t.stop());video.srcObject=null}if(video)video.classList.add('hidden');$('stopScanner').disabled=true}
async function lookupFoodBarcode(code){code=String(code||'').replace(/\D/g,'');if(!/^[0-9]{8,14}$/.test(code)){ $('scanStatus').textContent='Please enter a valid 8–14 digit barcode.';return} $('scanStatus').textContent='Looking up product…';$('barcodeResult').classList.add('hidden');try{const response=await fetch('https://world.openfoodfacts.org/api/v2/product/'+encodeURIComponent(code)+'.json?fields=code,product_name,product_name_en,brands,quantity,nutriments,serving_size');if(!response.ok)throw new Error('Product database unavailable');const data=await response.json();if(data.status!==1||!data.product)throw new Error('We could not find this product. Try entering its nutrition manually.');const p=data.product,n=p.nutriments||{};const kcal=Number(n['energy-kcal_100g']??(Number(n.energy_100g)/4.184));const protein=Number(n.proteins_100g),carbs=Number(n.carbohydrates_100g),fat=Number(n.fat_100g),fibre=n.fiber_100g==null?null:Number(n.fiber_100g),sugar=n.sugars_100g==null?null:Number(n.sugars_100g);if(!Number.isFinite(kcal)&&!Number.isFinite(protein)&&!Number.isFinite(carbs)&&!Number.isFinite(fat))throw new Error('This product has no usable nutrition information in the database.');scannedProduct={name:p.product_name||p.product_name_en||'Scanned food',brand:p.brands||'',barcode:code,per100:{cal:Number.isFinite(kcal)?kcal:0,protein:Number.isFinite(protein)?protein:0,carbs:Number.isFinite(carbs)?carbs:0,fat:Number.isFinite(fat)?fat:0,fibre:Number.isFinite(fibre)?fibre:null,sugar:Number.isFinite(sugar)?sugar:null},type:$('mealType').value};$('productTitle').textContent=scannedProduct.name;$('productBrand').textContent=[p.brands,p.quantity].filter(Boolean).join(' · ')||'Nutrition values per 100 g';$('productGrams').value=100;$('barcodeResult').classList.remove('hidden');$('scanStatus').textContent='Product found. Adjust the amount you ate below.';updateScannedNutrition()}catch(err){$('scanStatus').textContent=err.message||'Could not look up this barcode. Please try again.'}}
function updateScannedNutrition(){if(!scannedProduct)return;const factor=(Number($('productGrams').value)||0)/100;const v=scannedProduct.per100;$('productCal').textContent=energyValue(v.cal*factor);$('productProtein').textContent=(v.protein*factor).toFixed(1)+'g';$('productCarbs').textContent=(v.carbs*factor).toFixed(1)+'g';$('productFat').textContent=(v.fat*factor).toFixed(1)+'g';$('productFibre').textContent=v.fibre==null?'—':(v.fibre*factor).toFixed(1)+'g';$('productSugar').textContent=v.sugar==null?'—':(v.sugar*factor).toFixed(1)+'g'}
$('lookupBarcode').onclick=()=>lookupFoodBarcode($('barcodeInput').value);$('barcodeInput').addEventListener('keydown',e=>{if(e.key==='Enter')lookupFoodBarcode($('barcodeInput').value)});$('productGrams').oninput=updateScannedNutrition;
$('startScanner').onclick=async()=>{stopBarcodeScanner();$('scanStatus').textContent='Starting camera…';try{const ZX=await loadScannerLibrary();const video=$('barcodeVideo');video.classList.remove('hidden');const reader=new ZX.BrowserMultiFormatReader();scannerReader=reader;$('stopScanner').disabled=false;scannerControls=await reader.decodeFromVideoDevice(undefined,video,(result,error,controls)=>{if(result){const code=result.getText();$('barcodeInput').value=code;stopBarcodeScanner();lookupFoodBarcode(code)} });}catch(err){stopBarcodeScanner();$('scanStatus').textContent=err.name==='NotAllowedError'?'Camera permission was denied. Allow camera access in iPhone Settings, or enter the barcode manually.':(err.message||'Could not start camera. Use manual barcode entry instead.')}};
$('stopScanner').onclick=()=>{stopBarcodeScanner();$('scanStatus').textContent='Camera stopped.'};$('addScannedFood').onclick=()=>{if(!scannedProduct)return;const factor=(Number($('productGrams').value)||0)/100;if(factor<=0)return alert('Enter an amount greater than zero.');const v=scannedProduct.per100;add('meals',{type:$('mealType').value,name:scannedProduct.name+' ('+$('productGrams').value+' g)',cal:Math.round(v.cal*factor),protein:+(v.protein*factor).toFixed(1),carbs:+(v.carbs*factor).toFixed(1),fat:+(v.fat*factor).toFixed(1),fibre:v.fibre==null?null:+(v.fibre*factor).toFixed(1),sugar:v.sugar==null?null:+(v.sugar*factor).toFixed(1),barcode:scannedProduct.barcode,source:'Open Food Facts'});$('barcodeResult').classList.add('hidden');$('scanStatus').textContent='Added to your food diary.';scannedProduct=null};
// Extended tools, all stored alongside the original For Me records.
const extra=()=>db.extraV2;
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const alwaysVisible=['home','reports','options'];
const dateKeys=['nsv','bloodTests','foodTolerance','a1c','insulin','episodes','recoveries','energyStress','gratitude'];
const exRows=(keyName,day=date)=>extra()[keyName].filter(x=>x.date===day);
const exFormat={
 nsv:x=>esc(x.category)+' · '+esc(x.note),bloodTests:x=>esc(x.test)+' · '+esc(x.result)+' '+esc(x.unit||'')+(x.note?' · '+esc(x.note):''),
 foodTolerance:x=>esc(x.food)+' · '+esc(x.level)+(x.note?' · '+esc(x.note):''),a1c:x=>esc(x.result)+' '+esc(x.unit),
 insulin:x=>[['Basal',x.basal],['Bolus',x.bolus],['Auto-correction',x.auto],['Total delivered',x.total]].filter(([,v])=>v!==null&&v!==undefined&&v!=='').map(([k,v])=>k+' '+esc(v)+' U').concat(x.note?esc(x.note):[]).join(' · '),
 episodes:x=>esc(x.type)+(x.time?' · '+esc(x.time):'')+(x.reading!=null?' · '+esc(x.reading)+' mmol/L':'')+(x.note?' · '+esc(x.note):''),
 recoveries:x=>esc(x.type)+(x.note?' · '+esc(x.note):''),energyStress:x=>['Energy: '+esc(x.energy),'Stress: '+esc(x.stress),esc(x.note)].filter(Boolean).join(' · '),
 gratitude:x=>esc(x.text),pathology:x=>esc(x.name)+' · '+esc(shortDate(x.date)),monthlyReflections:x=>esc(x.month)+' · '+[x.proud,x.learned,x.intent].map(esc).filter(Boolean).join(' · ')
};
function exEntry(k,records=exRows(k),includeDate=false){
 return records.length?records.slice().reverse().map(x=>'<div class="entry row"><div><strong>'+exFormat[k](x)+'</strong>'+(includeDate&&validDate(x.date)?'<small>'+esc(shortDate(x.date))+'</small>':'')+'</div><div class="actions"><button class="tiny soft" data-exedit="'+k+'" data-exid="'+esc(x.id)+'">Edit</button><button class="tiny soft" data-exdelete="'+k+'" data-exid="'+esc(x.id)+'">Delete</button></div></div>').join(''):empty('Nothing recorded yet.');
}
let exEditing=null;
function exSave(k,x,unique=false,day=date){
 let arr=extra()[k],a=exEditing?.k===k?arr.findIndex(y=>y.id===exEditing.id):-1;
 let existing=a>=0?a:unique?arr.findIndex(y=>y.date===day):-1;
 const record={...x,date:day,id:existing>=0?arr[existing].id:uid()};
 if(existing>=0)arr[existing]=record;else arr.push(record);exEditing=null;resetExButtons();save();
}
const exButtonIds={nsv:'saveNsv',bloodTests:'saveBlood',foodTolerance:'saveTolerance',a1c:'saveA1c',insulin:'saveInsulin',episodes:'saveEpisode',recoveries:'saveRecovery',energyStress:'saveEnergyStress',gratitude:'saveGratitude',pathology:'savePath'};
const exButtonLabels={saveNsv:'Save victory',saveBlood:'Save result',saveTolerance:'Save food observation',saveA1c:'Save HbA1c',saveInsulin:'Save delivered amounts',saveEpisode:'Save episode',saveRecovery:'Save recovery',saveEnergyStress:'Save check-in',saveGratitude:'Save gratitude',savePath:'Add pathology appointment'};
function resetExButtons(){for(const [id,label] of Object.entries(exButtonLabels))$(id).textContent=label;$$('[data-excancel]').forEach(x=>x.remove())}
function openFeature(id){revealView(id);let node=$(id);let detail=node?.closest('details');if(detail)detail.open=true;node?.scrollIntoView({behavior:'smooth',block:'center'})}
function exEdit(k,id){
 let x=extra()[k].find(y=>y.id===id);if(!x)return;
 if(dateKeys.includes(k))setDate(x.date);
 let groups={nsv:['progress','nsvCategory',{nsvCategory:x.category,nsvNote:x.note}],bloodTests:['bariatric','bloodDate',{bloodDate:x.date,bloodTest:x.test,bloodResult:x.result,bloodUnit:x.unit,bloodNote:x.note}],foodTolerance:['bariatric','toleranceFood',{toleranceFood:x.food,toleranceLevel:x.level,toleranceNote:x.note}],a1c:['glucose','a1cDate',{a1cDate:x.date,a1cResult:x.result,a1cUnit:x.unit}],insulin:['glucose','insulinBasal',{insulinBasal:x.basal,insulinBolus:x.bolus,insulinAuto:x.auto,insulinTotal:x.total,insulinNotes:x.note}],episodes:['glucose','episodeType',{episodeType:x.type,episodeTime:x.time,episodeReading:x.reading,episodeNotes:x.note}],recoveries:['fitness','restDayType',{restDayType:x.type,recoveryNote:x.note}],energyStress:['wellness','energyLevel',{energyLevel:x.energy,stressLevel:x.stress,energyStressNote:x.note}],gratitude:['journal','gratitudeText',{gratitudeText:x.text}],pathology:['bariatric','pathDate',{pathDate:x.date,pathName:x.name}]};
 let g=groups[k];if(!g)return;exEditing={k,id};Object.entries(g[2]).forEach(([v,value])=>$(v).value=value??'');resetExButtons();$(exButtonIds[k]).textContent='Update entry';$(exButtonIds[k]).insertAdjacentHTML('afterend',' <button class="soft" data-excancel="1">Cancel edit</button>');go(g[0]);openFeature(g[1]);
}
function extraDates(){return [...dateKeys.flatMap(k=>extra()[k].map(x=>x.date)),...Object.keys(extra().quitVaping.days),...extra().quitVaping.cravings.map(x=>x.date)].filter(d=>validDate(d)&&d<=today())}
function reportFeatures(section){if(section==='vaping')return vapeReport();
 const names={progress:[['nsv','Non-scale victories']],bariatric:[['foodTolerance','Food tolerance diary'],['bloodTests','Blood tests'],['pathology','Pathology appointment']],glucose:[['a1c','HbA1c'],['insulin','Insulin delivery'],['episodes','Glucose episodes']],fitness:[['recoveries','Recovery / rest day']],wellness:[['energyStress','Energy & stress']],journal:[['gratitude','Gratitude']]};
 let out='';for(const [k,n] of names[section]||[]){let rows=exRows(k);if(rows.length)out+='<h4 class="section-subtitle">'+esc(n)+'</h4>'+exEntry(k,rows)}
 if(section==='journal'){let m=extra().monthlyReflections.find(x=>x.month===date.slice(0,7));if(m)out+='<div class="entry"><strong>Monthly reflection · '+esc(m.month)+'</strong><small>'+exFormat.monthlyReflections(m)+'</small></div>'}
 if(section==='nutrition'){let plan=extra().mealPlans.filter(x=>x.date===date);if(plan.length)out+='<div class="entry"><strong>Planned meals</strong><small>'+plan.map(x=>esc(x.type)+' · '+esc(x.name)).join('<br>')+'</small></div>'}
 if(section==='fitness'){let plan=extra().workPlans.filter(x=>x.date===date);if(plan.length)out+='<div class="entry"><strong>Planned workouts</strong><small>'+plan.map(x=>esc(x.name)).join(' · ')+'</small></div>'}
 return out;
}
const macroKeys=['cal','protein','carbs','fat','fibre','sugar'];
const macroLabel=k=>({cal:energyLabel(),protein:'Protein',carbs:'Carbs',fat:'Fat',fibre:'Fibre',sugar:'Sugar'})[k];
function macroText(x){return macroKeys.map(k=>k==='cal'?energy(x.cal):x[k]!==null&&x[k]!==undefined?rounded(x[k])+'g '+macroLabel(k).toLowerCase():'').filter(Boolean).join(' · ')}
function manualMeal(){
 let n=val('mealName');if(!n)throw Error('Please enter a meal.');
 return {name:n,type:val('mealType'),cal:fromEnergy(nonnegative('mealCal')||0),protein:nonnegative('mealProtein')||0,carbs:nonnegative('mealCarbs')||0,fat:nonnegative('mealFat')||0,fibre:nonnegative('mealFibre'),sugar:nonnegative('mealSugar')};
}
function renderFavourites(){const q=val('favoriteSearch').toLowerCase();let a=extra().favorites.filter(x=>x.name.toLowerCase().includes(q));$('favoriteList').innerHTML=a.length?a.map(x=>'<div class="entry row"><div><strong>'+esc(x.name)+'</strong><small>'+macroText(x)+'</small></div><div class="actions"><button class="tiny primary" data-fav-log="'+esc(x.id)+'">Log</button><button class="tiny soft" data-fav-edit="'+esc(x.id)+'">Use</button><button class="tiny soft" data-fav-delete="'+esc(x.id)+'">Remove</button></div></div>').join(''):empty('Save a favourite from your meal form.')}
function renderCopyMeals(){let from=val('copyDate'),a=validDate(from)?db.meals.filter(x=>x.date===from):[];let checks=new Set($$('#copyMealList input:checked').map(x=>x.value));$('copyMealList').innerHTML=a.length?a.map(x=>'<label class="shop-check"><input type="checkbox" value="'+db.meals.indexOf(x)+'" '+(checks.size===0||checks.has(String(db.meals.indexOf(x)))?'checked':'')+'><span>'+esc(x.type)+' · '+esc(x.name)+' · '+energy(x.cal)+'</span></label>').join(''):empty('No meals were logged on that date.')}
let recipeDraft=[],editingRecipe=null;
function ingredientBlank(){return {name:'',qty:'',unit:'g',cal:'',protein:'',carbs:'',fat:'',fibre:'',sugar:''}}
function readRecipeDraft(){
 return $$('#recipeIngredients [data-ingredient]').map(row=>{let o={};row.querySelectorAll('[data-ing-field]').forEach(i=>o[i.dataset.ingField]=i.value);return o;});
}
function renderRecipeDraft(){
 $('recipeIngredients').innerHTML=recipeDraft.map((x,i)=>'<div class="recipe-ingredient" data-ingredient="'+i+'"><div class="row"><strong>Ingredient '+(i+1)+'</strong><button class="tiny soft" data-remove-ingredient="'+i+'">Remove</button></div><div class="field"><label>Ingredient name<input data-ing-field="name" value="'+esc(x.name)+'" placeholder="Ingredient"></label></div><div class="formgrid"><div class="field"><label>Quantity<input data-ing-field="qty" min="0" step="any" type="number" value="'+esc(x.qty)+'"></label></div><div class="field"><label>Unit<input data-ing-field="unit" value="'+esc(x.unit)+'" placeholder="g, ml, pieces"></label></div></div><div class="formgrid">'+macroKeys.map(k=>'<div class="field"><label>'+esc(k==='cal'?'Energy ('+energyLabel()+')':macroLabel(k)+' (g)')+'<input data-ing-field="'+k+'" min="0" step="any" type="number" value="'+esc(k==='cal'&&x.cal!==''?energyValue(x.cal):x[k])+'"></label></div>').join('')+'</div></div>').join('');
}
function extractIngredients(){return readRecipeDraft().map(x=>({...x,qty:x.qty===''?0:num(x.qty),...Object.fromEntries(macroKeys.map(k=>[k,k==='cal'?fromEnergy(num(x[k])):num(x[k])]))}))}
function recipeTotals(ingredients,servings){return Object.fromEntries(macroKeys.map(k=>[k,ingredients.reduce((n,x)=>n+num(x[k]),0)/Math.max(1,servings)]))}
function recipePreview(){let a=extractIngredients(),n=Math.max(1,num(val('recipeServings')));$('recipePreview').innerHTML=a.length?'<p class="muted">Estimated per serving: '+macroText(recipeTotals(a,n))+'</p>':''}
function recipeBy(id){return extra().recipes.find(r=>r.id===id)}
function renderRecipes(){
 $('recipeList').innerHTML=extra().recipes.length?extra().recipes.map(x=>'<div class="entry"><div class="row"><div><strong>'+esc(x.name)+'</strong><small>'+esc(x.servings)+' servings · per serving: '+macroText(recipeTotals(x.ingredients,x.servings))+'</small></div><div class="actions"><button class="tiny soft" data-recipe-edit="'+esc(x.id)+'">Edit</button><button class="tiny soft" data-recipe-delete="'+esc(x.id)+'">Remove</button></div></div><div class="actions"><input type="number" min=".1" step=".1" value="1" aria-label="Amount of servings" id="servings-'+esc(x.id)+'" style="width:95px"><button class="primary tiny" data-recipe-log="'+esc(x.id)+'">Log servings</button><button class="soft tiny" data-recipe-plan="'+esc(x.id)+'">Plan</button></div></div>').join(''):empty('Your saved recipes will appear here.');
 let old=val('planRecipe');$('planRecipe').innerHTML='<option value="">Manual food / meal</option>'+extra().recipes.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join('');$('planRecipe').value=recipeBy(old)?old:'';
}
const weekStart=d=>shift(d,-((localDate(d).getDay()+6)%7));
let mealWeek=weekStart(date), workMonth=localDate(date);
function plannerRecipe(p){return p.ingredients?{ingredients:p.ingredients,servings:p.recipeServings}:recipeBy(p.recipeId)}
function shopItems(){
 let plan=extra().mealPlans.filter(x=>x.date>=mealWeek&&x.date<=shift(mealWeek,6)),map=new Map();
 for(const p of plan){let recipe=plannerRecipe(p);let ingredients=recipe?.ingredients?.length?recipe.ingredients:[{name:p.name,qty:p.servings,unit:'servings'}],factor=recipe?num(p.servings)/Math.max(1,num(recipe.servings)):1;
 for(const i of ingredients){if(!i.name)continue;let k=i.name.trim().toLowerCase()+'|'+String(i.unit||'').trim().toLowerCase(),old=map.get(k)||{name:i.name,qty:0,unit:i.unit||''};old.qty+=num(i.qty)*factor;map.set(k,old)}}
 return [...map.entries()].sort((a,b)=>a[1].name.localeCompare(b[1].name));
}
function renderMealPlan(){
 let end=shift(mealWeek,6);$('mealWeekLabel').textContent=shortDate(mealWeek)+' – '+shortDate(end);
 let days=Array.from({length:7},(_,i)=>shift(mealWeek,i)), selected=val('planMealDate');
 $('mealWeekDays').innerHTML=days.map(d=>'<button class="week-day '+(d===selected?'active':'')+'" data-meal-plan-day="'+d+'">'+localDate(d).toLocaleDateString('en-AU',{weekday:'short'})+'<small>'+localDate(d).getDate()+'</small></button>').join('');
 const plans=extra().mealPlans.filter(p=>p.date>=mealWeek&&p.date<=end).sort((a,b)=>a.date.localeCompare(b.date)),shopping=shopItems(),checked=extra().shoppingChecks[mealWeek]||[];
 $('mealPlannerList').innerHTML=plans.length?plans.map(p=>'<div class="entry row"><div><strong>'+esc(p.type)+' · '+esc(p.name)+'</strong><small>'+esc(shortDate(p.date))+' · '+esc(p.servings)+' serving(s)</small></div><button class="tiny soft" data-meal-plan-delete="'+esc(p.id)+'">Remove</button></div>').join(''):empty('Nothing planned for this week.');
 $('autoShoppingList').innerHTML=shopping.length?shopping.map(([k,x])=>'<label class="shop-check"><input type="checkbox" data-shop-key="'+esc(k)+'" '+(checked.includes(k)?'checked':'')+'><span>'+esc(x.name)+' — '+esc(x.qty?rounded(x.qty)+' '+x.unit:x.unit)+'</span></label>').join(''):empty('Add meals to generate your shopping list.');
}
function drawTrend(canvasId,records,unit){
 const el=$(canvasId),points=records.filter(x=>validDate(x.date)&&x.value!==null&&x.value!==''&&Number.isFinite(+x.value)).sort((a,b)=>a.date.localeCompare(b.date));
 const summary=$(canvasId+'Summary');if(!points.length){summary.textContent='No records to graph yet.'}else{let a=points[0],b=points.at(-1);summary.textContent=points.length+' recorded value'+(points.length===1?'':'s')+' · Latest: '+rounded(b.value)+' '+unit+' ('+shortDate(b.date)+')'+(points.length>1?' · First: '+rounded(a.value)+' '+unit+' ('+shortDate(a.date)+')':'')}
 if(!el.getContext)return;
 const W=Math.max(290,Math.min(620,(window.innerWidth||390)-60)),H=220;el.width=W;el.height=H;const ctx=el.getContext('2d');if(!ctx)return;const p={l:54,r:17,t:22,b:43},pw=W-p.l-p.r,ph=H-p.t-p.b,pal=palette[db.theme]||palette.pink;ctx.clearRect(0,0,W,H);ctx.fillStyle=pal[0];ctx.fillRect(0,0,W,H);ctx.font='13px system-ui';ctx.fillStyle=pal[5];if(!points.length){ctx.textAlign='center';ctx.fillText('Add records to see your trend',W/2,H/2);return}
 let min=Math.min(...points.map(x=>+x.value)),max=Math.max(...points.map(x=>+x.value));if(min===max){min=Math.max(0,min-Math.max(1,Math.abs(min)*.05));max=max+Math.max(1,Math.abs(max)*.05)}
 else {let pad=(max-min)*.13;min=Math.max(0,min-pad);max+=pad}
 let start=Date.parse(points[0].date+'T00:00:00Z'),end=Date.parse(points.at(-1).date+'T00:00:00Z'),xAt=pnt=>start===end?p.l+pw/2:p.l+(Date.parse(pnt.date+'T00:00:00Z')-start)/(end-start)*pw,yAt=v=>p.t+ph-(v-min)/(max-min)*ph;
 ctx.strokeStyle=pal[6];ctx.textAlign='right';ctx.textBaseline='middle';for(let i=0;i<=4;i++){const v=min+(max-min)*i/4,y=yAt(v);ctx.beginPath();ctx.moveTo(p.l,y);ctx.lineTo(W-p.r,y);ctx.stroke();ctx.fillStyle=pal[5];ctx.fillText(String(rounded(v)),p.l-8,y)}
 ctx.strokeStyle=pal[3];ctx.lineWidth=3;ctx.beginPath();points.forEach((v,i)=>i?ctx.lineTo(xAt(v),yAt(+v.value)):ctx.moveTo(xAt(v),yAt(+v.value)));ctx.stroke();ctx.fillStyle=pal[3];points.forEach(v=>{ctx.beginPath();ctx.arc(xAt(v),yAt(+v.value),3.8,0,Math.PI*2);ctx.fill()});
 ctx.font='12px system-ui';ctx.fillStyle=pal[5];ctx.textBaseline='top';ctx.textAlign='left';ctx.fillText(shortDate(points[0].date),p.l,H-p.b+10);ctx.textAlign='right';if(points[0].date!==points.at(-1).date)ctx.fillText(shortDate(points.at(-1).date),W-p.r,H-p.b+10);
}
function renderCharts(){
 const metric=val('measurementMetric')||'Waist',k=metric.toLowerCase();let measures=metric==='Weight (kg)'?db.weights.map(x=>({date:x.date,value:x.value})):db.measurements.map(x=>({date:x.date,value:x.values?.[k]}));drawTrend('measurementChart',measures,metric==='Weight (kg)'?'kg':'cm');
 let n=parseInt(val('glucoseTrendRange'),10),from=Number.isFinite(n)?shift(date,1-n):'0000-00-00';drawTrend('glucoseChart',db.glucose.filter(x=>x.date>=from&&(Number.isFinite(n)?x.date<=date:true)).map(x=>({date:x.date,value:x.value})),'mmol/L');
 let unit=val('a1cChartUnit')||'%';drawTrend('a1cChart',extra().a1c.filter(x=>x.unit===unit).map(x=>({date:x.date,value:x.result})),unit);
 let names=[...new Set([...exerciseLibrary.map(x=>x[0]),...(db.workouts||[]).map(x=>x.name)].filter(Boolean))];$('exerciseTrendOptions').innerHTML=names.map(n=>'<option value="'+esc(n)+'"></option>').join('');
 let name=val('exerciseTrendName').trim().toLowerCase(),metric2=val('exerciseTrendMetric')||'Weight (kg)',field=({'Weight (kg)':'weight','Reps':'reps','Sets':'sets','Duration (min)':'duration'})[metric2],points=db.workouts.filter(x=>String(x.name).toLowerCase()===name).map(x=>({date:x.date,value:x[field]}));drawTrend('exerciseTrendChart',points,metric2==='Weight (kg)'?'kg':metric2==='Duration (min)'?'min':metric2.toLowerCase());
}
const demonstrations={
 'Walking':'Begin at an easy pace on a clear route or treadmill. Keep your shoulders relaxed and take comfortable steps. Adjust the speed to your ability.',
 'Stationary bike':'Adjust the seat for a comfortable reach to the pedals. Sit supported, start with easy resistance and keep a smooth pedalling motion.',
 'Elliptical':'Step onto the machine using its handles. Keep your feet on the pedals and move in a controlled, comfortable rhythm.',
 'Swimming':'Choose a stroke and a pace you can comfortably manage. Enter and exit safely; use the pool only when cleared by your surgical team.',
 'Rowing machine':'With the machine set up for you, start with knees bent and arms extended. Drive with legs, then draw the handle towards the torso; return in reverse.',
 'Chair squat':'Use a stable chair. Stand in front of it, bend hips and knees to sit gently, then stand up with control. Use support if needed.',
 'Leg press':'Adjust the machine with a trainer if needed. Place feet securely on the platform, press smoothly, then return under control.',
 'Glute bridge':'Lie on your back with knees bent and feet on the floor. If comfortable and cleared, gently lift the hips and lower slowly.',
 'Step-up':'Use a stable, low step and a rail if needed. Step up with control, then step down slowly. Alternate as appropriate.',
 'Lat pulldown':'Sit securely and hold the bar at a comfortable width. Draw it towards the upper chest, then let it return slowly. Avoid pulling behind your neck.',
 'Seated row':'Sit upright, grasp the handles and pull towards your torso while keeping shoulders relaxed. Return with control.',
 'Dumbbell chest press':'With a stable bench and suitable support, press the weights upwards from chest level, then lower smoothly. Ask a trainer to check technique.',
 'Wall push-up':'Stand facing a wall. Place hands on it at a comfortable height, bend elbows to approach the wall, then gently press away.',
 'Dumbbell shoulder press':'Use a supported position and a comfortable weight. Press smoothly from shoulder level, then lower under control if the movement is comfortable.',
 'Biceps curl':'Keep elbows close to your sides. Bend the elbows to bring the weights towards you, then lower slowly.',
 'Triceps extension':'Choose a supported position and a suitable resistance setup. Straighten the elbow smoothly and return under control.',
 'Calf raise':'Hold a stable support if needed. Lift your heels gently, then lower them with control.',
 'Gentle shoulder rolls':'Sit or stand comfortably. Move your shoulders slowly in small circles within a comfortable range.',
 'Ankle circles':'Sit with your foot supported or lifted slightly. Make slow circles at the ankle, within a comfortable range.',
 'Gentle seated stretch':'Sit comfortably with support and move gently within a pain-free range. Avoid forcing a stretch.',
 'Hip mobility':'Use a supported position and gentle hip movements within a comfortable range. A physiotherapist can show suitable movements.',
 'Pilates':'Choose a class or movement modified by a qualified instructor. Use only movements cleared for your current recovery stage.'
};
function renderExerciseDemos(){
 const list=$('exerciseLibrary');if(!list)return;
 // Leave the original searchable library intact; attach a text demonstration to each result.
 $$('#exerciseLibrary [data-exercise]').forEach(b=>{let row=b.closest('.entry');if(!row||row.querySelector('.demo-text'))return;let n=b.dataset.exercise;row.insertAdjacentHTML('afterend','<details class="demo-text"><summary>Demonstration · '+esc(n)+'</summary><p>'+esc(demonstrations[n]||'Ask a trainer to demonstrate the exercise and adapt it to you.')+'</p><small class="muted">General movement example, not post-surgery exercise guidance. Use activities cleared by your team.</small></details>')});
}
let routineDraft=[],editingRoutine=null;
const routineBlank=()=>({name:'',sets:'',reps:'',weight:'',duration:'',rest:''});
function readRoutines(){return $$('#routineExercises [data-routine-row]').map(row=>Object.fromEntries([...row.querySelectorAll('[data-routine-field]')].map(i=>[i.dataset.routineField,i.value])))}
function renderRoutineDraft(){$('routineExercises').innerHTML=routineDraft.map((x,i)=>'<div class="routine-exercise" data-routine-row="'+i+'"><div class="row"><strong>Exercise '+(i+1)+'</strong><button class="tiny soft" data-routine-remove="'+i+'">Remove</button></div><div class="field"><label>Exercise<input data-routine-field="name" value="'+esc(x.name)+'" list="exerciseTrendOptions"></label></div><div class="formgrid">'+['sets','reps','weight','duration','rest'].map(k=>'<div class="field"><label>'+esc(k==='weight'?'Weight (kg)':k==='duration'?'Duration (min)':k==='rest'?'Rest (sec)':k[0].toUpperCase()+k.slice(1))+'<input type="number" min="0" step="any" data-routine-field="'+k+'" value="'+esc(x[k])+'"></label></div>').join('')+'</div></div>').join('')}
function renderRoutines(){$('routineList').innerHTML=extra().routines.length?extra().routines.map(r=>'<div class="entry"><div class="row"><strong>'+esc(r.name)+'</strong><div class="actions"><button class="tiny soft" data-routine-edit="'+esc(r.id)+'">Edit</button><button class="tiny soft" data-routine-plan="'+esc(r.id)+'">Plan</button><button class="tiny soft" data-routine-delete="'+esc(r.id)+'">Remove</button></div></div>'+r.exercises.map((x,i)=>'<div class="entry row"><div>'+esc(x.name)+'<small>'+[x.sets?esc(x.sets)+' sets':'',x.reps?esc(x.reps)+' reps':'',x.weight?esc(x.weight)+' kg':'',x.duration?esc(x.duration)+' min':'',x.rest?esc(x.rest)+' sec rest':''].filter(Boolean).join(' · ')+'</small></div><button class="tiny primary" data-routine-log="'+esc(r.id)+'" data-routine-index="'+i+'">Log</button></div>').join('')+'</div>').join(''):empty('Create a routine to reuse it.')}
function renderWorkoutCalendar(){
 let year=workMonth.getFullYear(),month=workMonth.getMonth(),first=new Date(year,month,1,12),nd=new Date(year,month+1,0).getDate();$('workMonthLabel').textContent=first.toLocaleDateString('en-AU',{month:'long',year:'numeric'});
 let s=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(x=>'<div class="calendar-head">'+x+'</div>').join('');
 for(let i=0;i<(first.getDay()+6)%7;i++)s+='<span></span>';
 for(let i=1;i<=nd;i++){let d=iso(new Date(year,month,i)),plan=extra().workPlans.some(x=>x.date===d),done=db.workouts.some(x=>x.date===d),rest=extra().recoveries.some(x=>x.date===d&&x.type==='Rest day');s+='<button class="cal-day '+(plan?'calendar-planned ':'')+(done?'calendar-done ':rest?'calendar-rest ':'')+(d===val('workPlanDate')?'selected':'')+'" data-work-calendar="'+d+'" aria-label="'+esc(shortDate(d)+(plan?' planned':'')+(done?' completed':'')+(rest?' rest day':''))+'">'+i+'</button>'}
 $('workCalendar').innerHTML=s;
 let list=extra().workPlans.filter(x=>x.date>=iso(first)&&x.date<=iso(new Date(year,month+1,0,12))).sort((a,b)=>a.date.localeCompare(b.date));
 $('workPlanList').innerHTML=list.length?list.map(x=>'<div class="entry row"><div><strong>'+esc(x.name)+'</strong><small>'+esc(shortDate(x.date))+'</small></div><div class="actions">'+(x.date<=today()?'<button class="tiny primary" data-work-plan-log="'+esc(x.id)+'">Log</button>':'')+'<button class="tiny soft" data-work-plan-delete="'+esc(x.id)+'">Remove</button></div></div>').join(''):empty('No workouts planned this month.');
 $('recoveryList').innerHTML='<p class="muted">Recovery log: '+esc(dateText(date))+'</p>'+exEntry('recoveries');
}
let timerEnd=0,timerLeft=60,timerInterval=null;
function renderTimer(){let n=timerEnd?Math.max(0,Math.ceil((timerEnd-Date.now())/1000)):timerLeft;$('restDisplay').textContent=String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');if(timerEnd&&n<=0){timerEnd=0;timerLeft=0;clearInterval(timerInterval);timerInterval=null;setStatus('restStatus','Timer finished.');if('vibrate'in navigator)navigator.vibrate(200)}}
const prompts=['What is something I handled well today?','What helped me feel most like myself?','What does my body need from me today?','What small act of care could I make time for tomorrow?','What is one thing I want to let go of?','What moment made me smile today?','Where did I notice a little progress?','What support would make tomorrow easier?'];
let promptIndex=0;
const ideas=['Read a few pages','Take a few quiet minutes','Listen to a favourite playlist','Make time for a hobby','Call someone you trust','Write a kind note to yourself','Spend time outdoors if comfortable','Do a calming breathing exercise','Set out clothes for tomorrow','Take a break from your phone','Enjoy a warm shower','Ask someone for support'];
function renderWellbeing(){$('careIdeas').innerHTML=ideas.map(n=>'<div class="entry row"><strong>'+esc(n)+'</strong><button class="tiny soft" data-care-idea="'+esc(n)+'" '+(db.care.includes(n)?'disabled':'')+'>'+(db.care.includes(n)?'Added':'Add')+'</button></div>').join('');$('guidedPrompt').textContent=prompts[promptIndex];$('gratitudeList').innerHTML=exEntry('gratitude');$('energyStressStatus').innerHTML=exEntry('energyStress');$('monthlyList').innerHTML=extra().monthlyReflections.length?extra().monthlyReflections.slice().sort((a,b)=>b.month.localeCompare(a.month)).map(x=>'<div class="entry row"><div><strong>'+esc(x.month)+'</strong><small>'+[x.proud,x.learned,x.intent].map(esc).filter(Boolean).join(' · ')+'</small></div><div class="actions"><button class="tiny soft" data-month-load="'+esc(x.month)+'">Edit</button><button class="tiny soft" data-month-delete="'+esc(x.month)+'">Remove</button></div></div>').join(''):empty('Your monthly reflections will appear here.');
 $('visionBoard').innerHTML=extra().vision.length?extra().vision.map(x=>'<div class="photo-tile">'+(x.image&&/^data:image\/(jpeg|png|webp);base64,/.test(x.image)?'<img loading="lazy" src="'+esc(x.image)+'" alt="'+esc(x.title)+'">':'')+'<div class="vision-note"><strong>'+esc(x.title)+'</strong><small>'+esc(x.text||'')+'</small><button class="soft tiny" data-vision-delete="'+esc(x.id)+'">Remove</button></div></div>').join(''):empty('Add an image or intention to your board.')}
function loadMonthly(){let x=extra().monthlyReflections.find(r=>r.month===val('reflectionMonth'))||{};$('monthlyProud').value=x.proud||'';$('monthlyLearned').value=x.learned||'';$('monthlyIntent').value=x.intent||''}
function renderCategories(){const ex=extra();let h=val('habitCategory'),g=val('goalCategory');$('habitCategory').innerHTML=ex.habitCategories.map(x=>'<option>'+esc(x)+'</option>').join('');$('habitCategory').value=ex.habitCategories.includes(h)?h:ex.habitCategories[0];$('goalCategory').innerHTML=ex.goalCategories.map(x=>'<option>'+esc(x)+'</option>').join('');$('goalCategory').value=ex.goalCategories.includes(g)?g:ex.goalCategories[0];$('categoryList').innerHTML='<h3>Habit categories</h3><div class="actions">'+ex.habitCategories.map(x=>'<span class="pill">'+esc(x)+'</span>').join('')+'</div><h3>Goal categories</h3><div class="actions">'+ex.goalCategories.map(x=>'<span class="pill">'+esc(x)+'</span>').join('')+'</div>'}
function renderDashboard(){
 let cfg=extra().dashboard,home=$('home'),order=cfg.order;
 order.forEach(id=>{let el=$(id);if(el){let hidden=cfg.hidden.includes(id);home.appendChild(el);el.classList.toggle('dashboard-card-hidden',hidden);if(!hidden&&pinWidgets[id])renderPinnedCard(id,pinWidgets[id])}});
 let active=order.filter(id=>!cfg.hidden.includes(id)),inactive=order.filter(id=>cfg.hidden.includes(id)),unfolded=new Set($$('#dashSettings details[open]').map(x=>x.dataset.dashGroup));
 const row=(id,i)=>'<div class="config-row"><label><input type="checkbox" data-dash-section="'+id+'" checked>'+esc(dashboardNames[id])+'</label><div class="actions"><button class="tiny soft" aria-label="Move '+esc(dashboardNames[id])+' up" data-dash-move="'+id+'" data-dir="-1" '+(i===0?'disabled':'')+'>↑</button><button class="tiny soft" aria-label="Move '+esc(dashboardNames[id])+' down" data-dash-move="'+id+'" data-dir="1" '+(i===active.length-1?'disabled':'')+'>↓</button></div></div>';
 let groups={};for(const id of inactive){let g=pinWidgets[id]?.group||'Essentials';(groups[g]??=[]).push(id)}
 $('dashSettings').innerHTML='<div class="row dash-config-head"><strong>On your Today dashboard · '+active.length+'</strong></div>'+ (active.length?active.map(row).join(''):empty('Choose a card below to start.'))+'<div class="actions dash-config-actions"><button class="soft tiny" data-dash-all="all">Show all cards</button><button class="soft tiny" data-dash-all="essentials">Essentials only</button></div>'+(inactive.length?'<h3 class="dash-available-heading">Add more cards</h3>'+Object.entries(groups).map(([g,ids])=>'<details class="optional-group" data-dash-group="'+esc(g)+'" '+(unfolded.has(g)?'open':'')+'><summary>'+esc(g)+' · '+ids.length+'</summary>'+ids.map(id=>'<div class="config-row"><label><input type="checkbox" data-dash-section="'+id+'">'+esc(dashboardNames[id])+'</label></div>').join('')+'</details>').join(''):'');
 let hidden=extra().hiddenSections;renderGroupedNavigation();renderViews(currentPage);$('optionalToolSettings').innerHTML=Object.entries(optionalViews).map(([page,views])=>'<details class="optional-group"><summary>'+esc(pageNames[page])+'</summary>'+views.map(([key,label])=>'<div class="config-row"><label><input type="checkbox" data-hide-view="'+page+'/'+key+'" '+(visibleView(page,key)?'checked':'')+'>'+esc(label)+'</label></div>').join('')+'</details>').join('');let entries=Object.entries(pageNames).filter(([k])=>!alwaysVisible.includes(k)&&k!=='hub');
 $('sectionSettings').innerHTML=entries.map(([k,n])=>'<div class="config-row"><label><input type="checkbox" data-hide-page="'+k+'" '+(!hidden.includes(k)?'checked':'')+'>'+esc(n)+'</label></div>').join('');
 for(const b of $$('#nav [data-page], #hub [data-page], #dashQuickAdd [data-jump]'))b.classList.toggle('hidden',hidden.includes(b.dataset.page||b.dataset.jump));
 let bday=validDate(db.birthday)&&db.birthday.slice(5)===today().slice(5)&&date===today();$('birthdayBanner').classList.toggle('hidden',!bday);$('birthdayBanner').textContent=bday?'Happy birthday'+(db.name?', '+db.name:'')+'! Today is all about you. ♡':'';
}
function checkMilestones(achieved){let ex=extra(),now=achieved.filter(x=>x[1]).map(x=>x[0]),newOnes=now.filter(x=>!ex.seenMilestones.includes(x));if(ex.milestonesReady&&newOnes.length){$('milestoneBanner').classList.remove('hidden');$('milestoneBanner').textContent='♥ Milestone reached: '+newOnes.join(' · ')+'. Celebrate your progress!';}if(newOnes.length||!ex.milestonesReady){ex.seenMilestones=[...new Set([...ex.seenMilestones,...now])];ex.milestonesReady=true;persist()}}
function renderRemindersNew(){
 const ex=extra(),reminders=ex.dailyReminders.slice().sort((a,b)=>a.time.localeCompare(b.time));
 function rows(arr){return arr.length?arr.map(r=>'<div class="entry row"><div><strong>'+esc(r.time)+' · '+esc(r.title)+'</strong><small>'+esc(r.kind==='hydration'?'Hydration':'Daily reminder')+'</small></div><div class="actions"><label class="shop-check"><input type="checkbox" data-reminder-enabled="'+esc(r.id)+'" '+(r.enabled!==false?'checked':'')+'>On</label><button class="tiny soft" data-local-reminder-edit="'+esc(r.id)+'">Edit</button><button class="tiny soft" data-local-reminder-delete="'+esc(r.id)+'">Remove</button></div></div>').join(''):empty('No reminders set yet.')}
 $('dailyReminders').innerHTML=rows(reminders.filter(x=>x.kind!=='hydration'));$('hydrationReminders').innerHTML=rows(reminders.filter(x=>x.kind==='hydration'));
 let dev=ex.devices;let upcoming=[['Pump site',dev.siteDue],['Sensor',dev.sensorDue]].filter(x=>validDate(x[1]));
 $('deviceDateStatus').innerHTML=upcoming.length?upcoming.map(([n,d])=>'<div class="entry"><strong>'+esc(n)+' · '+esc(shortDate(d))+'</strong><small>'+esc(d<=today()?'Planned date reached. Follow the change schedule agreed with your team.':'Next planned change')+'</small></div>').join(''):empty('Enter planned dates to see change reminders.');
}
function reminderCheck(){
 let ex=extra(),d=today(),now=new Date(),t=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0'),messages=[];
 for(const r of ex.dailyReminders){let id='daily:'+r.id+':'+d;if(r.enabled!==false&&r.time<=t&&!ex.reminderFired[id]){ex.reminderFired[id]=true;messages.push(r.title)}}
 for(const [n,k] of [['Pump site','siteDue'],['Sensor','sensorDue']]){let dd=ex.devices[k],id=k+':'+dd;if(validDate(dd)&&dd<=d&&!ex.reminderFired[id]){ex.reminderFired[id]=true;messages.push(n+' change: your planned date has arrived.')}}
 if(messages.length){$('reminderBanner').classList.remove('hidden');$('reminderBanner').innerHTML='<strong>Reminder</strong><br>'+messages.map(esc).join('<br>')+'<div><button id="dismissReminder" class="tiny soft">Dismiss</button></div>';if(typeof Notification!=='undefined'&&Notification.permission==='granted'){try{new Notification('For Me',{body:messages.join(' · '),icon:'icon-192.png'})}catch(e){if(navigator.serviceWorker?.ready)navigator.serviceWorker.ready.then(r=>r.showNotification('For Me',{body:messages.join(' · '),icon:'icon-192.png'})).catch(()=>{})}}persist()}
}
function renderHealthExtras(){
 $('nsvList').innerHTML=exEntry('nsv');
 $('toleranceList').innerHTML=exEntry('foodTolerance');$('bloodList').innerHTML=exEntry('bloodTests',exRows('bloodTests'));$('pathList').innerHTML=exEntry('pathology',extra().pathology.slice().sort((a,b)=>b.date.localeCompare(a.date)),true);
 $('a1cList').innerHTML=exEntry('a1c',exRows('a1c'));$('insulinList').innerHTML=exEntry('insulin');$('episodeList').innerHTML=exEntry('episodes');
 // Recovery countdown and weeks since surgery use the same planned date as the original tracker.
 let d=db.bariPlan.surgeryDate;if(validDate(d)){let gap=Math.round((Date.parse(date+'T00:00:00Z')-Date.parse(d+'T00:00:00Z'))/86400000);$('surgeryDay').textContent=gap<0?Math.abs(gap)+' days until surgery':gap===0?'Surgery day':gap+' days after surgery · '+Math.floor(gap/7)+' week(s) '+gap%7+' day(s)'}
}
function loadNewForms(){
 exEditing=null;resetExButtons();for(const id of ['nsvNote','toleranceFood','toleranceNote','bloodTest','bloodResult','bloodUnit','bloodNote','a1cResult','insulinBasal','insulinBolus','insulinAuto','insulinTotal','insulinNotes','episodeReading','episodeNotes','gratitudeText','energyStressNote','recoveryNote','mealFibre','mealSugar'])$(id).value='';
 for(const id of ['bloodDate','a1cDate','workPlanDate','planMealDate'])$(id).value=date;
 $('copyDate').value=shift(date,-1);$('episodeTime').value='';$('pathDate').value=date;$('reflectionMonth').value=date.slice(0,7);loadMonthly();mealWeek=weekStart(date);workMonth=localDate(date);
 let a=exRows('insulin').at(-1);if(a)Object.entries({insulinBasal:a.basal,insulinBolus:a.bolus,insulinAuto:a.auto,insulinTotal:a.total,insulinNotes:a.note}).forEach(([k,v])=>$(k).value=v??'');
 let r=exRows('recoveries').at(-1);$('restDayType').value=r?.type||'Not logged';$('recoveryNote').value=r?.note||'';
 let en=exRows('energyStress').at(-1);$('energyLevel').value=en?.energy||'Not logged';$('stressLevel').value=en?.stress||'Not logged';$('energyStressNote').value=en?.note||'';
 Object.entries(extra().devices).forEach(([k,v])=>{if($(k))$(k).value=v||''});
}
function renderNewFeatures(){
 for(let k of ['fibre','sugar']){let a=items('meals').filter(x=>x[k]!==null&&x[k]!==undefined);$('total'+k[0].toUpperCase()+k.slice(1)).textContent=a.length?rounded(count(a,k))+'g':'—'}
 renderFavourites();renderCopyMeals();renderRecipes();renderMealPlan();renderHealthExtras();renderCharts();renderRoutines();renderWorkoutCalendar();renderTimer();renderWellbeing();renderCategories();renderDashboard();renderRemindersNew();renderExerciseDemos();
}
// Button handlers use the same selected-day state and original storage.
on('saveFavouriteMeal',()=>{let x=manualMeal();extra().favorites.push({...x,id:uid()});save();alert('Saved to favourites.')});
$('favoriteSearch').oninput=renderFavourites;$('copyDate').onchange=()=>{$('copyMealList').innerHTML='';renderCopyMeals()};
on('copyMeals',()=>{let ids=$$('#copyMealList input:checked').map(x=>+x.value),from=val('copyDate');if(!ids.length)throw Error('Select at least one meal to copy.');if(from===date&&!confirm('Copy the selected meals onto the same day?'))return;for(const i of ids){let x=db.meals[i];if(x?.date===from)db.meals.push({...x,date,time:timestamp()})}save()});
on('addIngredient',()=>{recipeDraft=extractIngredients();recipeDraft.push(ingredientBlank());renderRecipeDraft();recipePreview()});
on('saveRecipe',()=>{let name=val('recipeName'),servings=nonnegative('recipeServings',{optional:false,integer:true}),ings=extractIngredients();if(!name||servings<1||!ings.length||ings.some(x=>!x.name.trim()))throw Error('Add a recipe name, serving count, and ingredient names.');if(ings.some(x=>x.qty<0||macroKeys.some(k=>num(x[k])<0)))throw Error('Use non-negative ingredient quantities and nutrition.');let x={id:editingRecipe||uid(),name,servings,ingredients:ings},idx=extra().recipes.findIndex(r=>r.id===x.id);if(idx>=0)extra().recipes[idx]=x;else extra().recipes.push(x);editingRecipe=null;$('saveRecipe').textContent='Save recipe';$('recipeName').value='';$('recipeServings').value=1;recipeDraft=[ingredientBlank()];renderRecipeDraft();recipePreview();save()});
$('recipeIngredients').oninput=recipePreview;$('recipeServings').oninput=recipePreview;
on('mealWeekPrev',()=>{mealWeek=shift(mealWeek,-7);$('planMealDate').value=mealWeek;renderMealPlan()});on('mealWeekNext',()=>{mealWeek=shift(mealWeek,7);$('planMealDate').value=mealWeek;renderMealPlan()});$('planMealDate').onchange=()=>{if(validDate(val('planMealDate'))){mealWeek=weekStart(val('planMealDate'));renderMealPlan()}};
$('planRecipe').onchange=()=>{let r=recipeBy(val('planRecipe'));if(r)$('planMealName').value=r.name};
on('saveMealPlan',()=>{let d=val('planMealDate'),r=recipeBy(val('planRecipe')),name=val('planMealName')||r?.name,n=nonnegative('planServings',{optional:false});if(!validDate(d)||!name||n<=0)throw Error('Choose a date, meal and positive serving amount.');let p={id:uid(),date:d,type:val('planMealType'),name,servings:n,recipeId:r?.id||'',...(r?{ingredients:r.ingredients.map(x=>({...x})),recipeServings:r.servings}:{})};extra().mealPlans.push(p);mealWeek=weekStart(d);$('planMealName').value='';$('planRecipe').value='';save()});
on('saveNsv',()=>{if(!val('nsvNote'))throw Error('Write a victory to celebrate.');exSave('nsv',{category:val('nsvCategory'),note:val('nsvNote')});reset(['nsvNote'])});
on('saveTolerance',()=>{if(!val('toleranceFood'))throw Error('Enter the food or drink you observed.');exSave('foodTolerance',{food:val('toleranceFood'),level:val('toleranceLevel'),note:val('toleranceNote')});reset(['toleranceFood','toleranceNote'])});
on('saveBlood',()=>{let d=val('bloodDate');if(!validDate(d)||d>today()||!val('bloodTest')||!val('bloodResult'))throw Error('Enter a valid result date, test name and recorded result.');exSave('bloodTests',{test:val('bloodTest'),result:val('bloodResult'),unit:val('bloodUnit'),note:val('bloodNote')},false,d);setDate(d);reset(['bloodTest','bloodResult','bloodUnit','bloodNote'])});
on('savePath',()=>{let d=val('pathDate');if(!validDate(d)||!val('pathName'))throw Error('Choose an appointment date and add the details.');exSave('pathology',{name:val('pathName')},false,d);reset(['pathName'])});
on('saveA1c',()=>{let d=val('a1cDate'),v=nonnegative('a1cResult',{optional:false});if(!validDate(d)||d>today())throw Error('Choose a valid test date.');exSave('a1c',{result:v,unit:val('a1cUnit')},false,d);setDate(d);reset(['a1cResult'])});
on('saveDeviceDates',()=>{let values={};for(const k of ['siteChange','siteDue','sensorChange','sensorDue']){let d=val(k);if(d&&!validDate(d))throw Error('Choose valid dates.');values[k]=d}extra().devices=values;save();reminderCheck()});
on('saveInsulin',()=>{let x={basal:nonnegative('insulinBasal'),bolus:nonnegative('insulinBolus'),auto:nonnegative('insulinAuto'),total:nonnegative('insulinTotal'),note:val('insulinNotes')};if(Object.values(x).every(v=>v===null||v===''))throw Error('Record an observed delivery amount or note.');exSave('insulin',x,true)});
on('saveEpisode',()=>{exSave('episodes',{type:val('episodeType'),time:val('episodeTime'),reading:nonnegative('episodeReading'),note:val('episodeNotes')});reset(['episodeReading','episodeNotes','episodeTime'])});
for(let id of ['measurementMetric','a1cChartUnit','glucoseTrendRange','exerciseTrendMetric'])$(id).onchange=renderCharts;$('exerciseTrendName').oninput=renderCharts;
on('restStart',()=>{if(!timerEnd){if(timerLeft<=0)timerLeft=nonnegative('restSeconds',{optional:false,integer:true,max:3600});if(timerLeft<=0)throw Error('Choose a positive rest duration.');timerEnd=Date.now()+timerLeft*1000;clearInterval(timerInterval);timerInterval=setInterval(renderTimer,250);setStatus('restStatus','Timer running.');renderTimer()}});
on('restPause',()=>{if(timerEnd){timerLeft=Math.max(0,Math.ceil((timerEnd-Date.now())/1000));timerEnd=0;clearInterval(timerInterval);timerInterval=null;setStatus('restStatus','Timer paused.');renderTimer()}});
on('restReset',()=>{let n=nonnegative('restSeconds',{optional:false,integer:true,max:3600});if(!n)throw Error('Choose a positive duration.');timerEnd=0;timerLeft=n;clearInterval(timerInterval);timerInterval=null;setStatus('restStatus','Timer reset.');renderTimer()});
$('restSeconds').onchange=()=>{if(!timerEnd){try{timerLeft=nonnegative('restSeconds',{optional:false,integer:true,max:3600});renderTimer()}catch(e){alert(e.message)}}};
on('addRoutineExercise',()=>{routineDraft=readRoutines();routineDraft.push(routineBlank());renderRoutineDraft()});
on('saveRoutine',()=>{let name=val('routineName'),exercises=readRoutines().map(x=>({...x,name:x.name.trim()}));if(!name||!exercises.length||exercises.some(x=>!x.name))throw Error('Add a routine name and exercise names.');if(exercises.some(x=>['sets','reps','weight','duration','rest'].some(k=>x[k]!=null&&x[k]!==''&&(!Number.isFinite(+x[k])||+x[k]<0||(['sets','reps','rest'].includes(k)&&!Number.isInteger(+x[k]))))))throw Error('Enter valid non-negative sets, reps, weights, durations and rest times.');let r={id:editingRoutine||uid(),name,exercises},idx=extra().routines.findIndex(x=>x.id===r.id);if(idx>=0)extra().routines[idx]=r;else extra().routines.push(r);editingRoutine=null;$('saveRoutine').textContent='Save routine';$('routineName').value='';routineDraft=[routineBlank()];renderRoutineDraft();save()});
on('workMonthPrev',()=>{workMonth=new Date(workMonth.getFullYear(),workMonth.getMonth()-1,1,12);renderWorkoutCalendar()});on('workMonthNext',()=>{workMonth=new Date(workMonth.getFullYear(),workMonth.getMonth()+1,1,12);renderWorkoutCalendar()});$('workPlanDate').onchange=()=>{if(validDate(val('workPlanDate'))){workMonth=localDate(val('workPlanDate'));renderWorkoutCalendar()}};
on('saveWorkPlan',()=>{let d=val('workPlanDate'),name=val('workPlanName');if(!validDate(d)||!name)throw Error('Choose a planner date and workout name.');extra().workPlans.push({id:uid(),date:d,name});workMonth=localDate(d);reset(['workPlanName']);save()});
on('saveRecovery',()=>{if(val('restDayType')==='Not logged'&&!val('recoveryNote'))throw Error('Select a recovery type or add a note.');exSave('recoveries',{type:val('restDayType'),note:val('recoveryNote')},true)});
on('saveEnergyStress',()=>{if(val('energyLevel')==='Not logged'&&val('stressLevel')==='Not logged'&&!val('energyStressNote'))throw Error('Select an energy/stress level or add a note.');exSave('energyStress',{energy:val('energyLevel'),stress:val('stressLevel'),note:val('energyStressNote')},true)});
on('nextPrompt',()=>{promptIndex=(promptIndex+1)%prompts.length;$('guidedPrompt').textContent=prompts[promptIndex]});
on('usePrompt',()=>{let existing=val('journalText');$('journalText').value=(existing?existing+'\n\n':'')+prompts[promptIndex]+'\n';$('journalText').scrollIntoView({behavior:'smooth',block:'center'})});
on('saveGratitude',()=>{if(!val('gratitudeText'))throw Error('Write something you are grateful for.');exSave('gratitude',{text:val('gratitudeText')});reset(['gratitudeText'])});
$('reflectionMonth').onchange=loadMonthly;
on('saveMonthly',()=>{let month=val('reflectionMonth'),x={month,proud:val('monthlyProud'),learned:val('monthlyLearned'),intent:val('monthlyIntent')};if(!/^\d{4}-\d{2}$/.test(month)||!x.proud&&!x.learned&&!x.intent)throw Error('Choose a month and write a reflection.');let i=extra().monthlyReflections.findIndex(y=>y.month===month);if(i>=0)extra().monthlyReflections[i]=x;else extra().monthlyReflections.push(x);save()});
on('saveVision',()=>{let title=val('visionTitle'),note=val('visionText'),f=$('visionFile').files[0];if(!title)throw Error('Enter a vision board title.');let complete=image=>{extra().vision.push({id:uid(),title,text:note,image});if(persist()){render();reset(['visionTitle','visionText','visionFile'])}else extra().vision.pop()};if(!f){complete('');return}let reader=new FileReader();reader.onload=()=>{let im=new Image();im.onload=()=>{let canvas=document.createElement('canvas'),s=Math.min(1,650/Math.max(im.width,im.height));canvas.width=Math.round(im.width*s);canvas.height=Math.round(im.height*s);canvas.getContext('2d').drawImage(im,0,0,canvas.width,canvas.height);complete(canvas.toDataURL('image/jpeg',.60))};im.onerror=()=>alert('Could not read the image.');im.src=reader.result};reader.onerror=()=>alert('Could not read the image.');reader.readAsDataURL(f)});
let reminderEditing=null;
function saveReminder(kind){let isHyd=kind==='hydration',title=val(isHyd?'hydrationTitle':'reminderTitle'),t=val(isHyd?'hydrationTime':'reminderTime');if(!title||!/^\d{2}:\d{2}$/.test(t))throw Error('Enter a reminder title and time.');let existing=extra().dailyReminders.find(x=>x.id===reminderEditing);if(existing){Object.assign(existing,{title,time:t,kind});reminderEditing=null}else extra().dailyReminders.push({id:uid(),title,time:t,kind,enabled:true});$('addDailyReminder').textContent='Add daily reminder';$('addHydrationReminder').textContent='Add hydration reminder';if(!isHyd)$('reminderTitle').value='';save()}
on('addDailyReminder',()=>saveReminder('daily'));on('addHydrationReminder',()=>saveReminder('hydration'));
on('enableLocalNotifications',()=>{if(typeof Notification==='undefined'){alert('Browser notifications are unavailable. In-app reminders still work while open.');return}Notification.requestPermission().then(p=>alert(p==='granted'?'Notifications enabled where supported.':'In-app reminders are still available.')).catch(()=>alert('Notifications are unavailable in this browser.'))});
on('addCategory',()=>{let name=val('newCategory'),k=val('categoryType')==='Habit categories'?'habitCategories':'goalCategories';if(!name)throw Error('Enter a category name.');if(extra()[k].some(x=>x.toLowerCase()===name.toLowerCase()))throw Error('That category already exists.');extra()[k].push(name);reset(['newCategory']);save()});
document.addEventListener('change',e=>{
 let d=e.target.dataset,checked=e.target.checked;if(d.programOption!==undefined){let i=Number(d.programOption),x=programs[selectedProgram()].sessions[selectedSession()].exercises[i];if(x&&[x.name,...x.alts].includes(e.target.value)){extra().programOptions[programOptionKey(i)]=e.target.value;save()}return}if(d.dashSection&&Object.hasOwn(dashboardNames,d.dashSection)){let cfg=extra().dashboard,a=new Set(cfg.hidden);if(checked){a.delete(d.dashSection);cfg.order=cfg.order.filter(x=>x!==d.dashSection).concat(d.dashSection)}else a.add(d.dashSection);cfg.hidden=[...a];save()}
 if(d.hideView){let a=new Set(extra().hiddenViews);checked?a.delete(d.hideView):a.add(d.hideView);extra().hiddenViews=[...a];save()}
 if(d.hidePage){let a=new Set(extra().hiddenSections);checked?a.delete(d.hidePage):a.add(d.hidePage);extra().hiddenSections=[...a];save()}
 if(d.shopKey){let a=new Set(extra().shoppingChecks[mealWeek]||[]);checked?a.add(d.shopKey):a.delete(d.shopKey);extra().shoppingChecks[mealWeek]=[...a];persist()}
 if(d.reminderEnabled){let r=extra().dailyReminders.find(x=>x.id===d.reminderEnabled);if(r){r.enabled=checked;save()}}
});
document.addEventListener('click',e=>{
 let b=e.target.closest('button');if(!b||b.disabled)return;let d=b.dataset;
 const remove=(key,id)=>{let i=extra()[key].findIndex(x=>x.id===id);if(i>=0&&confirm('Remove this record?')){extra()[key].splice(i,1);save()}};
 try{
 if(d.excancel){loadNewForms();render();return}if(d.exedit){exEdit(d.exedit,d.exid);return}if(d.exdelete){remove(d.exdelete,d.exid);return}
 if(d.favLog){let r=extra().favorites.find(x=>x.id===d.favLog);if(r){let {id,...x}=r;add('meals',{...x,type:val('mealType')||x.type});}return}
 if(d.favEdit){let x=extra().favorites.find(x=>x.id===d.favEdit);if(x){$('mealName').value=x.name;$('mealType').value=x.type||'Breakfast';$('mealCal').value=energyValue(x.cal);for(const k of ['protein','carbs','fat','fibre','sugar'])$('meal'+k[0].toUpperCase()+k.slice(1)).value=x[k]??'';go('nutrition','mealName')}return}
 if(d.favDelete){remove('favorites',d.favDelete);return}
 if(d.removeIngredient!=null){recipeDraft=extractIngredients();recipeDraft.splice(+d.removeIngredient,1);if(!recipeDraft.length)recipeDraft=[ingredientBlank()];renderRecipeDraft();recipePreview();return}
 if(d.recipeEdit){let r=recipeBy(d.recipeEdit);if(r){editingRecipe=r.id;$('recipeName').value=r.name;$('recipeServings').value=r.servings;recipeDraft=r.ingredients.map(x=>({...x}));renderRecipeDraft();recipePreview();$('saveRecipe').textContent='Update recipe';openFeature('recipeName')}return}
 if(d.recipeDelete){remove('recipes',d.recipeDelete);return}
 if(d.recipeLog){let r=recipeBy(d.recipeLog),n=Number($('servings-'+d.recipeLog)?.value||0);if(!r||!Number.isFinite(n)||n<=0)throw Error('Enter a positive serving amount.');let x=recipeTotals(r.ingredients,r.servings);add('meals',{name:r.name+' ('+n+' serving'+(n===1?'':'s')+')',type:val('mealType'),...Object.fromEntries(macroKeys.map(k=>[k,x[k]*n]))});return}
 if(d.recipePlan){let r=recipeBy(d.recipePlan);if(r){$('planRecipe').value=r.id;$('planMealName').value=r.name;openFeature('planMealDate')}return}
 if(d.mealPlanDay){$('planMealDate').value=d.mealPlanDay;renderMealPlan();return}
 if(d.mealPlanDelete){remove('mealPlans',d.mealPlanDelete);return}
 if(d.programLog!==undefined){prefillProgramExercise(selectedExercise(Number(d.programLog)));return}
 if(d.programCopy){if(readRoutines().some(x=>x.name)&&!confirm('Replace the unsaved routine draft with this program session?'))return;editingRoutine=null;$('routineName').value=programLabel();routineDraft=programs[selectedProgram()].sessions[selectedSession()].exercises.map((_,i)=>{let x=selectedExercise(i);return {name:x.name,sets:x.sets??'',reps:x.reps??'',weight:'',duration:x.duration??'',rest:x.rest??''}});renderRoutineDraft();$('saveRoutine').textContent='Save routine';goPinned('fitness','routineName');return}
 if(d.programPlan){$('workPlanName').value=programLabel();goPinned('fitness','workPlanDate');return}
 if(d.routineRemove!==undefined){routineDraft=readRoutines();routineDraft.splice(+d.routineRemove,1);if(!routineDraft.length)routineDraft=[routineBlank()];renderRoutineDraft();return}
 if(d.routineEdit){let r=extra().routines.find(x=>x.id===d.routineEdit);if(r){editingRoutine=r.id;$('routineName').value=r.name;routineDraft=r.exercises.map(x=>({...x}));renderRoutineDraft();$('saveRoutine').textContent='Update routine';openFeature('routineName')}return}
 if(d.routineDelete){remove('routines',d.routineDelete);return}
 if(d.routinePlan){let r=extra().routines.find(x=>x.id===d.routinePlan);if(r){$('workPlanName').value=r.name;openFeature('workPlanDate')}return}
 if(d.routineLog){let x=extra().routines.find(r=>r.id===d.routineLog)?.exercises[+d.routineIndex];if(x){editing=null;resetEditButtons();$('workName').value=x.name;$('workNotes').value='';$('workSets').value=x.sets??'';$('workReps').value=x.reps??'';$('workWeight').value=x.weight??'';$('workDuration').value=x.duration??'';if(x.rest){$('restSeconds').value=x.rest;if(!timerEnd){timerLeft=Number(x.rest);renderTimer()}};go('fitness','workName')}return}
 if(d.workCalendar){if(d.workCalendar<=today())setDate(d.workCalendar);$('workPlanDate').value=d.workCalendar;workMonth=localDate(d.workCalendar);renderWorkoutCalendar();return}
 if(d.workPlanDelete){remove('workPlans',d.workPlanDelete);return}
 if(d.workPlanLog){let p=extra().workPlans.find(x=>x.id===d.workPlanLog);if(p&&p.date<=today()){setDate(p.date);$('workName').value=p.name;go('fitness','workName')}return}
 if(d.careIdea){if(!db.care.includes(d.careIdea)){db.care.push(d.careIdea);save()}return}
 if(d.monthLoad){$('reflectionMonth').value=d.monthLoad;loadMonthly();openFeature('reflectionMonth');return}
 if(d.monthDelete){if(confirm('Remove this monthly reflection?')){extra().monthlyReflections=extra().monthlyReflections.filter(x=>x.month!==d.monthDelete);loadMonthly();save()}return}
 if(d.visionDelete){remove('vision',d.visionDelete);return}
 if(d.dashAll){let cfg=extra().dashboard;cfg.hidden=d.dashAll==='all'?[]:Object.keys(pinWidgets);if(d.dashAll==='essentials')cfg.order=[...coreDash,...Object.keys(pinWidgets)];save();return}
 if(d.dashMove){let cfg=extra().dashboard,a=cfg.order,shown=a.filter(id=>!cfg.hidden.includes(id)),i=shown.indexOf(d.dashMove),j=i+num(d.dir);if(i>=0&&j>=0&&j<shown.length){let k=a.indexOf(shown[i]),l=a.indexOf(shown[j]);[a[k],a[l]]=[a[l],a[k]];save()}return}
 if(d.localReminderDelete){remove('dailyReminders',d.localReminderDelete);return}
 if(d.localReminderEdit){let r=extra().dailyReminders.find(x=>x.id===d.localReminderEdit);if(r){reminderEditing=r.id;let hyd=r.kind==='hydration';$(hyd?'hydrationTime':'reminderTime').value=r.time;$(hyd?'hydrationTitle':'reminderTitle').value=r.title;$(hyd?'addHydrationReminder':'addDailyReminder').textContent='Update reminder';openFeature(hyd?'hydrationTime':'reminderTime')}return}
 if(b.id==='dismissReminder')$('reminderBanner').classList.add('hidden');
 }catch(err){alert(err.message||'Check your entry.')}
});
recipeDraft=[ingredientBlank()];routineDraft=[routineBlank()];renderRecipeDraft();renderRoutineDraft();recipePreview();setInterval(reminderCheck,30000);

// Quit vaping: records are private, optional and non-judgemental. No unlogged
// day is counted as vape-free, and the spend estimate uses confirmed days only.
const vape=()=>extra().quitVaping;
let vapeMonthCursor=localDate(date),editingCraving=null;
function vapeStats(asOf=date){
 const v=vape(),dayKeys=Object.keys(v.days).filter(d=>validDate(d)&&d<=asOf),eligible=dayKeys.filter(d=>!validDate(v.plan.quitDate)||d>=v.plan.quitDate),free=eligible.filter(d=>v.days[d]?.status==='Vape-free').sort(),freeSet=new Set(free);
 let cursor=freeSet.has(asOf)?asOf:shift(asOf,-1),streak=0;
 // If a day has an explicit vaping record, it ends the streak immediately.
 if(v.days[asOf]?.status==='Vaped today')cursor=null;
 while(cursor&&freeSet.has(cursor)){streak++;cursor=shift(cursor,-1)}
 let best=0,run=0,prev='';for(const d of free){run=prev&&shift(prev,1)===d?run+1:1;best=Math.max(best,run);prev=d}
 return {days:free.length,streak,best,logged:eligible.length,savings:v.plan.weeklyCost!=null&&Number.isFinite(+v.plan.weeklyCost)?free.length*num(v.plan.weeklyCost)/7:null};
}
function vapeText(x){return [esc(x.status||'Not logged'),x.sessions!=null?esc(x.sessions)+' session(s)':'',esc(x.note||'')].filter(Boolean).join(' · ')}
function vapeCravingText(x){return [esc(x.intensity),esc(x.trigger),esc(x.response||'')].filter(Boolean).join(' · ')}
function vapeReport(){let v=vape(),day=v.days[date],cravings=v.cravings.filter(x=>x.date===date),out=day?'<div class="entry"><strong>'+vapeText(day)+'</strong></div>':'';if(cravings.length)out+='<div class="entry"><strong>Cravings logged</strong>'+cravings.map(x=>'<small>'+esc(x.time||'')+' · '+vapeCravingText(x)+'</small>').join('')+'</div>';return out}
function renderVaping(){
 let v=vape(),s=vapeStats(),p=v.plan;$('vapeFreeDays').textContent=s.days;$('vapeStreak').textContent=s.streak+' day'+(s.streak===1?'':'s');$('vapeSavings').textContent=s.savings===null?'—':new Intl.NumberFormat('en-AU',{style:'currency',currency:'AUD',maximumFractionDigits:2}).format(s.savings);$('vapeLogDate').textContent=dateText(date);
 $('vapePlanLabel').textContent=validDate(p.quitDate)?(p.quitDate>date?'Quit date: '+shortDate(p.quitDate):'Since '+shortDate(p.quitDate)):'Your journey';
 $('vapeProgressMessage').textContent='Only logged vape-free days'+(validDate(p.quitDate)?' on or after your quit date':'')+' are counted. Savings are an estimate from your usual weekly spend.';
 let a=v.cravings.filter(x=>x.date===date);$('cravingList').innerHTML=a.length?a.slice().reverse().map(x=>'<div class="entry row"><div><strong>'+vapeCravingText(x)+'</strong><small>'+esc(x.time||'')+'</small></div><div class="actions"><button class="tiny soft" data-craving-edit="'+esc(x.id)+'">Edit</button><button class="tiny soft" data-craving-delete="'+esc(x.id)+'">Delete</button></div></div>').join(''):empty('No cravings logged for this day.');
 let y=vapeMonthCursor.getFullYear(),m=vapeMonthCursor.getMonth(),f=new Date(y,m,1,12),last=new Date(y,m+1,0,12);$('vapeMonth').textContent=f.toLocaleDateString('en-AU',{month:'long',year:'numeric'});
 let html=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(t=>'<div class="calendar-head">'+t+'</div>').join('');for(let i=0;i<(f.getDay()+6)%7;i++)html+='<span></span>';
 for(let i=1;i<=last.getDate();i++){let d=iso(new Date(y,m,i,12)),x=v.days[d],status=x?.status==='Vape-free'?'vape-free':x?.status==='Vaped today'?'vape-logged':'';html+='<button class="cal-day '+status+' '+(d===date?'selected':'')+'" data-vape-day="'+d+'" aria-label="'+esc(shortDate(d)+' '+(x?.status||'Not logged'))+'" '+(d>today()?'disabled':'')+'>'+i+'</button>'}$('vapeCalendar').innerHTML=html;
 let milestones=[1,3,7,14,30,60,90].map(n=>[n,s.days>=n]);$('vapeMilestones').innerHTML='<p class="muted">Recorded vape-free days · longest continuous recorded streak: '+s.best+' day(s)</p>'+milestones.map(([n,ok])=>'<div class="milestone '+(ok?'reached':'')+'"><span class="milestone-heart" aria-hidden="true">'+(ok?'♥':'♡')+'</span><strong>'+n+' vape-free day'+(n===1?'':'s')+' logged</strong></div>').join('');
}
function loadVapeForm(){let v=vape(),x=v.days[date]||{},p=v.plan;vapeMonthCursor=localDate(date);$('vapeStatus').value=x.status||'';$('vapeSessions').value=x.sessions??'';$('vapeDayNote').value=x.note||'';$('vapeDaySaved').textContent='';$('vapeQuitDate').value=p.quitDate||'';$('vapeWeeklyCost').value=p.weeklyCost??'';$('vapeReasons').value=p.reasons||'';$('vapeSupport').value=p.support||'';$('cravingResponse').value='';editingCraving=null;$('saveCraving').textContent='Log craving'}
on('saveVapePlan',()=>{let d=val('vapeQuitDate');if(d&&!validDate(d))throw Error('Choose a valid quit date.');vape().plan={quitDate:d,weeklyCost:nonnegative('vapeWeeklyCost'),reasons:val('vapeReasons'),support:val('vapeSupport')};save()});
function saveVapeDaily(quick=false){let status=quick?'Vape-free':val('vapeStatus'),sessions=quick?0:nonnegative('vapeSessions',{integer:true});if(!status)throw Error('Choose how your day went.');if(status==='Vape-free'){if(sessions>0)throw Error('Choose “Vaped today” if you recorded sessions.');sessions=0}else if(sessions===0)sessions=null;vape().days[date]={status,sessions,note:val('vapeDayNote')};$('vapeStatus').value=status;$('vapeSessions').value=sessions??'';save();$('vapeDaySaved').textContent='Check-in saved.'}
on('saveVapeDay',()=>saveVapeDaily());on('vapeFreeQuick',()=>saveVapeDaily(true));
on('removeVapeDay',()=>{if(vape().days[date]&&confirm('Remove this daily vaping record?')){delete vape().days[date];loadVapeForm();save()}});
on('saveCraving',()=>{let data={intensity:val('cravingIntensity'),trigger:val('cravingTrigger'),response:val('cravingResponse')},old=vape().cravings.find(x=>x.id===editingCraving);if(old)Object.assign(old,data);else vape().cravings.push({id:uid(),date,time:timestamp(),...data});editingCraving=null;$('saveCraving').textContent='Log craving';reset(['cravingResponse']);save()});
on('vapePrevMonth',()=>{vapeMonthCursor=new Date(vapeMonthCursor.getFullYear(),vapeMonthCursor.getMonth()-1,1,12);renderVaping()});on('vapeNextMonth',()=>{vapeMonthCursor=new Date(vapeMonthCursor.getFullYear(),vapeMonthCursor.getMonth()+1,1,12);renderVaping()});
document.addEventListener('click',e=>{let b=e.target.closest('button');if(!b||b.disabled)return;if(b.dataset.vapeDay){if(setDate(b.dataset.vapeDay))go('vaping','vapeStatus')}if(b.dataset.cravingEdit){let x=vape().cravings.find(x=>x.id===b.dataset.cravingEdit);if(x){editingCraving=x.id;$('cravingIntensity').value=x.intensity;$('cravingTrigger').value=x.trigger;$('cravingResponse').value=x.response||'';$('saveCraving').textContent='Update craving';go('vaping','cravingIntensity')}}if(b.dataset.cravingDelete&&confirm('Delete this craving log?')){vape().cravings=vape().cravings.filter(x=>x.id!==b.dataset.cravingDelete);save()}});
$('vapeSupportIdeas').innerHTML=[['Pause and notice','Take a moment to check what triggered the urge. Choose a different activity if you can.'],['Change the routine','Try a different setting or an activity that fits your day.'],['Reach out','Message someone you trust, or contact a trained quit counsellor.'],['Be kind to yourself','Write down what helped or what you want to try next, without judging yourself.']].map(([t,n])=>'<div><strong>'+esc(t)+'</strong>'+esc(n)+'</div>').join('');

// First-run setup: maintain a single database and one active date.
$('programChoice').innerHTML=Object.keys(programs).map(p=>'<option>'+esc(p)+'</option>').join('');
// Connect labels on the original fields to their inputs for accessibility.
$$('.field').forEach(f=>{let label=f.querySelector('label'),input=f.querySelector('input,textarea,select');if(label&&input&&input.id&&!label.htmlFor)label.htmlFor=input.id});
setProfileFields();loadBariPlan();clearDrafts();loadDailyForms();currentPage=db.layout==='hub'?'hub':'home';
persist();render();reminderCheck();
if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>{});
})();
