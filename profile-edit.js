/* DuoSpark profile editing and temporary city.
 * - Edit details: each person edits their own profile.
 * - Temporary city: "I'm in Bengaluru until 28 Jan". While it is active the
 *   couple's cities, together/apart status and date picks follow it. It ends by
 *   itself after the last day, and home details are never changed.
 * Trips live in couple_data.experienceHub.members[userId].trip.
 */
(function(){
'use strict';
var PE=window.DSProfile={editing:false,tripOpen:false};
function $(id){return document.getElementById(id);}
function me(){return typeof curUser==='function'?curUser():null;}
function val(id){var e=$(id);return e?String(e.value||'').trim():'';}
function dayStr(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function nice(s){var d=new Date(s+'T00:00:00');return isNaN(d)?s:d.toLocaleDateString('en-IN',{day:'numeric',month:'short',year:d.getFullYear()===new Date().getFullYear()?undefined:'numeric'});}
function opts(list,sel){return list.map(function(o){return '<option value="'+he(o[0])+'" '+(o[0]===(sel||'')?'selected':'')+'>'+he(o[1])+'</option>';}).join('');}
function field(label,html,help){return '<label class="pe-f"><span>'+label+'</span>'+html+(help?'<small>'+help+'</small>':'')+'</label>';}

/* Country, state and city. City is a text box with suggestions, so small towns work too. */
function cityList(country,state){var s=DS_CITIES[country],l=Array.isArray(s)?s:(s?(state&&s[state]?s[state]:Object.values(s).reduce(function(a,b){return a.concat(b);},[])):[]);return Array.from(new Set(l)).sort();}
function stateField(id,country,state){var l=(DS_GEO[country]||DS_GEO.Other).states||[];return l.length?'<select id="'+id+'-state" onchange="DSProfile.placeChanged(\''+id+'\')">'+opts([['','Select state / province']].concat(l.map(function(x){return [x,x];})),state)+'</select>':'<input id="'+id+'-state" maxlength="80" value="'+he(state||'')+'" placeholder="State / region">';}
function cityOptions(country,state){return cityList(country,state).map(function(x){return '<option value="'+he(x)+'">';}).join('');}
function place(id,p){var c=p.country&&DS_GEO[p.country]?p.country:'India';return field('Country','<select id="'+id+'-country" onchange="DSProfile.placeChanged(\''+id+'\',true)">'+geoOptions(c)+'</select>')+field('State / Province','<span id="'+id+'-sw">'+stateField(id,c,p.state)+'</span>')+field('City','<input id="'+id+'-city" list="'+id+'-cities" maxlength="80" autocomplete="off" value="'+he(p.city||'')+'" placeholder="Start typing your city"><datalist id="'+id+'-cities">'+cityOptions(c,p.state)+'</datalist>');}
PE.placeChanged=function(id,newCountry){var c=val(id+'-country');if(newCountry){$(id+'-sw').innerHTML=stateField(id,c,'');}$(id+'-city').value='';$(id+'-cities').innerHTML=cityOptions(c,val(id+'-state'));var code=$('pe-code');if(id==='pe'&&newCountry&&code)code.textContent=(DS_GEO[c]||DS_GEO.Other).code;};
function readPlace(id){return {country:val(id+'-country'),state:val(id+'-state'),city:val(id+'-city')};}

/* ---- Edit details ---- */
var INTERESTS=['Cooking together','Crafts & DIY','Movies & shows','Deep conversations','Walks & outdoors','Board games','Travel','New restaurants','Music','Reading together','Working out','Photography'];
var LANGS=['English','Hindi','Tamil','Telugu','Bengali','Marathi','Punjabi','Gujarati','Kannada','Malayalam'];
var LOVE=[['words','Words of affirmation'],['time','Quality time'],['touch','Physical touch'],['gifts','Gifts'],['acts','Acts of service']];
function chips(name,list,sel){sel=sel||[];return '<div class="chip-grid pe-chips" id="pe-'+name+'">'+list.concat(sel.filter(function(x){return list.indexOf(x)<0;})).map(function(o){return '<button type="button" class="chip '+(sel.indexOf(o)>=0?'sel':'')+'" aria-pressed="'+(sel.indexOf(o)>=0)+'" data-v="'+he(o)+'" onclick="var s=this.classList.toggle(\'sel\');this.setAttribute(\'aria-pressed\',s)">'+he(o)+'</button>';}).join('')+'</div>';}
function picked(name){return [].map.call(document.querySelectorAll('#pe-'+name+' .chip.sel'),function(b){return b.dataset.v;});}
PE.edit=function(){
  var u=me();if(!u)return;PE.editing=true;var sp=u.sparkProfile||{},ctry=u.country||u.phoneCountry||'India',c=coupleOf(u),p=partnerOf(u);
  $('asc-profile').innerHTML='<h1 class="pg-title">Edit your details</h1><div class="pg-sub">Changes apply everywhere in DuoSpark, including your date picks.</div>'+
  '<section class="pe-card"><h3>About you</h3><div class="pe-grid">'+field('Name','<input id="pe-name" maxlength="60" value="'+he(u.name)+'">')+field('Age','<input id="pe-age" type="number" min="18" max="100" value="'+he(u.age)+'">')+field('Gender','<select id="pe-gender">'+opts([['','Prefer not to say'],['female','Female'],['male','Male'],['non-binary','Non-binary'],['other','Other']],u.gender)+'</select>')+field('Phone / WhatsApp','<span class="pe-phone"><b id="pe-code">'+he((DS_GEO[ctry]||DS_GEO.Other).code)+'</b><input id="pe-phone" type="tel" inputmode="numeric" value="'+he(u.phone||'')+'"></span>','Leave it as it is if it has not changed.')+'</div><p class="pe-note">Your email is '+he(u.email||'not set')+' and is used to sign in, so it cannot be changed here.</p></section>'+
  '<section class="pe-card"><h3>Your home city</h3><div class="pe-grid">'+place('pe',{country:ctry,state:u.state,city:u.city})+'</div><p class="pe-note">Only away for a few weeks? Keep this as it is and set a temporary city on your Profile instead.</p></section>'+
  '<section class="pe-card"><h3>Your relationship</h3><div class="pe-grid">'+field('Couple type','<select id="pe-mode">'+opts([['newly-dating','Newly dating'],['long-distance','Long-distance'],['engaged','Engaged but apart'],['living-together','Living together']],u.mode)+'</select>',c?'This also changes it for '+he(p?p.name:'your partner')+'.':'')+field('Together for','<select id="pe-duration">'+opts([['less-6m','Less than 6 months'],['6m-2y','6 months to 2 years'],['2y-5y','2 to 5 years'],['5y+','More than 5 years']],sp.duration)+'</select>')+'</div></section>'+
  '<section class="pe-card"><h3>What you like</h3><div class="pe-lb">Interests</div>'+chips('interests',INTERESTS,sp.interests)+'<div class="pe-lb">Languages</div>'+chips('languages',LANGS,sp.languages)+'<div class="pe-grid">'+field('Your love language','<select id="pe-love">'+opts(LOVE,sp.loveLang)+'</select>')+field('Food','<select id="pe-diet">'+opts([['veg','Vegetarian (both)'],['vegan','Vegan (both)'],['non-veg','Non-vegetarian (both)'],['mix','Mix: one of us eats meat'],['jain','Jain-friendly'],['halal','Halal']],sp.diet)+'</select>')+field('Allergies or dislikes','<input id="pe-allergies" maxlength="200" value="'+he(sp.allergies)+'" placeholder="Optional">')+field('Budget per date','<select id="pe-budget">'+opts([['free','Mostly free'],['low','Up to ₹500'],['mid','₹500 to ₹1500'],['high','₹1500 to ₹3000'],['premium','Over ₹3000']],sp.budget)+'</select>')+field('Usually free','<select id="pe-free">'+opts([['weekends','Mostly weekends'],['weeknights','Weeknights'],['weekend-mornings','Weekend mornings'],['late-nights','Late nights'],['flexible','Flexible']],sp.freeTime)+'</select>')+field('What is missing in your dates','<select id="pe-missing">'+opts([['novelty','Novelty'],['time','Quality time'],['effort','Effort'],['depth','Depth'],['play','Playfulness'],['romance','Romance']],sp.missing)+'</select>')+'</div></section>'+
  '<div class="pe-acts"><button class="btn btn-coral" id="pe-save" onclick="DSProfile.save()">Save changes</button><button class="btn btn-paper" onclick="DSProfile.cancel()">Cancel</button></div>';
  window.scrollTo(0,0);
};
PE.cancel=function(){PE.editing=false;renderProfile();window.scrollTo(0,0);};
PE.save=async function(){
  var u=me();if(!u)return;var pl=readPlace('pe'),age=parseInt(val('pe-age'),10),phone=val('pe-phone'),name=val('pe-name');
  if(!name)return showToast('Please enter your name');
  if(!age||age<18||age>100)return showToast('Please enter a valid age (18+)');
  if(!pl.city)return showToast('Please enter your city');
  var phoneChanged=phoneDigits(phone)!==phoneDigits(u.phone)||pl.country!==(u.country||u.phoneCountry||'India');
  if(phone&&phoneChanged&&phoneDigits(phone)!==phoneDigits(u.phone)&&!validatePhone(pl.country,phone))return showToast('Please enter a valid '+pl.country+' phone number');
  var btn=$('pe-save');if(btn){btn.disabled=true;btn.textContent='Saving…';}
  var next=Object.assign({},u,{name:name,age:age,gender:val('pe-gender'),country:pl.country,state:pl.state,city:pl.city,mode:val('pe-mode')});
  if(phoneDigits(phone)!==phoneDigits(u.phone)){var code=(DS_GEO[pl.country]||DS_GEO.Other).code;next.phone=phone;next.phoneCountry=pl.country;next.phoneCode=code;next.whatsapp=phone?code+' '+phoneDigits(phone):'';}
  next.sparkProfile=Object.assign({},u.sparkProfile,{duration:val('pe-duration'),interests:picked('interests'),languages:picked('languages'),loveLang:val('pe-love'),diet:val('pe-diet'),allergies:val('pe-allergies'),budget:val('pe-budget'),freeTime:val('pe-free'),missing:val('pe-missing')});
  try{
    if(u.coupleId&&next.mode!==u.mode)await persistCoupleLatest(u.coupleId,function(c){c.experienceHub=c.experienceHub||{};c.experienceHub.coupleMode=next.mode;delete c.aiDeck;});
    await saveRemoteUser(next);APP_DATA.users[u.id]=next;
    PE.editing=false;renderApp();goScreen('profile');showToast('Your details are saved');ping();
  }catch(e){console.warn('Profile save failed',e);showToast('Could not save. Please try again.');if(btn){btn.disabled=false;btn.textContent='Save changes';}}
};
function ping(){if(window.DSP&&typeof DSP.send==='function')try{DSP.send({t:'cl-refresh'});}catch(e){}}
/* The couple type is shared: if a partner changed it, bring this profile in line. */
var aligning=false;
async function alignMode(){var u=me(),c=u&&coupleOf(u),m=c&&c.experienceHub&&c.experienceHub.coupleMode;if(!m||m===u.mode||aligning)return;aligning=true;try{var n=Object.assign({},u,{mode:m});await saveRemoteUser(n);u.mode=m;}catch(e){console.warn('Could not update couple type',e);}finally{aligning=false;}}

/* ---- Temporary city ---- */
function trips(u){var c=coupleOf(u),m=c&&c.experienceHub&&c.experienceHub.members||{};return [u,partnerOf(u)].filter(Boolean).map(function(x){var t=m[x.id]&&m[x.id].trip;return t&&t.city&&t.until>=dayStr(new Date())?{who:x,mine:x.id===u.id,trip:t,active:t.from<=dayStr(new Date())}:null;}).filter(Boolean);}
function sameTrip(a){return a.length===2&&a[0].trip.city.toLowerCase()===a[1].trip.city.toLowerCase()&&a[0].trip.from===a[1].trip.from&&a[0].trip.until===a[1].trip.until;}
function tripLine(u){var a=trips(u);if(!a.length)return '';
  var say=function(who,verb,t){return who+' '+verb+' in <b>'+he(t.trip.city)+'</b> '+(t.active?'until ':'from '+he(nice(t.trip.from))+' to ')+he(nice(t.trip.until));};
  if(sameTrip(a))return say(a[0].active?'You’re both':'You’ll both be','',a[0]).replace('  ',' ');
  return a.map(function(t){return say(t.mine?(t.active?'You’re':'You’ll be'):he(t.who.name)+(t.active?' is':' will be'),'',t).replace('  ',' ');}).join('<br>');}
function statusLine(u){var a=trips(u);if(!a.some(function(t){return t.active;}))return a.length?'Your date picks change when the dates start.':'';return dsSituation(u).status==='apart'?'You’re apart for now, so your date picks suit two cities.':'You’re in the same city, so your date picks suit going out together.';}
function tripCard(u){
  var c=coupleOf(u),has=trips(u).length;
  if(!c)return '<section class="pe-card pe-trip"><h3>Going away for a while?</h3><p>Once your partner joins, you can set a temporary city here.</p></section>';
  if(PE.tripOpen)return tripForm(u);
  return '<section class="pe-card pe-trip"><h3>'+(has?'Temporary city':'Going away for a while?')+'</h3>'+(has?'<p>'+tripLine(u)+'</p><p class="pe-note">'+statusLine(u)+'</p>':'<p>Living together but apart for a month? Travelling together? Set a temporary city and DuoSpark adjusts your dates, then switches back by itself.</p>')+'<div class="pe-acts"><button class="btn btn-coral" onclick="DSProfile.openTrip()">'+(has?'Change':'Set a temporary city')+'</button>'+(has?'<button class="btn btn-paper" onclick="DSProfile.endTrip()">'+(trips(u).some(function(t){return t.active;})?'We’re back home':'Cancel this trip')+'</button>':'')+'</div></section>';
}
function tripForm(u){
  var a=trips(u),p=partnerOf(u),t=(a[0]||{}).trip||{},who=sameTrip(a)?'both':a.length&&!a[0].mine?'partner':'me',td=dayStr(new Date());
  return '<section class="pe-card pe-trip"><h3>Set a temporary city</h3><div class="pe-grid">'+field('Who is away?','<select id="pt-who">'+opts([['me','Just me'],['partner','Just '+(p?p.name:'my partner')],['both','Both of us, together']],who)+'</select>')+place('pt',{country:t.country||u.country||'India',state:t.state,city:t.city})+field('From','<input id="pt-from" type="date" value="'+he(t.from||td)+'">')+field('Last day away','<input id="pt-until" type="date" min="'+td+'" value="'+he(t.until||'')+'">')+'</div><div class="pe-quick"><span>How long?</span>'+[['1 week',7,0],['2 weeks',14,0],['1 month',0,1],['3 months',0,3]].map(function(q){return '<button type="button" class="chip" onclick="DSProfile.quick('+q[1]+','+q[2]+')">'+q[0]+'</button>';}).join('')+'</div><div class="pe-acts"><button class="btn btn-coral" id="pt-save" onclick="DSProfile.saveTrip()">Save</button><button class="btn btn-paper" onclick="DSProfile.closeTrip()">Cancel</button></div><p class="pe-note">You both see this. Your home city stays the same, and no GPS is used.</p></section>';
}
PE.quick=function(days,months){var f=val('pt-from')||dayStr(new Date()),d=new Date(f+'T00:00:00'),day=d.getDate();if(months){d.setDate(1);d.setMonth(d.getMonth()+months);d.setDate(Math.min(day,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));}else d.setDate(day+days);$('pt-until').value=dayStr(d);};
PE.openTrip=function(){PE.tripOpen=true;PE.editing=false;if(!$('asc-profile').classList.contains('active'))goScreen('profile',true);PE.tripOpen=true;renderProfile(true);var e=document.querySelector('.pe-trip');if(e)e.scrollIntoView({block:'center'});};
PE.closeTrip=function(){PE.tripOpen=false;renderProfile();};
async function writeTrips(fn,msg){
  var u=me();if(!u||!u.coupleId)return false;
  try{await persistCoupleLatest(u.coupleId,function(c){c.experienceHub=c.experienceHub||{};var h=c.experienceHub;h.members=h.members||{};fn(h.members);});PE.tripOpen=false;renderApp();goScreen('profile');showToast(msg);ping();return true;}
  catch(e){console.warn('Trip save failed',e);showToast('Could not save. Please try again.');return false;}
}
PE.saveTrip=async function(){
  var u=me(),p=partnerOf(u),pl=readPlace('pt'),from=val('pt-from'),until=val('pt-until'),who=val('pt-who');
  if(!pl.city)return showToast('Please enter the city');
  if(!from||!until)return showToast('Please choose both dates');
  if(until<from)return showToast('The last day must be after the first day');
  if(until<dayStr(new Date()))return showToast('That last day has already passed');
  var btn=$('pt-save');if(btn){btn.disabled=true;btn.textContent='Saving…';}
  var ids={me:[u.id],partner:p?[p.id]:[],both:[u.id].concat(p?[p.id]:[])}[who]||[],all=[u.id].concat(p?[p.id]:[]);
  var ok=await writeTrips(function(m){all.forEach(function(k){m[k]=m[k]||{};if(ids.indexOf(k)>=0)m[k].trip={city:pl.city,state:pl.state,country:pl.country,from:from,until:until,setBy:u.id};else if(who==='both'||sameTrip(trips(u)))delete m[k].trip;});},'Temporary city saved');
  if(!ok&&btn){btn.disabled=false;btn.textContent='Save';}
};
PE.endTrip=function(){return writeTrips(function(m){Object.keys(m).forEach(function(k){delete m[k].trip;});},'Your home city is on.');};

/* ---- Hook into the existing screens ---- */
var baseProfile=window.renderProfile;
window.renderProfile=function(force){
  if(!force&&((PE.editing&&$('pe-save'))||(PE.tripOpen&&$('pt-save'))))return; // do not wipe a half-filled form during background sync
  baseProfile();var u=me(),el=$('asc-profile'),grid=el&&el.querySelector('.prof-grid');if(!u||!grid)return;
  grid.insertAdjacentHTML('beforebegin','<div class="pe-acts pe-top"><button class="btn btn-coral" onclick="DSProfile.edit()"><i class="ti ti-pencil"></i> Edit details</button></div>'+tripCard(u));
};
var baseHome=window.renderHome;
window.renderHome=function(){baseHome.apply(this,arguments);var u=me(),l=u&&tripLine(u),row=document.querySelector('#asc-home .stats-row');if(l&&row)row.insertAdjacentHTML('beforebegin','<div class="pe-banner"><i class="ti ti-map-pin"></i><div>'+l+'<small>'+statusLine(u)+'</small></div><button class="btn btn-paper" onclick="DSProfile.openTrip()">Change</button></div>');};
var baseGo=window.goScreen;
window.goScreen=function(s){if(!arguments[1]){PE.editing=false;PE.tripOpen=false;}return baseGo.call(this,s);};
var baseApp=window.renderApp;
window.renderApp=function(){var r=baseApp.apply(this,arguments);alignMode().then(function(){},function(){});return r;};
var st=document.createElement('style');st.textContent='.pe-card{background:#fff;border:1.5px solid var(--ls);border-radius:18px;padding:18px;margin:0 0 14px}.pe-card h3{font:500 21px Fraunces,serif;margin:0 0 10px}.pe-card p{font-size:14px;color:var(--inks);line-height:1.55;margin:0 0 6px}.pe-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px}.pe-f{display:block;font-size:12px;color:var(--inkm)}.pe-f>span:first-child{display:block;margin-bottom:5px}.pe-f input,.pe-f select{width:100%;font:16px Geist,sans-serif;color:var(--ink);background:var(--paper);border:1.5px solid var(--ls);border-radius:10px;padding:10px 11px;box-sizing:border-box}.pe-f small{display:block;margin-top:4px}.pe-phone{display:flex;align-items:center;gap:8px}.pe-phone b{color:var(--ink);font-size:15px}.pe-note{font-size:12.5px!important;color:var(--inkm)!important;margin-top:10px!important}.pe-lb{font-size:12px;color:var(--inkm);margin:4px 0 7px}.pe-chips{margin-bottom:14px}.pe-chips .chip,.pe-quick .chip{font-family:inherit}.pe-acts{display:flex;gap:9px;flex-wrap:wrap;margin-top:12px}.pe-top{margin:0 0 14px}.pe-quick{display:flex;gap:7px;flex-wrap:wrap;align-items:center;margin-top:12px;font-size:12px;color:var(--inkm)}.pe-banner{display:flex;align-items:center;gap:12px;background:var(--corals);border-radius:16px;padding:12px 14px;margin:0 0 14px;font-size:14px}.pe-banner>i{font-size:21px;color:var(--coral)}.pe-banner>div{flex:1;min-width:0}.pe-banner small{display:block;color:var(--inks);margin-top:2px;font-size:12.5px}';document.head.appendChild(st);
})();
