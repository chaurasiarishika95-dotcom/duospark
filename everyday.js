/* DuoSpark Everyday Together: meals, groceries, weekend, do something now, goals.
 * Each part works from the couple's own profile and feeds the others:
 * a dish both partners like is planned, its ingredients join the grocery list,
 * and it can be turned into a Date Room date.
 * Data: couple_data.experienceHub.everyday
 *   week{date:{dish,cook,done}} votes{dish:{userId:1}} groceries[] weekendPlan{} now{} nowLog[] goals2[]
 */
(function(){
'use strict';
var EV=window.DSEveryday={tab:'meals',skip:0,mins:30,mood:'any'};
function D(name,min,type,ing,opt){return Object.assign({name:name,min:min,type:type,ing:ing.split(',').map(function(x){return x.trim();})},opt||{});}
/* type: vegan < veg < egg < nonveg. jain:1 = no onion, garlic or root vegetables. halal:0 = not suitable unless meat is halal */
var DISH={
rajma:D('Rajma chawal',50,'vegan','Rajma,Rice,Onion,Tomato,Ginger garlic paste'),
chole:D('Chole with jeera rice',50,'vegan','Chickpeas,Rice,Onion,Tomato,Cumin'),
poha:D('Kanda poha',20,'vegan','Poha,Onion,Peanuts,Lemon,Green chilli'),
khichdi:D('Moong dal khichdi',30,'veg','Rice,Moong dal,Ghee,Cumin,Curd',{jain:1}),
paneerb:D('Paneer butter masala',40,'veg','Paneer,Tomato,Onion,Butter,Cream,Cashew'),
paneert:D('Paneer tikka wraps',30,'veg','Paneer,Curd,Capsicum,Onion,Roti'),
pjain:D('Tomato paneer curry',30,'veg','Paneer,Tomato,Cream,Cashew,Cumin',{jain:1}),
dosa:D('Masala dosa',35,'vegan','Dosa batter,Potato,Onion,Mustard seeds,Curry leaves'),
idli:D('Idli with coconut chutney',25,'vegan','Idli batter,Coconut,Roasted chana dal,Curry leaves',{jain:1}),
pav:D('Pav bhaji',40,'veg','Pav,Potato,Peas,Tomato,Onion,Butter,Pav bhaji masala'),
momo:D('Veg momos',60,'vegan','Maida,Cabbage,Carrot,Spring onion,Soy sauce'),
pasta:D('Creamy tomato pasta',25,'veg','Pasta,Tomato,Garlic,Cream,Cheese,Basil'),
aglio:D('Garlic chilli pasta',20,'vegan','Pasta,Garlic,Olive oil,Chilli flakes,Parsley'),
hakka:D('Veg hakka noodles',25,'vegan','Noodles,Cabbage,Carrot,Capsicum,Soy sauce,Garlic'),
frice:D('Veg fried rice',25,'vegan','Rice,Carrot,Beans,Capsicum,Soy sauce,Garlic'),
tacos:D('Bean tacos',30,'veg','Taco shells,Rajma,Onion,Tomato,Cheese,Lettuce'),
pizza:D('Tawa pizza',35,'veg','Pizza base,Cheese,Capsicum,Onion,Pizza sauce'),
upma:D('Vegetable upma',20,'vegan','Rava,Beans,Peas,Mustard seeds,Curry leaves,Lemon',{jain:1}),
thai:D('Thai green curry',35,'vegan','Coconut milk,Green curry paste,Rice,Capsicum,Baby corn,Basil'),
tofu:D('Chilli tofu',25,'vegan','Tofu,Capsicum,Onion,Soy sauce,Garlic,Cornflour'),
dhokla:D('Khaman dhokla',30,'vegan','Besan,Mustard seeds,Curry leaves,Lemon,Green chilli',{jain:1}),
dalfry:D('Dal fry with rice',30,'veg','Toor dal,Rice,Onion,Tomato,Garlic,Ghee'),
paratha:D('Paneer paratha',35,'veg','Atta,Paneer,Coriander,Curd,Butter',{jain:1}),
soup:D('Tomato soup and grilled cheese',25,'veg','Tomato,Bread,Cheese,Butter,Basil',{jain:1}),
bhurji:D('Egg bhurji and pav',15,'egg','Eggs,Onion,Tomato,Pav,Green chilli'),
omelette:D('Loaded omelettes and toast',15,'egg','Eggs,Bread,Capsicum,Onion,Cheese'),
eggcurry:D('Egg curry and rice',35,'egg','Eggs,Onion,Tomato,Rice,Ginger garlic paste'),
butterch:D('Butter chicken',50,'nonveg','Chicken,Tomato,Butter,Cream,Curd,Ginger garlic paste'),
biryani:D('Chicken biryani',70,'nonveg','Chicken,Basmati rice,Curd,Onion,Biryani masala,Mint'),
fish:D('Fish curry and rice',40,'nonveg','Fish,Coconut milk,Rice,Tomato,Curry leaves'),
keema:D('Keema pav',40,'nonveg','Minced chicken,Onion,Tomato,Pav,Garam masala'),
chroll:D('Chicken kathi rolls',35,'nonveg','Chicken,Roti,Onion,Capsicum,Curd,Lemon')};
var AISLE=[['Vegetables & fruit',/onion|tomato|potato|capsicum|carrot|cabbage|peas|beans|corn|lettuce|coriander|mint|basil|parsley|lemon|ginger|garlic(?! paste)|chilli(?! flakes)|coconut(?! milk)|curry leaves|spinach|palak|banana|apple|fruit|mango|cucumber|mushroom|broccoli|vegetable/i],['Dairy & eggs',/milk(?!.*coconut)|paneer|curd|butter|cream|cheese|ghee|egg|yog/i],['Meat, fish & tofu',/chicken|mutton|fish|prawn|minced|tofu|meat/i],['Bread & batter',/pav|bread|roti|batter|pizza base|taco|bun|croissant/i],['Home & cleaning',/soap|detergent|tissue|cleaner|bin bag|garbage|shampoo|toothpaste|dishwash|sponge|foil|bulb|battery|toilet/i]];
function aisle(t){if(/coconut milk|paste|sauce/i.test(t))return 'Pantry';for(var i=0;i<AISLE.length;i++)if(AISLE[i][1].test(t))return AISLE[i][0];return 'Pantry';}
var AVOID={nut:/peanut|cashew|almond|walnut|pista/i,dairy:/milk(?!.*coconut)|paneer|curd|butter|cream|cheese|ghee/i,lactose:/paneer|curd|butter|cream|cheese|ghee/i,milk:/paneer|curd|butter|cream|cheese|ghee/i,gluten:/maida|atta|pasta|noodle|bread|pav|roti|rava|pizza base|soy sauce/i,wheat:/maida|atta|pasta|noodle|bread|pav|roti|rava|pizza base|soy sauce/i,egg:/egg|noodle|pasta/i,soy:/tofu|soy/i,soya:/tofu|soy/i,seafood:/fish|prawn/i,shellfish:/prawn/i,sesame:/sesame/i};
var NOW=[
['Cook-off with what is in the fridge','You have only what you already own. Loser washes up.',30,'playful'],['Ten-minute tidy race','One room each, one playlist, loudest song wins.',10,'active'],['Dance to three songs','Take turns picking. No sitting out.',10,'active'],['Tea on the balcony, phones inside','Tell each other the best and worst bit of today.',10,'calm'],['Teach me something','Ten minutes each. Anything counts, even a card trick.',30,'playful'],['Walk around the block','Swap one thing you are looking forward to.',30,'active'],['Draw each other','Two minutes per portrait. Keep the worst one on the fridge.',10,'playful'],['Look through old photos','Pick one each and tell the story behind it.',30,'calm'],['Shoulder massage swap','Five minutes each. Set a timer so it is fair.',10,'calm'],['Two truths and a lie','Childhood edition.',10,'playful'],['Plan a pretend trip','₹50,000, five days. Agree on one place.',30,'playful'],['Stretch together','Follow each other’s moves, slow and quiet.',10,'calm'],['Build a couch fort','Then watch one episode inside it.',60,'playful'],['Blind taste test','Five things from the kitchen, one blindfold.',30,'playful'],['Evening walk and ice cream','Whoever suggests the flavour does not pay.',60,'active'],['Read aloud','One chapter or one long article each.',30,'calm'],['Rearrange one corner','A shelf, a desk, a wall. Make it yours.',60,'active'],['Make a two-person playlist','Ten songs, one after the other.',30,'calm'],['Badminton or catch downstairs','First to eleven.',60,'active'],['Candlelight dinner, leftovers allowed','Lights off, proper plates.',60,'calm']];
var GOALS=[['Cook at home',3,'times','ti-tools-kitchen-2'],['Walk together',4,'walks','ti-walk'],['Dinner without phones',5,'dinners','ti-device-mobile-off'],['Work out together',3,'workouts','ti-barbell'],['Go to bed at the same time',4,'nights','ti-moon'],['No food delivery',5,'days','ti-paper-bag']];
var REWARDS=['Breakfast in bed','Movie of your choice','A dinner out','A day trip','No chores for a day'];
function sid(x){return String(x).replace(/\W/g,'');}
function $(i){return document.getElementById(i);}
function me(){return curUser();}
function pal(){return partnerOf(me());}
function cp(){return coupleOf(me());}
function key(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function plus(n,from){var d=from?new Date(from+'T00:00:00'):new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()+n);return d;}
function monday(){var d=new Date(),w=(d.getDay()+6)%7;return key(plus(-w));}
function nid(){return 'e'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);}
function nameOf(id){var u=me();return id===u.id?'You':(pal()&&pal().id===id?pal().name:'');}
function fix(e){e=e||{};['groceries','meals','weekend','goals','nowLog','goals2'].forEach(function(k){if(!Array.isArray(e[k]))e[k]=[];});e.week=e.week||{};e.votes=e.votes||{};return e;}
function data(){var c=cp();return fix(c&&c.experienceHub&&c.experienceHub.everyday);}
function save(fn,msg){return CoupleLife.write(function(x){x.everyday=fix(x.everyday);fn(x.everyday,x);},true).then(function(ok){if(ok){CoupleLife.refresh();if(msg)showToast(msg);}return ok;});}
function card(html,cls){return '<section class="cl-card '+(cls||'')+'">'+html+'</section>';}
function btn(t,js,c){return '<button class="btn '+(c||'btn-paper')+'" onclick="'+js+'">'+t+'</button>';}

/* ---------- Meals ---------- */
function avoidWords(){return [me(),pal()].filter(Boolean).map(function(u){return (u.sparkProfile||{}).allergies||'';}).join(',').toLowerCase().split(/[,;/&]| and /).map(function(w){return w.replace(/\b(allergy|allergic to|allergies|no|to)\b/g,'').trim().replace(/s$/,'');}).filter(function(w){return w.length>2&&w!=='none';});}
function dishes(){
  var rank={vegan:0,veg:1,egg:2,nonveg:3},max=3,jain=false,halal=false;
  [me(),pal()].filter(Boolean).forEach(function(u){var d=(u.sparkProfile||{}).diet;if(d==='jain'){jain=true;max=Math.min(max,1);}if(d==='vegan')max=0;if(d==='veg')max=Math.min(max,1);if(d==='halal')halal=true;});
  var words=avoidWords();
  return Object.keys(DISH).filter(function(k){var d=DISH[k];if(rank[d.type]>max||jain&&!d.jain)return false;var all=d.name+','+d.ing.join(',');return !words.some(function(w){return all.toLowerCase().indexOf(w)>=0||AVOID[w]&&AVOID[w].test(all);});}).map(function(k){return Object.assign({key:k,halal:halal&&DISH[k].type==='nonveg'},DISH[k]);});
}
function week(e){var a=[];for(var i=0;i<7;i++){var k=key(plus(i));a.push({k:k,d:plus(i),m:e.week[k]});}return a;}
function ideas(e){
  var used=week(e).map(function(x){return x.m&&x.m.dish;}),last={},l=dishes().filter(function(d){return used.indexOf(d.key)<0;});
  Object.keys(e.week).forEach(function(k){last[e.week[k].dish]=k;});
  var p=pal(),wk=new Date().getDay(),busy=wk>0&&wk<6,seed=Number(monday().replace(/-/g,''));
  l.forEach(function(d,i){var v=e.votes[d.key]||{};d.v=v;d.s=(p&&v[p.id]?100:0)+(last[d.key]?-20:0)+(busy&&d.min<=30?6:0)+((seed*(i+7))%17);if(v[me().id])d.s-=60;});
  l.sort(function(a,b){return b.s-a.s;});return l;
}
function nextCook(e){var c=cp(),n={};n[c.member1]=0;n[c.member2]=0;var from=key(plus(-14));Object.keys(e.week).forEach(function(k){var m=e.week[k];if(k>=from&&n[m.cook]!==undefined)n[m.cook]++;});return n[c.member1]<=n[c.member2]?c.member1:c.member2;}
function freeDay(e){var w=week(e).find(function(x){return !x.m;});return w&&w.k;}
function addIng(e,dish){var d=DISH[dish];d.ing.forEach(function(t){var g=e.groceries.find(function(q){return q.text.toLowerCase()===t.toLowerCase()&&!q.done;});if(g){g.dishes=g.dishes||[];if(g.dishes.indexOf(dish)<0)g.dishes.push(dish);}else e.groceries.push({id:nid(),text:t,done:false,dishes:[dish],addedBy:me().id,createdAt:new Date().toISOString()});});}
function dropIng(e,dish){if(week(e).some(function(x){return x.m&&x.m.dish===dish&&!x.m.done;}))return;e.groceries=e.groceries.filter(function(g){if(!g.dishes||g.done)return true;g.dishes=g.dishes.filter(function(x){return x!==dish;});return g.dishes.length||g.own;});}
function plan(e,dish,day){e.week[day]={dish:dish,cook:nextCook(e),done:false};delete e.votes[dish];addIng(e,dish);}
EV.like=function(k){
  var u=me(),p=pal(),hit='';
  save(function(e){hit='';e.votes[k]=e.votes[k]||{};if(e.votes[k][u.id]){delete e.votes[k][u.id];return;}e.votes[k][u.id]=1;if(p&&e.votes[k][p.id]){var d=freeDay(e);if(d){plan(e,k,d);hit=d;}}}).then(function(ok){if(ok&&hit)showToast('You both want '+DISH[k].name+'! Planned for '+dayName(hit)+'.');});
};
EV.planOn=function(k,day){if(!day)return;save(function(e){var old=e.week[day];plan(e,k,day);if(old&&old.dish!==k)dropIng(e,old.dish);},DISH[k].name+' planned. Ingredients are on your list.');};
EV.unplan=function(day){save(function(e){var m=e.week[day];if(!m)return;delete e.week[day];dropIng(e,m.dish);});};
EV.swapCook=function(day){save(function(e){var c=cp(),m=e.week[day];if(m)m.cook=m.cook===c.member1?c.member2:c.member1;});};
EV.cooked=function(day){save(function(e){var m=e.week[day];if(!m)return;m.done=!m.done;var g=e.goals2.find(function(q){return q.name==='Cook at home';});if(g&&m.done)tick(g,day);},'Logged. Hope it was good!');};
EV.more=function(){EV.skip+=3;CoupleLife.refresh();};
EV.makeDate=function(day){
  var m=data().week[day],d=m&&DISH[m.dish];if(!d)return;var k='home-'+m.dish;
  var date={title:d.name+' night',desc:'Cook '+d.name.toLowerCase()+' together, then sit down to it properly.',mode:'living-together',suitableFor:['living-together'],setting:'at-home',budgetBracket:'low',energy:'medium',dayFit:'either',weather:'indoor',city:['any'],festival:null,diet:'any',bestFor:'both',missing:[],time:(d.min+30)+' min',cost:'Groceries',vibe:'Cozy · Cooking',tags:['Cooking','Cozy','Home'],icon:'ti-chef-hat',artClass:'gold',shopping:d.ing.map(function(t){return {item:t,cost:'',link:null};}),video:{title:d.name+' recipe',source:'YouTube',url:'https://www.youtube.com/results?search_query='+encodeURIComponent(d.name+' recipe')},preflight:['Get everything out on the counter','Wash and chop','Pick a playlist','Phones away'],steps:[{text:'Choose who is head chef and who is on prep. Put the music on.',time:'2 min'},{text:'Wash, chop and measure everything together.',time:'10 min'},{text:'Cook. Head chef leads, prep chef taste-tests.',time:d.min+' min'},{text:'Set the table with candles and your good plates.',time:'5 min'},{text:'Eat slowly. Each say one thing you loved this week.',time:'20 min'},{text:'Take a photo for your Memory Wall, then share the washing up.',time:'5 min'}],local:false,homeDate:true};
  var when=new Date(day+'T20:00:00');if(when<new Date())when=new Date(Date.now()+30*60000);
  persistCoupleLatest(me().coupleId,function(c){c.localDates=c.localDates||{};c.localDates[k]=date;c.matchedDates=(c.matchedDates||[]).filter(function(x){return x.dateKey!==k;});c.completedDates=c.completedDates||[];c.matchedDates.push({id:nid(),dateKey:k,status:'matched',swipes:{},createdAt:new Date().toISOString(),scheduledAt:when.toISOString(),scheduledBy:me().id});}).then(function(){DATES[k]=date;goScreen('home');openDate(k);showToast('It is a date. Open the Date Room when you are ready.');}).catch(function(e){console.warn(e);showToast('Could not set the date. Please try again.');});
};
function dayName(k){var t=key(new Date()),n=key(plus(1));return k===t?'today':k===n?'tomorrow':plus(0,k).toLocaleDateString('en-IN',{weekday:'long'});}
function mealsView(e){
  var w=week(e),l=ideas(e),p=pal(),u=me();if(EV.skip>=l.length)EV.skip=0;var show=l.slice(EV.skip,EV.skip+3),t=w[0];
  var waiting=dishes().filter(function(d){return p&&(e.votes[d.key]||{})[p.id]&&!(e.votes[d.key]||{})[u.id];}).length;
  var free=w.filter(function(x){return !x.m;});
  var top=t.m?card('<div class="cl-kicker">Tonight</div><h2>'+he(DISH[t.m.dish]?DISH[t.m.dish].name:'')+'</h2><p>'+(t.m.done?'Cooked and enjoyed.':(nameOf(t.m.cook)==='You'?'Your turn to cook':he(nameOf(t.m.cook))+'’s turn to cook')+' · '+DISH[t.m.dish].min+' min')+'</p><div class="ev-acts">'+(t.m.done?btn('Undo','DSEveryday.cooked(\''+t.k+'\')')+(window.DSSavings&&DSSavings.first()?btn('Add what you saved','CoupleLife.openTab(\'savings\')'):''):btn('We cooked it','DSEveryday.cooked(\''+t.k+'\')','btn-coral')+btn('Make it a date','DSEveryday.makeDate(\''+t.k+'\')'))+'<a class="ev-link" target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query='+encodeURIComponent(DISH[t.m.dish].name+' recipe')+'">Recipe video ↗</a></div>','ev-hero'):'';
  var pick=card('<div class="ev-h"><div><h2>What should we eat?</h2><p>'+(waiting?he(p.name)+' has picked '+waiting+(waiting>1?' dishes':' dish')+'. Like one back and it goes on the plan.':'Like what you fancy. When you both like a dish, it is planned for you.')+'</p></div></div><div class="ev-dishes">'+(show.length?show.map(function(d){var mine=d.v[u.id],theirs=p&&d.v[p.id];return '<div class="ev-dish '+(theirs?'hot':'')+'"><h3>'+he(d.name)+'</h3><div class="ev-meta">'+d.min+' min · '+({vegan:'Vegan',veg:'Veg',egg:'Egg',nonveg:'Non-veg'})[d.type]+(d.halal?' · use halal meat':'')+'</div><div class="ev-ing">'+he(d.ing.slice(0,4).join(', '))+(d.ing.length>4?' +'+(d.ing.length-4):'')+'</div>'+(theirs?'<div class="ev-tag">'+he(p.name)+' wants this</div>':mine?'<div class="ev-tag mute">Waiting for '+he(p?p.name:'your partner')+'</div>':'')+'<div class="ev-acts">'+btn((mine?'<i class="ti ti-heart-filled"></i> Liked':'<i class="ti ti-heart"></i> I’d eat this'),'DSEveryday.like(\''+d.key+'\')',mine?'btn-paper':'btn-coral')+(free.length?'<select aria-label="Plan '+he(d.name)+'" onchange="DSEveryday.planOn(\''+d.key+'\',this.value)"><option value="">Just plan it…</option>'+free.map(function(x){return '<option value="'+x.k+'">'+he(cap(dayName(x.k)))+'</option>';}).join('')+'</select>':'')+'</div></div>';}).join(''):'<p>No dishes match your food preferences yet.</p>')+'</div>'+(l.length>3?btn('<i class="ti ti-refresh"></i> Show others','DSEveryday.more()'):'')+(avoidWords().length?'<small class="cl-privacy-note">We leave out dishes that list what you avoid. This is a simple check, so always read labels if someone has an allergy.</small>':''));
  var strip=card('<h2>Your week</h2><div class="ev-week">'+w.map(function(x){var d=x.m&&DISH[x.m.dish];return '<div class="ev-day '+(d?'on':'')+(x.m&&x.m.done?' done':'')+'"><b>'+he(x.k===key(new Date())?'Today':x.d.toLocaleDateString('en-IN',{weekday:'short'}))+'<small>'+x.d.getDate()+'</small></b>'+(d?'<span>'+he(d.name)+'</span><button class="ev-chef" title="Swap who cooks" onclick="DSEveryday.swapCook(\''+x.k+'\')"><i class="ti ti-chef-hat"></i> '+he(nameOf(x.m.cook))+'</button><button class="ev-x" aria-label="Remove '+he(d.name)+'" onclick="DSEveryday.unplan(\''+x.k+'\')">×</button>':'<span class="mute">Nothing planned</span>')+'</div>';}).join('')+'</div><small class="cl-privacy-note">Cooking turns are shared out evenly. Tap a name to swap.</small>');
  return top+pick+strip;
}
function cap(s){return s.charAt(0).toUpperCase()+s.slice(1);}

/* ---------- Groceries ---------- */
EV.addItem=function(text){var i=$('ev-g'),raw=text||(i&&i.value)||'';var parts=raw.split(/,|\n/).map(function(x){return x.trim().slice(0,80);}).filter(Boolean);if(!parts.length)return;if(i)i.value='';save(function(e){parts.forEach(function(t){var g=e.groceries.find(function(q){return q.text.toLowerCase()===t.toLowerCase()&&!q.done;});if(g)g.own=true;else e.groceries.push({id:nid(),text:t,done:false,own:true,addedBy:me().id,createdAt:new Date().toISOString()});e.usual=e.usual||{};var k=t.toLowerCase().replace(/[.#$/[\]]/g,'');e.usual[k]=(e.usual[k]||0)+1;});}).then(function(ok){if(ok){var n=$('ev-g');if(n)n.focus();}});};
EV.tickItem=function(id){save(function(e){var g=e.groceries.find(function(q){return q.id===id;});if(g){g.done=!g.done;g.doneBy=g.done?me().id:null;}});};
EV.dropItem=function(id){save(function(e){e.groceries=e.groceries.filter(function(q){return q.id!==id;});});};
EV.clearDone=function(){save(function(e){e.groceries=e.groceries.filter(function(q){return !q.done;});},'Bought items cleared');};
function listText(e){return e.groceries.filter(function(g){return !g.done;}).map(function(g){return '• '+g.text;}).join('\n');}
EV.sendList=function(){var t=listText(data());if(!t)return showToast('Your list is empty');window.open('https://wa.me/?text='+encodeURIComponent('Our grocery list:\n'+t),'_blank','noopener');};
function shop(s,t){var q=encodeURIComponent(t);return {Blinkit:'https://blinkit.com/s/?q='+q,Zepto:'https://www.zeptonow.com/search?query='+q,Amazon:'https://www.amazon.in/s?k='+q}[s];}
EV.store=function(s){try{localStorage.setItem('ds_store',s);}catch(e){}CoupleLife.refresh();};
function store(){try{return localStorage.getItem('ds_store')||'Blinkit';}catch(e){return 'Blinkit';}}
function groceriesView(e){
  var open=e.groceries.filter(function(g){return !g.done;}),done=e.groceries.filter(function(g){return g.done;}),by={},st=store();
  open.forEach(function(g){var a=aisle(g.text);(by[a]=by[a]||[]).push(g);});
  var have=open.map(function(g){return g.text.toLowerCase();}),usual=Object.keys(e.usual||{}).filter(function(k){return e.usual[k]>=2&&have.indexOf(k)<0;}).sort(function(a,b){return e.usual[b]-e.usual[a];}).slice(0,8);if(!usual.length)usual=['milk','bread','eggs','fruit','tea'].filter(function(k){return have.indexOf(k)<0&&!(k==='eggs'&&['veg','vegan','jain'].indexOf((me().sparkProfile||{}).diet)>=0)&&!(k==='milk'&&(me().sparkProfile||{}).diet==='vegan');});
  var row=function(g){var from=(g.dishes||[]).filter(function(d){return DISH[d];}).map(function(d){return DISH[d].name;}).join(', ');return '<div class="ev-item '+(g.done?'done':'')+'"><label><input type="checkbox" '+(g.done?'checked':'')+' onchange="DSEveryday.tickItem(\''+sid(g.id)+'\')"><span>'+he(g.text)+(g.done&&g.doneBy?'<small>got by '+he(nameOf(g.doneBy)==='You'?'you':nameOf(g.doneBy))+'</small>':from?'<small>for '+he(from)+'</small>':'')+'</span></label>'+(g.done?'':'<a target="_blank" rel="noopener" href="'+shop(st,g.text)+'">'+st+' ↗</a>')+'<button aria-label="Remove '+he(g.text)+'" onclick="DSEveryday.dropItem(\''+sid(g.id)+'\')">×</button></div>';};
  return card('<h2>Shopping list</h2><p>Planned meals add their ingredients here. You both see ticks straight away, so one of you can shop while the other adds.</p><div class="cl-add-row"><input id="ev-g" maxlength="300" placeholder="Milk, bread, dish soap" onkeydown="if(event.key===\'Enter\')DSEveryday.addItem()">'+btn('Add','DSEveryday.addItem()','btn-coral')+'</div>'+(usual.length?'<div class="ev-chips"><span>Quick add</span>'+usual.map(function(x){return '<button class="chip" data-t="'+he(x)+'" onclick="DSEveryday.addItem(this.dataset.t)">+ '+he(cap(x))+'</button>';}).join('')+'</div>':'')+
  (open.length?'<div class="ev-shop"><label>Open items in <select onchange="DSEveryday.store(this.value)">'+['Blinkit','Zepto','Amazon'].map(function(s){return '<option '+(s===st?'selected':'')+'>'+s+'</option>';}).join('')+'</select></label>'+btn('<i class="ti ti-brand-whatsapp"></i> Send list','DSEveryday.sendList()')+'</div>'+AISLE.map(function(a){return a[0];}).concat('Pantry').filter(function(a){return by[a];}).map(function(a){return '<h3 class="ev-aisle">'+a+' <small>'+by[a].length+'</small></h3>'+by[a].map(row).join('');}).join(''):'<div class="cl-empty">Nothing to buy. Plan a meal and its ingredients appear here.</div>')+
  (done.length?'<h3 class="ev-aisle">Bought <small>'+done.length+'</small></h3>'+done.map(row).join('')+btn('Clear bought items','DSEveryday.clearDone()'):''));
}

/* ---------- Weekend ---------- */
var SLOTS=[['sat-am','Saturday','Morning'],['sat-pm','Saturday','Evening'],['sun-am','Sunday','Morning'],['sun-pm','Sunday','Evening']];
function weekendStart(){var d=new Date(),w=d.getDay();return w===6?key(d):w===0?key(plus(-1)):key(plus(6-w));}
function pool(vibe,slot){
  var u=me(),c=cp(),order=['free','low','mid','high','premium'],bud=Math.min.apply(null,[u,pal()].filter(Boolean).map(function(x){var i=order.indexOf((x.sparkProfile||{}).budget||'mid');return i<0?2:i;})),am=/am$/.test(slot),done=(c.completedDates||[]).map(function(x){return x.dateKey;}),veg=[u,pal()].some(function(x){return x&&['veg','jain','vegan'].indexOf((x.sparkProfile||{}).diet)>=0;});
  return Object.keys(DATES).filter(function(k){var d=DATES[k];if(d.homeDate||d.festival||d.suitableFor.indexOf('living-together')<0||order.indexOf(d.budgetBracket)>bud||done.indexOf(k)>=0||!dateFitsCity(d,u)||veg&&d.diet==='non-veg')return false;if((d.tags||[]).indexOf('LDR')>=0||/apart|long-distance|virtual|over video/i.test(d.title+d.desc))return false;var out=d.setting!=='at-home';if(vibe==='out'&&!out)return false;if(vibe==='home'&&out)return false;if(vibe==='easy'&&d.energy!=='low')return false;if(am&&/movie|film|cinema|candle|night|star|wine|sunset|evening|dinner/i.test(d.title))return false;if(!am&&/morning|sunrise|breakfast|brunch|trek/i.test(d.title+' '+(/early morning/i.test(d.desc)?'morning':'')))return false;return true;});
}
function choose(vibe,slot,not){var l=pool(vibe,slot).filter(function(k){return not.indexOf(k)<0;});if(!l.length)l=pool('mix',slot).filter(function(k){return not.indexOf(k)<0;});if(!l.length)return null;l.sort(function(a,b){return (DATES[b].setting!=='at-home'?1:0)*(/am$/.test(slot)?1:0)-(DATES[a].setting!=='at-home'?1:0)*(/am$/.test(slot)?1:0);});var n=/am$/.test(slot)&&vibe==='mix'?Math.min(12,l.length):l.length;return l[Math.floor(Math.random()*n)];}
EV.planWeekend=function(vibe){var picks={},not=[];SLOTS.forEach(function(s){var k=choose(vibe,s[0],not);if(k){picks[s[0]]=k;not.push(k);}});save(function(e){e.weekendPlan={start:weekendStart(),vibe:vibe,picks:picks,ok:{}};e.weekendPlan.ok[me().id]=true;},'Weekend drafted. '+(pal()?pal().name+' can say yes or swap things.':''));};
EV.swapSlot=function(s){var p=data().weekendPlan;if(!p)return;var k=choose(p.vibe,s,Object.keys(p.picks).map(function(x){return p.picks[x];}));if(!k)return showToast('No other ideas for this slot');save(function(e){e.weekendPlan.picks[s]=k;e.weekendPlan.ok={};e.weekendPlan.ok[me().id]=true;});};
EV.freeSlot=function(s){save(function(e){delete e.weekendPlan.picks[s];e.weekendPlan.ok={};e.weekendPlan.ok[me().id]=true;});};
function slotTime(p,s){var d=new Date(p.start+'T00:00:00');if(/^sun/.test(s))d.setDate(d.getDate()+1);d.setHours(/am$/.test(s)?10:19,0,0,0);return d;}
EV.okWeekend=function(){
  var both=false;persistCoupleLatest(me().coupleId,function(c){c.experienceHub.everyday=fix(c.experienceHub.everyday);var p=c.experienceHub.everyday.weekendPlan;if(!p)return;p.ok=p.ok||{};p.ok[me().id]=true;both=!pal()||!!p.ok[pal().id];if(!both)return;c.matchedDates=c.matchedDates||[];Object.keys(p.picks).forEach(function(s){var k=p.picks[s],m=c.matchedDates.find(function(x){return x.dateKey===k&&x.status!=='completed';});if(!m){m={id:nid(),dateKey:k,swipes:{},createdAt:new Date().toISOString()};c.matchedDates.push(m);}m.status='matched';m.scheduledAt=slotTime(p,s).toISOString();m.scheduledBy=me().id;});}).then(function(){if(window.DSP&&DSP.send)DSP.send({t:'cl-refresh'});CoupleLife.refresh();showToast(both?'It’s set! Your weekend dates are scheduled.':'Saved');}).catch(function(e){console.warn(e);showToast('Could not save. Please try again.');});
};
EV.clearWeekend=function(){save(function(e){delete e.weekendPlan;});};
function gcal(p,s,d){var a=slotTime(p,s),b=new Date(a.getTime()+2*3600000),f=function(x){return x.toISOString().replace(/[-:]|\.\d+/g,'');};return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text='+encodeURIComponent(d.title)+'&dates='+f(a)+'/'+f(b)+'&details='+encodeURIComponent(d.desc+'\n\nPlanned on DuoSpark');}
function weekendView(e){
  var p=e.weekendPlan,u=me(),q=pal();if(p&&p.start!==weekendStart())p=null;
  var vibes=[['mix','A bit of both','ti-arrows-shuffle'],['out','Get out','ti-trees'],['home','Stay in','ti-home-heart'],['easy','Take it easy','ti-zzz']];
  var label=plus(0,weekendStart()).toLocaleDateString('en-IN',{day:'numeric',month:'short'})+' – '+plus(1,weekendStart()).toLocaleDateString('en-IN',{day:'numeric',month:'short'});
  if(!p)return card('<div class="cl-kicker">'+label+'</div><h2>What kind of weekend do you want?</h2><p>We’ll draft one from date ideas that fit your budget, food and city. You can swap anything.</p><div class="ev-vibes">'+vibes.map(function(v){return '<button onclick="DSEveryday.planWeekend(\''+v[0]+'\')"><i class="ti '+v[2]+'"></i><b>'+v[1]+'</b></button>';}).join('')+'</div>');
  var mine=p.ok&&p.ok[u.id],theirs=q&&p.ok&&p.ok[q.id],set=mine&&(theirs||!q);
  return card('<div class="cl-kicker">'+label+'</div><h2>'+(set?'Your weekend is set':mine?'Waiting for '+he(q?q.name:'your partner'):he(q?q.name:'Your partner')+' drafted your weekend')+'</h2><p>'+(set?'These are on your Upcoming dates too.':mine?'They can say yes or swap things.':'Happy with it, or swap something?')+'</p><div class="ev-slots">'+SLOTS.map(function(s){var k=p.picks[s[0]],d=DATES[k];return '<div class="ev-slot"><small>'+s[1]+' · '+s[2]+'</small>'+(d?'<h3>'+he(d.title)+'</h3><p>'+he(d.time)+' · '+he(d.cost)+'</p><div class="ev-acts">'+btn('See plan','goScreen(\'home\');openDate(\''+he(k)+'\')')+(set?'<a class="ev-link" target="_blank" rel="noopener" href="'+gcal(p,s[0],d)+'">Add to calendar ↗</a>':btn('Swap','DSEveryday.swapSlot(\''+s[0]+'\')')+btn('Keep free','DSEveryday.freeSlot(\''+s[0]+'\')'))+'</div>':'<h3 class="mute">Free time</h3>'+(set?'':'<div class="ev-acts">'+btn('Suggest something','DSEveryday.swapSlot(\''+s[0]+'\')')+'</div>'))+'</div>';}).join('')+'</div><div class="ev-acts">'+(mine?'':btn('Looks good','DSEveryday.okWeekend()','btn-coral'))+btn('Start over','DSEveryday.clearWeekend()')+'</div>');
}

/* ---------- Do something now ---------- */
EV.setMins=function(m){EV.mins=m;CoupleLife.refresh();};EV.setMood=function(m){EV.mood=m;CoupleLife.refresh();};
EV.pickNow=function(){var e=data(),seen=e.nowLog.slice(-6).map(function(x){return x.i;}),cur=e.now&&e.now.i,l=NOW.map(function(a,i){return i;}).filter(function(i){return NOW[i][2]===EV.mins&&(EV.mood==='any'||NOW[i][3]===EV.mood);});if(!l.length)l=NOW.map(function(a,i){return i;}).filter(function(i){return NOW[i][2]<=EV.mins&&(EV.mood==='any'||NOW[i][3]===EV.mood);});var f=l.filter(function(i){return seen.indexOf(i)<0&&i!==cur;});if(!f.length)f=l.filter(function(i){return i!==cur;});if(!f.length)f=l;var i=f[Math.floor(Math.random()*f.length)];save(function(x){x.now={i:i,by:me().id,at:new Date().toISOString()};});};
EV.startNow=function(){save(function(e){if(e.now)e.now.startedAt=new Date().toISOString();},'Timer started for both of you');};
EV.doneNow=function(){save(function(e){if(!e.now)return;e.nowLog=e.nowLog.slice(-59);e.nowLog.push({i:e.now.i,day:key(new Date())});delete e.now;},'Nice. That counts in your recap.');};
EV.stopNow=function(){save(function(e){delete e.now;});};
function left(n){var t=new Date(n.startedAt).getTime()+NOW[n.i][2]*60000-Date.now();if(t<=0)return 'Time’s up';var s=Math.ceil(t/1000);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');}
setInterval(function(){var el=$('ev-timer');if(!el)return;var n=data().now;if(n&&n.startedAt)el.textContent=left(n);},1000);
function nowView(e){
  var n=e.now&&NOW[e.now.i]?e.now:null,a=n&&NOW[n.i],wk=e.nowLog.filter(function(x){return x.day>=monday();}).length;
  if(n&&n.startedAt)return card('<div class="cl-kicker">Happening now</div><h2>'+a[0]+'</h2><p>'+a[1]+'</p><div class="ev-timer" id="ev-timer">'+left(n)+'</div><div class="ev-acts">'+btn('We did it','DSEveryday.doneNow()','btn-coral')+btn('Stop','DSEveryday.stopNow()')+'</div>','ev-hero');
  var ch=function(v,c,t,f){return '<button class="chip '+(v===c?'sel':'')+'" aria-pressed="'+(v===c)+'" onclick="DSEveryday.'+f+'('+(typeof v==='number'?v:'\''+v+'\'')+')">'+t+'</button>';};
  return card('<h2>Got a bit of time together?</h2><p>Say how long you have and we’ll pick one thing. No scrolling.</p><div class="ev-chips"><span>Time</span>'+ch(10,EV.mins,'10 min','setMins')+ch(30,EV.mins,'30 min','setMins')+ch(60,EV.mins,'1 hour','setMins')+'</div><div class="ev-chips"><span>Mood</span>'+ch('any',EV.mood,'Anything','setMood')+ch('calm',EV.mood,'Calm','setMood')+ch('playful',EV.mood,'Playful','setMood')+ch('active',EV.mood,'Active','setMood')+'</div>'+(n?'<div class="ev-pick"><small>'+he(nameOf(n.by))+' got</small><h2>'+a[0]+'</h2><p>'+a[1]+'</p><div class="ev-acts">'+btn('Start '+a[2]+' min','DSEveryday.startNow()','btn-coral')+btn('Something else','DSEveryday.pickNow()')+'</div></div>':'<div class="ev-acts">'+btn('Pick for us','DSEveryday.pickNow()','btn-coral')+'</div>')+(wk?'<small class="cl-privacy-note">'+wk+' done together this week.</small>':''));
}

/* ---------- Goals ---------- */
function count(g,w){return (g.log||[]).filter(function(x){return x>=w&&x<key(plus(7,w));}).length;}
function tick(g,day){g.log=(g.log||[]).slice(-120);g.log.push(day||key(new Date()));}
function streak(g){var w=monday(),n=count(g,w)>=g.target?1:0,k=key(plus(-7,w));while(count(g,k)>=g.target){n++;k=key(plus(-7,k));}return n;}
EV.addGoal=function(name,target,unit){var t=name||(($('ev-goal')||{}).value||'').trim();if(!t)return showToast('Give your goal a name');var n=target||parseInt(($('ev-goal-n')||{}).value,10)||3,r=($('ev-goal-r')||{}).value||REWARDS[0];save(function(e){if(e.goals2.some(function(g){return g.name===t;}))return;e.goals2.push({id:nid(),name:t.slice(0,60),target:Math.max(1,Math.min(14,n)),unit:unit||'times',reward:r,log:[],by:me().id});},'Goal added');};
EV.logGoal=function(id){var win='';save(function(e){win='';var g=e.goals2.find(function(q){return q.id===id;});if(!g)return;tick(g);if(count(g,monday())===g.target)win=g.reward;}).then(function(ok){if(ok&&win)showToast('Goal reached! You earned: '+win);});};
EV.undoGoal=function(id){save(function(e){var g=e.goals2.find(function(q){return q.id===id;});if(g&&g.log&&count(g,monday()))g.log.pop();});};
EV.dropGoal=function(id){if(!confirm('Remove this goal and its streak?'))return;save(function(e){e.goals2=e.goals2.filter(function(q){return q.id!==id;});});};
function goalsView(e){
  var w=monday(),free=GOALS.filter(function(g){return !e.goals2.some(function(q){return q.name===g[0];});}),rw='<select id="ev-goal-r" aria-label="Reward">'+REWARDS.map(function(r){return '<option>'+r+'</option>';}).join('')+'</select>';
  return (e.goals2.length?card('<h2>This week</h2><div class="ev-goals">'+e.goals2.map(function(g){var n=count(g,w),hit=n>=g.target,s=streak(g),r=26,c=2*Math.PI*r;return '<div class="ev-goal '+(hit?'hit':'')+'"><svg viewBox="0 0 64 64" role="img" aria-label="'+n+' of '+g.target+'"><circle cx="32" cy="32" r="'+r+'" fill="none" stroke="var(--ls)" stroke-width="6"/><circle cx="32" cy="32" r="'+r+'" fill="none" stroke="'+(hit?'var(--ok)':'var(--coral)')+'" stroke-width="6" stroke-linecap="round" stroke-dasharray="'+(c*Math.min(1,n/g.target)).toFixed(1)+' '+c.toFixed(1)+'" transform="rotate(-90 32 32)"/><text x="32" y="37" text-anchor="middle" font-size="16" fill="currentColor">'+n+'/'+g.target+'</text></svg><div><h3>'+he(g.name)+'</h3><p>'+(hit?'Reached! Your reward: '+he(g.reward):'Reward: '+he(g.reward))+(s>1?' · '+s+' weeks in a row':'')+'</p><div class="ev-acts">'+btn('+1','DSEveryday.logGoal(\''+sid(g.id)+'\')','btn-coral')+(n?btn('Undo','DSEveryday.undoGoal(\''+sid(g.id)+'\')'):'')+btn('Remove','DSEveryday.dropGoal(\''+sid(g.id)+'\')')+'</div></div></div>';}).join('')+'</div><small class="cl-privacy-note">Counts start again every Monday. Streaks carry on.'+(e.goals2.some(function(g){return g.name==='Cook at home';})?' Marking a meal as cooked counts towards Cook at home.':'')+'</small>'):'')+
  card('<h2>'+(e.goals2.length?'Add another':'Pick a goal to do together')+'</h2><p>Hit it as a team and you both get the reward.</p><label class="ev-rw">Reward '+rw+'</label><div class="ev-vibes">'+free.map(function(g){return '<button onclick="DSEveryday.addGoal(\''+g[0]+'\','+g[1]+',\''+g[2]+'\')"><i class="ti '+g[3]+'"></i><b>'+g[0]+'</b><small>'+g[1]+' '+g[2]+' a week</small></button>';}).join('')+'</div><div class="ev-own"><input id="ev-goal" maxlength="60" placeholder="Or write your own goal"><label><input id="ev-goal-n" type="number" min="1" max="14" value="3"> a week</label>'+btn('Add','DSEveryday.addGoal()','btn-coral')+'</div>');
}

/* ---------- Frame ---------- */
/* Anything typed in the first version of these lists is kept and shown here. */
function oldNotes(e){var k={meals:'meals',weekend:'weekend',goals:'goals'}[EV.tab],l=k?e[k]:[];return l&&l.length?card('<h3>Your earlier notes</h3>'+l.map(function(it){return '<div class="ev-item"><label><span>'+he(it.text)+'</span></label><button aria-label="Remove" onclick="CoupleLife.removeEveryday(\''+k+'\',\''+sid(it.id)+'\')">×</button></div>';}).join('')):'';}
EV.open=function(t){EV.tab=t;EV.skip=0;CoupleLife.refresh();};
EV.render=function(){
  var e=data(),n=e.groceries.filter(function(g){return !g.done;}).length,tabs=[['meals','Meals'],['groceries','Groceries'+(n?' · '+n:'')],['weekend','Weekend'],['now','Do something'],['goals','Goals']];
  return '<div class="ev-tabs" role="tablist">'+tabs.map(function(t){return '<button role="tab" aria-selected="'+(EV.tab===t[0])+'" class="'+(EV.tab===t[0]?'on':'')+'" onclick="DSEveryday.open(\''+t[0]+'\')">'+t[1]+'</button>';}).join('')+'</div>'+({meals:mealsView,groceries:groceriesView,weekend:weekendView,now:nowView,goals:goalsView})[EV.tab](e)+oldNotes(e);
};
EV.count=function(){var e=data();return Object.keys(e.week).filter(function(k){return e.week[k].done;}).length+e.nowLog.length+e.goals2.reduce(function(a,g){return a+(g.log||[]).length;},0);};
var home=window.renderHome;
window.renderHome=function(){home.apply(this,arguments);var u=me(),c=u&&cp(),el=document.querySelector('#asc-home .stats-row');if(!c||!el||dsSituation(u).status!=='together')return;
  var e=data(),t=e.week[key(new Date())],p=pal(),n=e.groceries.filter(function(g){return !g.done;}).length,a=[],go=function(tab){return 'onclick="CoupleLife.tab=\'everyday\';DSEveryday.tab=\''+tab+'\';goScreen(\'life\')"';},likes=p?Object.keys(e.votes).filter(function(k){return e.votes[k][p.id]&&!e.votes[k][u.id]&&DISH[k];}):[];
  if(t&&DISH[t.dish])a.push('<button '+go('meals')+'><i class="ti ti-chef-hat"></i><span><b>'+he(DISH[t.dish].name)+'</b><small>'+(t.done?'Cooked today':nameOf(t.cook)==='You'?'Your turn to cook':he(nameOf(t.cook))+' is cooking')+'</small></span></button>');
  else a.push('<button '+go('meals')+'><i class="ti ti-chef-hat"></i><span><b>What’s for dinner?</b><small>'+(likes.length?he(p.name)+' fancies '+he(DISH[likes[0]].name):'Pick something together')+'</small></span></button>');
  if(n)a.push('<button '+go('groceries')+'><i class="ti ti-basket"></i><span><b>'+n+' to buy</b><small>Shared list</small></span></button>');
  var w=e.weekendPlan;if(w&&w.start===weekendStart()&&p&&w.ok&&w.ok[p.id]&&!w.ok[u.id])a.push('<button '+go('weekend')+'><i class="ti ti-calendar-heart"></i><span><b>Weekend plan</b><small>'+he(p.name)+' needs your yes</small></span></button>');
  else a.push('<button '+go('now')+'><i class="ti ti-sparkles"></i><span><b>Got 10 minutes?</b><small>Do something together</small></span></button>');
  el.insertAdjacentHTML('afterend','<div class="ev-home">'+a.join('')+'</div>');};
var st=document.createElement('style');st.textContent=`
.ev-tabs{display:flex;gap:4px;overflow-x:auto;margin:0 0 14px;border-bottom:1.5px solid var(--ls);scrollbar-width:none}.ev-tabs button{flex:none;background:none;border:0;border-bottom:3px solid transparent;margin-bottom:-1.5px;padding:10px 12px;font:15px Geist,sans-serif;color:var(--inkm);cursor:pointer}.ev-tabs button.on{color:var(--ink);border-color:var(--coral);font-weight:600}
.ev-hero{background:var(--corals)!important}.ev-meta{font-size:12.5px;color:var(--inkm)}.ev-ing{font-size:13px;color:var(--inks);margin:7px 0 10px;line-height:1.45}.ev-acts{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px}.ev-link{font-size:13.5px;color:var(--coral);padding:8px 4px}.mute{color:var(--inkm)!important}
.ev-dishes{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;margin:12px 0}.ev-dish{border:1.5px solid var(--ls);border-radius:14px;padding:14px;background:var(--paper);display:flex;flex-direction:column}.ev-dish .ev-acts{margin-top:auto}.ev-dish.hot{border-color:var(--coral)}.ev-dish h3,.ev-slot h3,.ev-goal h3{font:500 18px Fraunces,serif;margin:0 0 3px}.ev-tag{font-size:12.5px;color:var(--coral);font-weight:600;margin-bottom:10px}.ev-dish select,.ev-shop select,.ev-rw select{font:14px Geist,sans-serif;color:var(--ink);background:#fff;border:1.5px solid var(--ls);border-radius:99px;padding:8px 10px;max-width:150px}
.ev-day{display:grid;grid-template-columns:62px 1fr auto auto;align-items:center;gap:8px;padding:9px 0;border-top:1px solid var(--ls);font-size:14.5px}.ev-day b{font-weight:500}.ev-day b small{color:var(--inkm);margin-left:5px;font-weight:400}.ev-day.done>span{text-decoration:line-through;color:var(--inkm)}.ev-chef{border:0;background:var(--oks);color:var(--ok);border-radius:99px;padding:6px 10px;font:12.5px Geist,sans-serif;cursor:pointer}.ev-x,.ev-item>button{border:0;background:none;font-size:19px;color:var(--inkm);cursor:pointer;min-width:34px;min-height:34px}
.ev-chips{display:flex;gap:7px;flex-wrap:wrap;align-items:center;margin:11px 0}.ev-chips>span{font-size:12.5px;color:var(--inkm);min-width:42px}.ev-chips .chip{font-family:inherit;cursor:pointer}.ev-shop{display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap;margin:14px 0 4px;font-size:13.5px}.ev-aisle{font:600 13px Geist,sans-serif!important;margin:16px 0 2px!important;color:var(--inks)}.ev-aisle small{color:var(--inkm);font-weight:400}.ev-item{display:flex;align-items:center;gap:8px;border-top:1px solid var(--ls);padding:5px 0}.ev-item label{flex:1;display:flex;gap:10px;align-items:center;font-size:15px;cursor:pointer;min-height:38px}.ev-item input{flex:none;width:19px;height:19px;accent-color:var(--coral)}.ev-item small{display:block;font-size:12px;color:var(--inkm)}.ev-item a{font-size:13px;color:var(--coral);white-space:nowrap}.ev-item.done span{color:var(--inkm);text-decoration:line-through}
.ev-vibes{display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:9px;margin-top:12px}.ev-vibes button{text-align:left;border:1.5px solid var(--ls);background:var(--paper);border-radius:14px;padding:13px;cursor:pointer;font:14px Geist,sans-serif;color:var(--ink)}.ev-vibes button:hover{border-color:var(--coral)}.ev-vibes i{font-size:21px;color:var(--coral);display:block;margin-bottom:8px}.ev-vibes b{font-weight:600;display:block}.ev-vibes small{color:var(--inkm);display:block;margin-top:3px}
.ev-slots{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:10px;margin:12px 0}.ev-slot{background:var(--paper);border:1.5px solid var(--ls);border-radius:14px;padding:14px}.ev-slot>small{color:var(--coral);font-size:12.5px;display:block;margin-bottom:5px}.ev-slot p{font-size:13px;margin:0}.ev-timer{font:400 58px Fraunces,serif;font-variant-numeric:tabular-nums;color:var(--coral);margin:8px 0}.ev-pick{background:var(--corals);border-radius:14px;padding:16px;margin-top:12px}.ev-pick small{color:var(--inks)}
.ev-goal{display:flex;gap:14px;align-items:center;border-top:1px solid var(--ls);padding:14px 0}.ev-goal svg{width:68px;flex:none}.ev-goal p{font-size:13.5px;margin:0;color:var(--inks)}.ev-goal.hit p{color:var(--ok)}.ev-rw{font-size:13.5px;color:var(--inks)}.ev-own{display:flex;gap:9px;flex-wrap:wrap;align-items:center;margin-top:14px;font-size:14px}.ev-own input{font:16px Geist,sans-serif;border:1.5px solid var(--ls);border-radius:10px;padding:10px;background:var(--paper);color:var(--ink)}.ev-own>input{flex:1;min-width:190px}.ev-own label input{width:58px}
.ev-home{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:9px;margin:0 0 20px}.ev-home button{display:flex;gap:10px;align-items:center;text-align:left;background:#fff;border:1.5px solid var(--ls);border-radius:14px;padding:12px;font:14px Geist,sans-serif;color:var(--ink);cursor:pointer}.ev-home i{font-size:22px;color:var(--coral)}.ev-home b{font-weight:600;display:block}.ev-home small{color:var(--inkm);display:block;margin-top:2px}`;document.head.appendChild(st);
})();
