var D,me='',view='',tab='card',pick=null,cur=null,skipped={},channel='Call',busy=false,undo=null,timer,out=null,sid=null,rid='',callers=[];
// Kept on this phone: the sign-in token and an unfinished sign-in. Never register data.
function keep(k,v){try{if(v===undefined)return localStorage.getItem('pc_'+k)||'';v?localStorage.setItem('pc_'+k,v):localStorage.removeItem('pc_'+k)}catch(e){return ''}}
var token=keep('t'),mail=keep('m').split('|');mail=+mail[1]>Date.now()-6e5?mail[0]:'';
function $(i){return document.getElementById(i)}
function ic(n){return '<svg class="i" aria-hidden="true"><use href="#'+n+'"/></svg>'}
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return '&#'+c.charCodeAt(0)+';'})}
function id(p){return p.state+'|'+p.name}
function byId(k){return D.people.filter(function(x){return id(x)===k})[0]}
function days(a,b){return Math.round((Date.parse(a)-Date.parse(b))/864e5)}
function plus(n){return new Date(Date.parse(D.today)+n*864e5).toISOString().slice(0,10)}
function fmt(d,o){o.timeZone='UTC';return new Date(d+'T12:00:00Z').toLocaleDateString('en-GB',o)}
function nice(d){return fmt(d,{day:'numeric',month:'short',year:'numeric'})}
function ago(d){var n=days(D.today,d);return n<=0?'today':n===1?'yesterday':n+' days ago'}
function plural(n,w){return n+' '+w+(n===1?'':'s')}
function done(p){return p.status==='Fulfilled'||(p.last&&p.last.status==='Fulfilled')}
function first(p){var a=p.pledges.map(function(x){return x.day}).filter(Boolean).sort();return a[0]||''}
// 30 days after a pledge is fulfilled the person comes back once.
function checkIn(p){var l=p.last;return !!(l&&l.status==='Fulfilled'&&l.next==='Check in'&&l.due&&l.due<=D.today)}
// Completed: fulfilled, with no check-in to come. They stay in the records and nobody is asked to call them.
function closed(p){return done(p)&&!!p.last&&p.last.next!=='Check in'}
// Pledges were taken months before the calls began, so nobody is late until someone has spoken to them.
function fresh1(p){return !p.last||p.last.status==='No answer'||p.last.status==='Messaged'}
function habit(p){return p.pledges.some(function(x){return /^Habit/.test(x.type||'')})}
// Someone was messaged and has not replied. The few saved before script Version 6 are No answer with these words in the note.
var SENT='Messaged, no reply yet.',WAITD=3;
function waiting(p){var l=p.last;return !!l&&!done(p)&&(l.status==='Messaged'||l.status==='No answer'&&l.note.indexOf(SENT)>=0)}
// Lower number is called sooner. 9 means not due for a call now.
function group(p){
if(done(p))return checkIn(p)?1:9;var l=p.last,n=l?days(D.today,l.day):999;
if(l&&l.status==='Call back'&&l.due)return l.due<=D.today&&n>0?0:9;
if(waiting(p)?n<WAITD:l&&(l.status==='No answer'||l.status==='Call back')?n<1:n<7)return 9;
var d=first(p);return !d?3:d<D.today?1:2}
// Real pledges come first: 0 something to finish or learn, 1 only a habit, 2 a request for help or an unclear entry. A blank type counts as a pledge.
function kind(p){return Math.min.apply(null,p.pledges.map(function(x){var t=x.type||'';return /^(Support|Unclear)/.test(t)?2:t==='Habit'?1:0}).concat(p.pledges.length?[]:[2]))}
// How the cards are sorted. The choice is kept on this phone.
var SORTS=[['pledge','Real pledges first','done'],['due','Earliest due date','cal'],['new','Never called first','phone'],['ask','Requests for help first','spoke'],['name','Name, A to Z','users']];
function sort(){var o=keep('o');return SORTS.some(function(x){return x[0]===o})?o:'pledge'}
// Promised call backs and check-ins stay at the top, except when sorting by name. 9 means not due for a call now.
function turn(p){var g=group(p),o=sort(),k=kind(p);if(g===9)return 9;if(o==='name')return 0;if(g===0||done(p))return -1;return o==='due'?0:o==='new'?(p.last?1:0):o==='ask'?2-k:k}
function order(a,b){var n=a.name.localeCompare(b.name);return turn(a)-turn(b)||(sort()==='name'?n:(sort()==='due'?0:group(a)-group(b))||(first(a)||'9').localeCompare(first(b)||'9')||n)}
// Headings under People follow the same order as the cards.
var ENDS=['Contacted','Fulfilled, check-in to come','Completed, no more follow-up'];
function head(p){var g=group(p),o=sort(),k=kind(p);if(closed(p))return ENDS[2];if(g===9)return ENDS[done(p)?1:0];if(o==='name')return 'A to Z';if(g===0||done(p))return 'Do these first';if(o==='new')return p.last?'Called before':'Never called';if(o!=='due'&&k)return k===1?'Habits':'Requests and unclear';return g===3?'No date yet':g===2?'Coming up':'Date has passed'}
function inView(){return D.people.filter(function(p){return view==='all'||p.plan.indexOf(view)>=0}).sort(order)}
function late(d){return d&&d<=D.today}
function due(d){var n=d?days(D.today,d):0;return !d?'No date yet. Ask for one.':n>0?plural(n,'day')+' overdue, '+nice(d):n===0?'Due today':'Due '+nice(d)}
function lastLine(p){var l=p.last;return l?'Last contact: <b>'+esc(l.by||'someone')+'</b>, '+ago(l.day)+' ('+(waiting(p)?'messaged, no reply yet':esc((l.status||l.channel).toLowerCase()))+')':'Never called'}
function show(){
$('start').hidden=!!(D&&me);$('load').hidden=!!D||!token;document.querySelector('.st0').classList.toggle('vs',!!token&&!D);$('who').hidden=!D||!!me;$('mail').hidden=!!token||!!mail;$('code').hidden=!!token||!mail;$('codeTo').textContent='If '+mail+' can edit the register, a code is on its way. Check Spam too. It lasts 10 minutes.';if(D){callers=D.callers;$('callers').innerHTML=callers.map(function(n){return '<button data-me="'+esc(n)+'">'+esc(n)+'</button>'}).join('')}$('main').hidden=!(D&&me);if(!me||!D)return;
if(!view)view=callers.indexOf(me)>=0?me:'all';
$('change').textContent=me.charAt(0).toUpperCase();$('change').setAttribute('aria-label','You are calling as '+me+'. Change');
var mine=D.people.filter(function(p){return p.last&&p.last.by===me&&p.last.day===D.today}).length;
$('count').textContent=mine?'You have logged '+plural(mine,'person').replace('persons','people')+' today':'None logged by you today';
var names=callers.slice().sort(function(a,b){return (b===me)-(a===me)}).concat('all');
$('seg').innerHTML=names.map(function(v){return '<button data-view="'+v+'" aria-pressed="'+(v===view)+'">'+(v==='all'?'Everyone':v===me?'My list':v+'’s list')+'</button>'}).join('');
var L=inView(),Q=L.filter(function(x){return group(x)<9&&!skipped[id(x)]}),n=L.filter(function(x){return group(x)<9}).length,p=pick&&byId(pick)||Q[0];
$('ttl').textContent=n?n+' to call':'All called';$('seg').style.setProperty('--i',names.indexOf(view));document.querySelector('.tabs').style.setProperty('--i',tab==='card'?0:1);climb(L.filter(function(x){return x.last||done(x)}).length,L.length);
$('card').hidden=tab!=='card';$('ppl').hidden=tab!=='ppl';$('dock').hidden=tab!=='card'||!p;
document.querySelectorAll('[data-tab]').forEach(function(b){b.dataset.tab===tab?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current')});
drawCard(p,n,Q.length);drawList(L)}
// The lit part of the ridge is the share of this list that has been contacted.
var at=null,raf;function climb(a,b){var p=$('climb').querySelector('.lit'),to=b?a/b:0,len=p.getTotalLength(),from=at===null?0:at,t0=performance.now();at=to;p.style.strokeDashoffset=100-to*100;$('climb').setAttribute('aria-label',a+' of '+b+' on this list contacted');
cancelAnimationFrame(raf);(function step(t){var k=Math.min(1,Math.max(0,(t-t0)/900)),q=p.getPointAtLength(len*(from+(to-from)*(1-Math.pow(1-k,3))));$('climb').querySelectorAll('circle').forEach(function(c){c.setAttribute('cx',q.x);c.setAttribute('cy',q.y)});if(k<1)raf=requestAnimationFrame(step)})(t0)}
function drawCard(p,n,q){
var was=cur;cur=p?id(p):null;
if(!p){$('card').innerHTML='<div class="none"><svg class="art" viewBox="0 0 190 150" aria-hidden="true"><circle cx="95" cy="75" r="72" fill="#ffffff14"/><rect x="50" y="40" width="106" height="78" rx="14" fill="#ffffff1f"/><rect x="42" y="32" width="106" height="78" rx="14" fill="#ffffff33"/><rect x="34" y="24" width="106" height="78" rx="14" fill="#8a4be0"/><path d="m66 63 14 14 29-29" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></svg><h2>'+(n?'That is everyone, for now':'Nobody is due on this list')+'</h2><p>'+(n?'You skipped '+plural(n,'person').replace('persons','people')+' on the way.':'Switch lists above, or pick someone under People.')+'</p>'+(n?'<button class="btn" id="again">Go back to them</button>':'')+'</div>';return}
var td=p.last&&p.last.day===D.today,t=p.phones[0];
$('card').innerHTML=(td?'<p class="warn">'+ic('alert')+'<span>Already contacted today by '+esc(p.last.by||'someone')+'.</span></p>':'')+
'<div class="deck '+(q>1?'n2 ':'')+(q>2?'n3':'')+'"><article class="pc glass'+(was&&was!==cur?' in':'')+'"><span class="tag sk">Skip</span><span class="tag lg">Log it</span><h2>'+esc(p.name)+'</h2><div class="st">'+esc(p.state)+'</div>'+
p.pledges.map(function(x){var w=x.what||'No commitment written';return '<p class="vow'+(w.length>150?' l':w.length>70?' m':'')+'">'+esc(w)+'</p><span class="due'+(checkIn(p)||late(x.day)&&!done(p)&&!fresh1(p)?' late':'')+'">'+(checkIn(p)?ic('cal')+'Fulfilled '+nice(p.last.day)+'. Check in':done(p)?ic('done')+(closed(p)?'Completed. No more follow-up':'Fulfilled'+(p.last&&p.last.due?'. Check in on '+nice(p.last.due):'')):ic('cal')+(late(x.day)&&fresh1(p)?'Pledged for '+nice(x.day):due(x.day)))+'</span>'}).join('')+'</article></div>'+
'<div class="row"><div class="hist">'+lastLine(p)+(p.last&&p.last.note?'<br><q>'+esc(p.last.note)+'</q>':'')+(p.notes?'<br>Register note: '+esc(p.notes):'')+'</div><button class="skip" id="skip">Skip'+ic('next')+'</button></div>'+
p.phones.slice(1).map(function(x){return '<div class="more"><a data-ch="Call" href="tel:'+x+'">Call '+sp(x)+'</a><a data-ch="WhatsApp" '+wa(x)+'>WhatsApp</a><a data-ch="Text" '+sms(x)+'>Text</a></div>'}).join('');
$('dock').innerHTML=(t?'<button id="waGo">'+ic('wa')+'WhatsApp</button><a class="call" data-ch="Call" href="tel:'+t+'">'+ic('phone')+'<span>Call<small>'+sp(t)+'</small></span></a><button id="txGo">'+ic('sms')+'Text</button>':'<p class="warn" style="grid-column:1/4;margin:0;align-items:center">'+ic('alert')+'<span>No working phone number in the register.</span></p>')+
'<button id="openLog">'+ic('log')+'Log</button>'}
// On a phone this opens the WhatsApp app itself. The wa.me address stops at a web page first, so only computers use it.
var PHONE=/iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
function wa(n,m){var q=m?'text='+encodeURIComponent(m):'';n='234'+n.slice(1);return PHONE?'href="'+esc('whatsapp://send?phone='+n+(q?'&'+q:''))+'"':'target="_blank" rel="noopener" href="'+esc('https://wa.me/'+n+(q?'?'+q:''))+'"'}
// An ordinary text message, for people who are not on WhatsApp. It opens the phone's own Messages app. Curly quotes and long dashes would make the text cost more, so they go out plain.
function sms(n,m){m=(m||'').replace(/[\u2018\u2019]/g,"'").replace(/[\u201c\u201d]/g,'"').replace(/[\u2013\u2014]/g,'-').replace(/\u2026/g,'...').replace(/\u00a0/g,' ');return 'href="'+esc('sms:+234'+n.slice(1)+(m?(/Android/i.test(navigator.userAgent)?'?':'?&')+'body='+encodeURIComponent(m):''))+'"'}
function sp(t){return t.replace(/(\d{4})(\d{3})(\d{4})/,'$1 $2 $3')}
function row(p){var d=first(p),g=group(p),n=d?days(D.today,d):0,l=p.last,r=p.last&&p.last.day===D.today?[done(p)?'ok':'',esc(waiting(p)?'Messaged':p.last.status==='Contacted'?'Reached':closed(p)?'Completed':p.last.status)+(p.last.at?'<br>'+new Date(p.last.at).toLocaleTimeString('en-GB',{hour:'numeric',minute:'2-digit',hour12:true,timeZone:'Africa/Lagos'}):'')]:waiting(p)?['','Messaged<br>'+ago(l.day)]:checkIn(p)?['late','Check in']:closed(p)?['ok','Completed']:done(p)?['ok','Fulfilled'+(p.last&&p.last.due?'<br>check in '+fmt(p.last.due,{day:'numeric',month:'short'}):'')]:g===9&&l&&l.status==='Call back'&&l.due?['','Call back<br>'+fmt(l.due,{day:'numeric',month:'short'})]:g===9?['',esc(l.status==='No answer'?'No answer':'Contacted')+'<br>'+ago(l.day)]:!d?['','No date']:n>0&&fresh1(p)?['','First call']:n>0?['late',plural(n,'day')+'<br>overdue']:n===0?['late','Today']:['',fmt(d,d.slice(0,4)===D.today.slice(0,4)?{day:'numeric',month:'short'}:{month:'short',year:'numeric'})];
return '<li><button data-pick="'+esc(id(p))+'"><b>'+esc(p.name)+'</b><span class="v">'+(p.last&&p.last.day===D.today&&p.phones[0]?sp(p.phones[0])+', '+esc(p.state):esc(p.state)+': '+esc(p.pledges[0].what||'no commitment written'))+'</span><span class="r '+r[0]+'">'+r[1]+'</span></button></li>'}
function drawList(L){
var q=$('find').value.trim().toLowerCase();
if(q){var R=D.people.filter(function(p){var t=q.replace(/\D/g,'').replace(/^234/,'0');return (p.name+' '+p.state).toLowerCase().indexOf(q)>=0||t.length>2&&p.phones.some(function(x){return x.indexOf(t)>=0})}).sort(order);
$('list').innerHTML=sec(R.length?'Found across every list':'No one by that name or number',R);return}
// Today's calls stay on top, whoever's list they are on, so a missed call that rings back is easy to find.
// People who were messaged and have not replied get their own section, with anyone I messaged on another list.
var W=D.people.filter(function(p){return waiting(p)&&(L.indexOf(p)>=0||p.last.by===me)}).sort(function(a,b){return b.last.at-a.last.at});
var T=D.people.filter(function(p){return p.last&&p.last.day===D.today&&W.indexOf(p)<0}).sort(function(a,b){return b.last.at-a.last.at}),H=[],G={};
L.forEach(function(p){if(T.indexOf(p)>=0||W.indexOf(p)>=0)return;var h=head(p);if(!G[h]){G[h]=[];if(ENDS.indexOf(h)<0)H.push(h)}G[h].push(p)});
$('list').innerHTML=(T.length?sec('Called today',T):'')+(W.length?sec(SENT.slice(0,-1),W):'')+H.concat(ENDS).map(function(h){return G[h]?sec(h,G[h]):''}).join('')}
function sec(h,R){return '<h2 class="gh">'+h+'<span>'+(R.length||'')+'</span></h2>'+(R.length?'<ul class="grp">'+R.map(row).join('')+'</ul>':'')}
function toast(t,u,keep,more){undo=u||null;$('toastX').innerHTML=more||'';$('toastT').textContent=t;$('undo').hidden=!u;$('toast').hidden=false;clearTimeout(timer);if(!keep)timer=setTimeout(function(){$('toast').hidden=true},more?25000:u?9000:5000)}
function lock(b){busy=b;document.querySelectorAll('#sheet button,#sheet textarea').forEach(function(x){x.disabled=b})}
function run(fn,arg,ok,bad){
var used=token,ctl=new AbortController(),t=setTimeout(function(){ctl.abort()},45000);
fetch(API,{method:'POST',redirect:'follow',credentials:'omit',cache:'no-store',signal:ctl.signal,headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({fn:fn,token:used,arg:arg})})
.then(function(r){return r.json()}).then(function(r){clearTimeout(t);return r},function(){clearTimeout(t);return {error:'No connection'}})
.then(function(r){if(r.ok)return ok(r.data);if(r.signin){if(used&&used===token)out0();return}bad((r.error||'No connection').replace(/\.$/,''))})}
// Back to the sign-in screen, with everything from the register cleared off the page.
function out0(){shown=false;joined={};reminded={};draft='';$('photos').innerHTML='';$('photos').classList.remove('on');token='';keep('t','');D=null;me='';view='';pick=cur=out=undo=null;skipped={};lock(false);tab='card';if($('sheet').open)$('sheet').close();$('sheet').innerHTML=$('card').innerHTML=$('list').innerHTML=$('dock').innerHTML=$('toastT').innerHTML='';$('find').value='';$('toast').hidden=true;show()}
function no(i,m){if(m)FX.play('err');$(i).textContent=m;$(i).hidden=!m}
function wait(b,t){var was=b.textContent;b.disabled=true;b.textContent=t;return function(){b.disabled=false;b.textContent=was}}
function ask(e,btn,er){no(er,'');var end=wait(btn,'Sending');run('sendCode',e,function(){end();mail=e;keep('m',e+'|'+Date.now());$('cd').value='';no('cdErr','');show();$('cd').focus()},function(m){end();no(er,m+'.')})}
$('mail').addEventListener('submit',function(e){e.preventDefault();var v=$('em').value.trim();if(!/^\S+@\S+\.\S+$/.test(v))return no('emErr','Type your full email address.');ask(v,$('emGo'),'emErr')});
$('code').addEventListener('submit',function(e){e.preventDefault();if($('cdGo').disabled)return;var v=$('cd').value.replace(/\D/g,'');if(v.length!==6)return no('cdErr','The code has 6 digits.');no('cdErr','');var end=wait($('cdGo'),'Checking');
run('checkCode',{email:mail,code:v},function(d){end();token=d.token;keep('t',token);mail='';keep('m','');$('cd').value='';opening();show();load()},function(m){end();no('cdErr',m+'.')})});
$('cd').addEventListener('input',function(){if(this.value.replace(/\D/g,'').length===6)$('code').requestSubmit()});
// Shown while the register opens: a new one each time, and none comes back until all have been seen. Scripture: Berean Standard Bible (public domain). Add a quote only after finding its real source.
var LINES=[
["In the last days the mountain of the house of the LORD will be established as the chief of the mountains; it will be raised above the hills, and all nations will stream to it.", "Isaiah 2:2"],
["When you make a vow to God, do not delay in fulfilling it.", "Ecclesiastes 5:4"],
["It is better not to vow than to make a vow and not fulfill it.", "Ecclesiastes 5:5"],
["Whatever you find to do with your hands, do it with all your might.", "Ecclesiastes 9:10"],
["Two are better than one, because they have a good return for their labor.", "Ecclesiastes 4:9"],
["Be doers of the word, and not hearers only.", "James 1:22"],
["Faith by itself, if it does not result in action, is dead.", "James 2:17"],
["Write down this vision and clearly inscribe it on tablets, so that a herald may run with it.", "Habakkuk 2:2"],
["Though it lingers, wait for it, since it will surely come and will not delay.", "Habakkuk 2:3"],
["Commit your works to the LORD and your plans will be achieved.", "Proverbs 16:3"],
["There is profit in all labor, but mere talk leads only to poverty.", "Proverbs 14:23"],
["As iron sharpens iron, so one man sharpens another.", "Proverbs 27:17"],
["I am doing a great work and cannot come down.", "Nehemiah 6:3"],
["You are the light of the world. A city on a hill cannot be hidden.", "Matthew 5:14"],
["Well done, good and faithful servant! You have been faithful with a few things; I will put you in charge of many things.", "Matthew 25:21"],
["Always excel in the work of the Lord, because you know that your labor in the Lord is not in vain.", "1 Corinthians 15:58"],
["Now finish the work, so that you may complete it just as eagerly as you began.", "2 Corinthians 8:11"],
["See to it that you complete the ministry you have received in the Lord.", "Colossians 4:17"],
["Let us not grow weary in well-doing, for in due time we will reap a harvest if we do not give up.", "Galatians 6:9"],
["It is God who works in you to will and to act on behalf of His good purpose.", "Philippians 2:13"],
["I press on toward the goal to win the prize of God’s heavenly calling in Christ Jesus.", "Philippians 3:14"],
["I will fulfill my vows to the LORD in the presence of all His people.", "Psalm 116:14"],
["Which of you, wishing to build a tower, does not first sit down and count the cost?", "Luke 14:28"],
["Whoever is faithful with very little will also be faithful with much.", "Luke 16:10"],
["My food is to do the will of Him who sent Me and to finish His work.", "John 4:34"],
["I have glorified You on earth by accomplishing the work You gave Me to do.", "John 17:4"],
["Let us consider how to spur one another on to love and good deeds.", "Hebrews 10:24"],
["We are God’s workmanship, created in Christ Jesus to do good works.", "Ephesians 2:10"],
["I have fought the good fight, I have finished the race, I have kept the faith.", "2 Timothy 4:7"],
["Be careful to follow through on what comes from your lips.", "Deuteronomy 23:23"],
["From impartation to execution.", "The Pledge"],
["We count fulfilled assignments, not attendance.", "The Pledge"],
["Well done is better than well said.", "Benjamin Franklin, 1737"],
["No gains without pains.", "Benjamin Franklin, 1745"],
["Dost thou love life? Then do not squander time; for that’s the stuff life is made of.", "Benjamin Franklin, 1746"],
["Expect great things; attempt great things.", "William Carey, missionary, 1792"],
["I attribute my success to this: I never gave or took an excuse.", "Florence Nightingale, 1861"],
["If there is no struggle, there is no progress.", "Frederick Douglass, 1857"],
["Cast down your bucket where you are.", "Booker T. Washington, 1895"],
["We face neither East nor West; we face forward.", "Kwame Nkrumah"],
["We must dare to invent the future.", "Thomas Sankara, 1985"],
["While we are postponing, life speeds by.", "Seneca"],
["Begin at once to live, and count each separate day as a separate life.", "Seneca"],
["No longer talk at all about the kind of man that a good man ought to be, but be such.", "Marcus Aurelius"],
["Suit the action to the word, the word to the action.", "William Shakespeare, Hamlet"],
["Let us, then, be up and doing, with a heart for any fate.", "Henry Wadsworth Longfellow, 1838"],
["To strive, to seek, to find, and not to yield.", "Alfred Tennyson, 1842"],
["Nothing great was ever achieved without enthusiasm.", "Ralph Waldo Emerson, 1841"],
["The journey of a thousand li commenced with a single step.", "Lao Tzu"],
["The credit belongs to the man who is actually in the arena.", "Theodore Roosevelt, 1910"]
],shownAt=0;
function verse(){var q=keep('q').split(',').filter(function(x){return x!==''&&LINES[+x]}),last=keep('l');
if(!q.length){q=LINES.map(function(_,i){return i});for(var i=q.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=q[i];q[i]=q[j];q[j]=t}if(String(q[0])===last)q.push(q.shift())}
var n=+q.shift(),x=LINES[n];keep('q',q.join(','));keep('l',String(n));shownAt=Date.now();$('verse').innerHTML='<p'+(x[0].length>95?' class="s"':'')+'>'+esc(x[0])+'</p><cite>'+esc(x[1])+'</cite>'}
function opening(){verse();$('load').innerHTML='Opening the register<div class="dots"></div>'}
function load(quiet){run('getData',undefined,function(d){setTimeout(function(){if(busy||!token)return;D=d;photos();if(!me)me=d.me;if(quiet&&cur&&byId(cur))pick=cur;show()},quiet?0:Math.max(0,shownAt+3500-Date.now()))},
function(m){if(!quiet)$('load').innerHTML='The register did not open. '+esc(m)+'.<br><button id="retry" class="btn" >Try again</button>'})}
// The team photos are stored locked. The key only comes with the register, after sign-in.
var shown=false;function photos(){if(shown||!D.photoKey||!crypto.subtle)return;shown=true;
var raw=Uint8Array.from(atob(D.photoKey.replace(/-/g,'+').replace(/_/g,'/')),function(c){return c.charCodeAt(0)});
crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt']).then(function(k){return Promise.all([1,2,3].map(function(n){return fetch('p'+n+'.bin').then(function(r){return r.arrayBuffer()}).then(function(b){return crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12)},k,b.slice(12))})}))})
.then(function(L){if(!token)return;L.forEach(function(b,n){var m=new Image();m.alt='';m.style.setProperty('--t',['19%','-6%','20%'][n]);m.style.animationDelay=n*9+'s';m.src=URL.createObjectURL(new Blob([b],{type:'image/jpeg'}));$('photos').appendChild(m)});$('photos').classList.add('on')}).catch(function(){shown=false})}
// WhatsApp lets nobody be added without tapping Join, so this opens their chat with the link typed in, ready to send.
function hello(p){var w=p.name.split(' ');return w.length>1&&/^(pst|pastor|rev|reverend|evang|evangelist|apostle|prophet|bishop|deacon|deaconess|elder|mr|mrs|miss|ms|dr|engr|barr|bro|brother|sis|sister|min|minister)\.?$/i.test(w[0])?p.name:w[0]}
// Each state has its own group link. Anyone without one gets the community link.
function waGroup(p){var L=D.links||{},n=p.home||(p.state==='Other States'?'':p.state),k=Object.keys(L).filter(function(x){return n&&x.toLowerCase()===n.toLowerCase()})[0];return k?{n:k,l:L[k]}:L['*']?{n:'',l:L['*']}:{n:n,l:''}}
function comLink(p,G,go){return (go||wa)(p.phones[0],'Hello '+hello(p)+', this is '+me+' from The Pledge. Here is the link to our '+(G.n?G.n+' WhatsApp group':'WhatsApp community')+': '+G.l+'\n\nTap it, then tap Join.')}
// The reminder is typed into their chat. The caller reads it, changes it if need be, and presses Send.
function when(d){return fmt(d,d.slice(0,4)===D.today.slice(0,4)?{day:'numeric',month:'long'}:{day:'numeric',month:'long',year:'numeric'})}
function remText(p){var L=p.pledges.filter(function(x){return x.what}).map(function(x){return {w:x.what.replace(/\s+/g,' ').replace(/[\s.,;]+$/,''),d:x.day}}),a=L[0],t='Hello '+hello(p)+', this is '+me+' from The Pledge. ';
// Some lines are our own notes about the person ("Needs help with...", "Unclear"), so they must never be quoted back to them.
if(L.some(function(x){return /^(needs?|requires?|unclear|new convert|makes|made|instructed|wants?|is|has)\b/i.test(x.w)||/\b(his|her|him|their|them|they|he|she)\b|\?/i.test(x.w)}))return t+'I am checking on you since you filled the pledge form. How have you been doing?';
if(!a)return t+'You made a commitment with us. How far have you gone with it?';
if(L.length>1)return t+'You made these commitments:\n\n'+L.map(function(x,i){return (i+1)+'. '+x.w+(x.d?' ('+when(x.d)+')':'')}).join('\n')+'\n\nHow far have you gone with them?';
// Only a line that begins with "To" and speaks of nobody as I or my can join the sentence. Any other is quoted as written.
var j=/^to\s/i.test(a.w)&&!/\b(i|i'm|my|me|mine|myself|we|our|us)\b/i.test(a.w)&&!/[.!?;:]/.test(a.w),n=a.d?days(D.today,a.d):0;
t+=j?'You made a commitment to '+a.w.slice(3).trim():'You made this commitment: "'+a.w+'"';
return t+(!a.d?'. When do you hope to finish it?':(j?', and your':'. Your')+' date '+(n>0?'was '+when(a.d):n===0?'is today, '+when(a.d):'is '+when(a.d))+'. How far have you gone with it?')}
function checkText(p){return 'Hello '+hello(p)+', this is '+me+' from The Pledge. You told us that you fulfilled your pledge, and we thank God for that. Are you still going? And what is your next pledge?'}
// The WhatsApp button and the small Text button open the same choices, one for each app.
function msgSheet(tx){var p=byId(cur);if(!p||!p.phones[0])return;var go=tx?sms:wa,by=' data-by="'+(tx?'Text':'WhatsApp')+'" ',G=waGroup(p),g=(G.n?esc(G.n)+' ':'')+(tx?'WhatsApp ':'')+(G.n?'group':'community');function row(a,i,h,t){return a+' class="opt">'+ic(i)+'<span><b>'+h+'</b><small>'+t+'</small></span>'}
$('sheet').innerHTML='<div class="sh"><div class="top"><h2 id="shT">'+(tx?'Text ':'WhatsApp ')+esc(p.name)+'</h2><button class="x" id="shX" aria-label="Close">'+ic('cross')+'</button></div>'+
(checkIn(p)?row('<a data-rem="1"'+by+go(p.phones[0],checkText(p)),'cal','Send a check-in',esc(checkText(p)))+'</a>':done(p)?'':row('<a data-rem="1"'+by+go(p.phones[0],remText(p)),'cal','Send a reminder',esc(remText(p)))+'</a>')+
(G.l?row('<a data-com="1"'+by+comLink(p,G,go),'users','Send the '+g+' link','They tap it, then tap Join')+'</a>':row('<button data-com="0"','users','Send the '+g+' link','No link saved yet. Tap to add it')+'</button>')+
row('<a data-ch="'+(tx?'Text':'WhatsApp')+'" '+go(p.phones[0]),tx?'sms':'wa',tx?'Just open Messages':'Just open the chat','Write your own message')+'</a></div>';if(!$('sheet').open)$('sheet').showModal()}
// One message for the groups. WhatsApp itself asks which chats it should go to.
var draft='';
function anyChat(m){var q='send?text='+encodeURIComponent(m);return PHONE?'whatsapp://'+q:'https://api.whatsapp.com/'+q}
function groupSheet(){var N=Object.keys(D.links||{}).map(function(k){return k==='*'?'Community':k});
$('sheet').innerHTML='<div class="sh"><div class="top"><h2 id="shT">Message the groups</h2><button class="x" id="shX" aria-label="Close">'+ic('cross')+'</button></div><p style="color:var(--mut);margin-bottom:10px">Write it once. WhatsApp opens next: tick '+(N.length?esc(N.join(', ')):'your groups')+', then press Send.</p><textarea id="gm" rows="7" maxlength="3000" placeholder="Type your message" aria-label="Message for the groups">'+esc(draft)+'</textarea><p class="err" id="err" role="alert" hidden></p><button class="go" id="gmGo">Choose groups in WhatsApp</button></div>';if(!$('sheet').open)$('sheet').showModal()}
function sendGroups(){draft=$('gm').value.trim();if(!draft)return err('Type your message first.');err('');var u=anyChat(draft);if(PHONE)location.href=u;else window.open(u,'_blank','noopener')}
var joined={},reminded={};
// Straight after a good call, offer the group link if it has not gone out yet. The call is already logged, so nothing more is asked.
function askLink(p,k,note){var G=waGroup(p);return !p.phones[0]||!G.l||joined[k]||/WhatsApp invite sent/.test(note+(p.last?p.last.note:''))?'':'<a id="lateLink" data-k="'+esc(k)+'" '+comLink(p,G)+'>Send group link</a>'}
// Someone fulfilled stays fulfilled: a message to them must not lead to a new result.
function away(){var p=byId(cur);pick=cur;if(!done(p)||checkIn(p))out=cur}
function sentNote(k){return (joined[k]?'WhatsApp invite sent. ':'')+(reminded[k]?'Reminder sent. ':'')}
function linkSheet(){var L=D.links||{},N=[];(D.states||[]).concat(Object.keys(L),D.people.map(function(p){return p.home})).forEach(function(n){if(n&&n!=='*'&&n!=='Other States'&&!N.some(function(x){return x.toLowerCase()===n.toLowerCase()}))N.push(n)});
$('sheet').innerHTML='<div class="sh"><div class="top"><h2 id="shT">WhatsApp group links</h2><button class="x" id="shX" aria-label="Close">'+ic('cross')+'</button></div><p style="color:var(--mut);margin-bottom:4px">In WhatsApp, open the group, tap its name, then Invite to group via link, then Copy link. You do this once for everyone.</p>'+N.concat('*').map(function(n){return '<label class="gl">'+(n==='*'?'Everyone else (community link)':esc(n))+'<input data-link="'+esc(n)+'" inputmode="url" autocapitalize="none" autocomplete="off" placeholder="https://chat.whatsapp.com/..." value="'+esc(L[n]||'')+'"></label>'}).join('')+'<p class="err" id="err" role="alert" hidden></p><button class="go" id="comGo">Save links</button></div>';if(!$('sheet').open)$('sheet').showModal()}
function saveLink(){var end=wait($('comGo'),'Saving'),v={};err('');document.querySelectorAll('[data-link]').forEach(function(i){v[i.dataset.link]=i.value.trim()});run('setLink',v,function(l){end();D.links=l;$('sheet').close();show();FX.play('ok');toast('Group links saved')},function(m){end();err(m+'.')})}
function sheet(){var p=byId(cur);if(!p||$('sheet').open)return;sid=cur;pick=cur;rid=Array.from(crypto.getRandomValues(new Uint32Array(3))).join('-');var f=p.name.split(' ')[0];
$('sheet').innerHTML='<div class="sh"><div class="top"><h2 id="shT">How did it go with '+esc(p.name)+'?</h2><button class="x" id="shX" aria-label="Close">'+ic('cross')+'</button></div>'+
'<div class="seg" role="group" aria-label="How you made contact"><button data-via="Call">Call</button><button data-via="WhatsApp">WhatsApp</button><button data-via="Text">Text</button></div>'+
'<textarea id="note" rows="2" maxlength="1000" placeholder="Add a note (optional)" aria-label="Note, optional">'+sentNote(cur)+'</textarea>'+
'<div class="tiles">'+(done(p)?[closed(p)?['checked','done','New pledge','They made another one']:['checked','done','Still going','Add their next pledge'],['stopped','miss','They stopped','Back on the list'],['notyet','miss','No answer','Try again tomorrow'],['callback','cal','Call back','Choose the day']]:[['messaged','sms','Messaged, no reply yet','Back on the list in '+WAITD+' days'],['reached','spoke','Reached','You spoke. Not done yet'],['noanswer','miss','No answer','Back on the list tomorrow'],['callback','cal','Call back','Choose the day'],['fulfilled','done','Fulfilled','The pledge is done']]).map(function(o){return '<button class="tile" data-out="'+o[0]+'">'+ic(o[1])+'<div><b>'+o[2]+'</b><span>'+o[3]+'</span></div></button>'}).join('')+'</div>'+
'<div id="cb" hidden><div class="days">'+[[1,'Tomorrow'],[3,'In 3 days'],[7,'Next week']].map(function(x){return '<button data-due="'+plus(x[0])+'">'+x[1]+'<small>'+fmt(plus(x[0]),{weekday:'short',day:'numeric',month:'short'})+'</small></button>'}).join('')+'</div><div class="pick"><label>Another day<input type="date" id="due" min="'+D.today+'"></label><button id="cbGo">Save</button></div></div><div id="st2" hidden></div><button class="ln rmv" id="rmAsk">'+ic('cross')+'Remove from the register</button><p class="err" id="err" role="alert" hidden></p></div>';
via(channel);$('sheet').showModal();$('sheet').focus()}
// Second step for some results: a new date, how long a habit has held, the testimony, or the next pledge.
function chips(L,a){return '<div class="days">'+L.map(function(n){return '<button data-'+a+'="'+plus(n)+'">'+({14:'2 weeks',30:'1 month',90:'3 months'})[n]+'<small>'+fmt(plus(n),{day:'numeric',month:'short',year:'numeric'})+'</small></button>'}).join('')+'</div>'}
function step(h){var s=$('st2'),q=$('rmAsk');err('');if(q)q.hidden=true;s.innerHTML=h;s.hidden=false;document.querySelector('.tiles').hidden=true;$('cb').hidden=true;s.scrollIntoView({block:'nearest'})}
function askDate(p){var d=first(p),ahead=d&&d>D.today&&!done(p);step((ahead?'<h3>Is their date still '+nice(d)+'?</h3><button class="opt" data-nd="">'+ic('done')+'<span><b>Yes, keep the same date</b><small>Your call and note are saved</small></span></button><h3>No, they moved it to</h3>':'<h3>When will they get it done now?</h3>')+chips([14,30,90],'nd')+'<div class="pick"><label>Another day<input type="date" id="nd" min="'+D.today+'"></label><button id="ndGo">Save</button></div>'+(ahead?'':'<button class="ln" data-nd="">'+(d?'Keep the old date':'No date yet')+'</button>'))}
function askHabit(){step('<h3>This is a habit. How long have they kept it up?</h3><button class="opt" id="hYes">'+ic('done')+'<span><b>30 days or more</b><small>It counts as fulfilled</small></span></button><button class="opt" data-due="'+plus(30)+'">'+ic('cal')+'<span><b>Less than 30 days</b><small>Saves as a call back on '+nice(plus(30))+'</small></span></button>')}
function askStory(){step('<h3>What is their testimony?</h3><textarea id="story" rows="4" maxlength="2000" placeholder="1 or 2 lines is enough. You can leave it blank." aria-label="Their testimony">'+esc($('note').value.replace(/(WhatsApp invite|Reminder) sent\. /g,''))+'</textarea><button class="go" id="stGo">Save, check in after 30 days</button><button class="ln" id="stEnd">Save, no more follow-up</button>')}
function askNext(){step('<h3>What is their next pledge?</h3><textarea id="nx" rows="2" maxlength="500" placeholder="Leave it blank if they have none" aria-label="Their next pledge"></textarea><div class="pick"><label>By when<input type="date" id="nxd" min="'+D.today+'"></label></div><button class="go" id="nxGo">Save</button>')}
// Takes someone off the app and the register for good. A copy goes to the Removed tab, so Undo can put them back.
function askRemove(){var p=byId(sid);if(!p)return;step('<h3>Remove '+esc(p.name)+' from the register?</h3><p class="rmTxt">They come off this app and off the '+esc(p.state)+' tab, with every call logged for them and any next pledge. A copy goes to the Removed tab in the register, and you can undo it straight after.</p><button class="go rmGo" id="rmGo">Yes, remove '+esc(p.name.split(' ')[0])+'</button><button class="ln" id="rmNo">No, keep them</button>')}
function takeOff(){if(busy)return;var k=sid,p=byId(k);if(!p)return;var b=$('rmGo'),bt=b.textContent;lock(true);err('');b.textContent='Removing';
run('removePerson',{state:p.state,name:p.name},function(r){lock(false);$('sheet').close();channel='Call';fly(function(){D=r.data;pick=null;delete skipped[k];show();$('scroll').scrollTop=0},true);FX.play('left');toast(r.undo.name+' removed from the register',r.undo)},
function(m){lock(false);b.textContent=bt;err('Not removed. '+m+'.')})}
function pickOut(o){var p=byId(sid);
if(o==='reached'||o==='stopped')askDate(p);else if(o==='fulfilled')habit(p)?askHabit():askStory();else if(o==='checked')askNext();else if(o==='notyet'){$('note').value=('No answer. '+$('note').value).trim();save('later',plus(1))}else save(o)}
function via(c){channel=c;var s=document.querySelector('.sh .seg');if(s){s.style.setProperty('--n',3);s.style.setProperty('--i',['Call','WhatsApp','Text'].indexOf(c))}document.querySelectorAll('[data-via]').forEach(function(b){b.setAttribute('aria-pressed',b.dataset.via===c)})}
function err(m){if(m)FX.play('err');$('err').textContent=m;$('err').hidden=!m}
function fly(then,up){var c=document.querySelector('.pc');if(!c)return then();c.style.transform='';c.style.transition='';void c.offsetWidth;c.classList.add('out');if(up)c.classList.add('up');setTimeout(then,matchMedia('(prefers-reduced-motion:reduce)').matches?0:280)}
function save(o,d,more){if(busy)return;var k=sid,p=byId(k),was=done(p);if(was&&o==='callback')o='later';var won=o==='fulfilled'||o==='checked'&&!was,nm={messaged:'Messaged',reached:'Reached',noanswer:'No answer',callback:'Call back',fulfilled:'Fulfilled',checked:won?'Completed':'Check-in',later:'Check in again'}[o],note=$('note').value;if(o==='messaged'&&channel==='Call')channel='WhatsApp';var b=document.querySelector('#st2:not([hidden]) .go,#st2:not([hidden]) h3')||document.querySelector('[data-out='+(o==='later'?'callback':o)+'] b'),bt=b.textContent,q={state:p.state,name:p.name,by:me,channel:channel,note:note,outcome:o,due:d||'',rid:rid};for(var i in more||{})q[i]=more[i];
lock(true);err('');b.textContent='Saving';
run('saveCall',q,function(r){lock(false);$('sheet').close();channel='Call';fly(function(){D=r.data;pick=null;skipped[k]=1;show();$('scroll').scrollTop=0},true);if(won)FX.fireworks('Pledge fulfilled',p.name);else FX.play(o==='checked'?'reached':o==='later'?'callback':o==='messaged'?'noanswer':o);toast(p.name+': '+nm+' saved',r.undo,false,o==='reached'||won?askLink(p,k,note):'')},
function(m){lock(false);b.textContent=bt;err('Not saved. '+m+'. Your note is still here, so tap again.')})}
function setMe(n){n=n.trim();if(!n)return;callers.forEach(function(c){if(c.toLowerCase()===n.replace(/\s/g,'').toLowerCase())n=c});me=n;view='';pick=null;run('setMe',n,function(){},function(){});show()}
// Kept on this phone. The ring/silent switch on the side of an iPhone also silences the app.
function sound(){var off=keep('s')==='off';FX.mute(off);$('snd').textContent=off?'Turn sounds on':'Turn sounds off'}
function skip(){FX.play('left');skipped[cur]=1;fly(function(){pick=null;show();$('scroll').scrollTop=0})}
document.addEventListener('click',function(e){
var t=e.target.closest('button,a');if(!t){if(e.target===$('sheet')&&!busy)$('sheet').close();return}var d=t.dataset;
// Shut the choices as WhatsApp or Messages opens, so the result sheet can show on the way back.
if(t.classList.contains('opt')&&t.href)setTimeout(function(){$('sheet').close()},0);
if(d.me)setMe(d.me);else if(t.id==='otherGo')setMe($('other').value);
else if(t.id==='change'){me='';show()}
else if(d.tab){tab=d.tab;show();$('scroll').scrollTop=0}
else if(d.view){view=d.view;pick=null;$('find').value='';show();$('scroll').scrollTop=0}
else if(d.ch){channel=d.ch;away()}
else if(t.id==='lateLink'){joined[d.k]=1;setTimeout(function(){$('toast').hidden=true},0)}
else if(d.com==='1'){joined[cur]=1;channel=d.by;away()}
else if(d.rem){reminded[cur]=1;channel=d.by;away()}
else if(d.com||t.id==='setCom')linkSheet();
else if(t.id==='waGo'||t.id==='txGo')msgSheet(t.id==='txGo');
else if(t.id==='toGroups')groupSheet();
else if(t.id==='gmGo')sendGroups();
else if(t.id==='comGo')saveLink();
else if(d.via)via(d.via);
else if(t.id==='openLog')sheet();
else if(t.id==='shX')$('sheet').close();
else if(t.id==='rmAsk')askRemove();else if(t.id==='rmGo')takeOff();else if(t.id==='rmNo'){$('sheet').close();sheet()}
else if(d.out==='callback'){t.classList.add('sel');$('cb').hidden=false;$('cb').scrollIntoView({block:'nearest'})}
else if(d.out)pickOut(d.out);else if(d.due)save('callback',d.due);
else if(d.nd!==undefined)save('reached','',{newDay:d.nd});else if(t.id==='ndGo')$('nd').value?save('reached','',{newDay:$('nd').value}):err('Choose a day first.');
else if(t.id==='hYes')askStory();else if(t.id==='stEnd')save('checked','',{testimony:$('story').value});else if(t.id==='stGo')save('fulfilled','',{testimony:$('story').value});
else if(t.id==='nxGo')$('nxd').value&&!$('nx').value.trim()?err('Type the next pledge too.'):save('checked','',{nextWhat:$('nx').value,nextDay:$('nxd').value});
else if(t.id==='cbGo')$('due').value?save('callback',$('due').value):err('Choose a day first.');
else if(t.id==='skip')skip();
else if(t.id==='again'){skipped={};show()}
else if(d.pick){pick=d.pick;tab='card';show();$('scroll').scrollTop=0}
else if(t.id==='undo'&&undo){var u=undo;toast('Undoing',null,true);run(u.rm?'restorePerson':'undoCall',u,function(x){D=x;pick=u.state+'|'+u.name;delete skipped[pick];tab='card';show();$('scroll').scrollTop=0;toast(u.rm?u.name+' is back on the register':'Undone')},function(m){toast(m,null,true)})}
else if(t.id==='retry'){opening();load()}
else if(t.id==='snd'){keep('s',keep('s')?'':'off');sound();FX.play('ok')}
else if(t.id==='signOut'){run('signOut',null,function(){},function(){});out0()}
else if(t.id==='again2')ask(mail,t,'cdErr');
else if(t.id==='back'){$('em').value=mail;mail='';keep('m','');show()}});
// Drag the card: left skips, right opens the result sheet. The light on the glass and the hills follow the finger.
var sx=null,sy,dx=0,el;
function shift(v){$('scene').style.setProperty('--x',v)}
function light(e){var r=el.getBoundingClientRect();el.style.setProperty('--mx',e.clientX-r.left+'px');el.style.setProperty('--my',e.clientY-r.top+'px')}
document.addEventListener('pointerdown',function(e){el=e.target.closest('.pc');if(el){sx=e.clientX;sy=e.clientY;dx=0;el.style.transition='none';el.classList.remove('in');light(e)}});
document.addEventListener('pointermove',function(e){if(sx===null)return;var x=e.clientX-sx;if(!dx&&Math.abs(e.clientY-sy)>=Math.abs(x))return;dx=x||.1;light(e);shift(dx);
el.style.transform='translateX('+dx+'px) rotate('+dx/22+'deg)';el.querySelector('.sk').style.opacity=Math.min(1,Math.max(0,-dx/90));el.querySelector('.lg').style.opacity=Math.min(1,Math.max(0,dx/90))});
function drop(e){if(sx===null)return;sx=null;shift(0);var go=e.type==='pointerup'?dx:0;if(go<-90)return skip();
el.style.transition='transform .5s cubic-bezier(.2,.9,.25,1.25)';el.style.transform='';el.querySelectorAll('.tag').forEach(function(t){t.style.opacity=0});if(go>90){FX.play('right');sheet()}}
document.addEventListener('pointerup',drop);document.addEventListener('pointercancel',drop);
// The small Sort button and its menu.
function sortUi(open){var o=sort(),b=$('sort'),m=$('sortM'),x=SORTS.filter(function(x){return x[0]===o})[0];b.innerHTML=ic(x[2])+'<span>'+x[1]+'</span><i class="cv" aria-hidden="true"></i>';b.setAttribute('aria-label','Sort by: '+x[1]);b.setAttribute('aria-expanded',!!open);
if(open)m.innerHTML=SORTS.map(function(x){return '<button role="menuitemradio" data-sort="'+x[0]+'" aria-checked="'+(x[0]===o)+'">'+ic(x[2])+'<span>'+x[1]+'</span></button>'}).join('');m.hidden=!open;if(open)m.querySelector('[aria-checked=true]').focus({preventScroll:true})}
document.addEventListener('click',function(e){var t=e.target.closest('#sort,[data-sort]');if(t&&t.id==='sort')return sortUi($('sortM').hidden);if(t){keep('o',t.dataset.sort);pick=null;skipped={};FX.play('ok');show();$('scroll').scrollTop=0}if(!$('sortM').hidden)sortUi(false)});
document.addEventListener('keydown',function(e){if($('sortM').hidden)return;if(e.key==='Escape'){sortUi(false);$('sort').focus()}var L=[].slice.call($('sortM').children),i=L.indexOf(document.activeElement),n=e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0;if(n){e.preventDefault();L[(i+n+L.length)%L.length].focus()}});
sortUi(false);
$('find').addEventListener('input',function(){drawList(inView())});
$('other').addEventListener('keydown',function(e){if(e.key==='Enter')setMe(this.value)});
document.addEventListener('input',function(e){if(e.target.id==='gm'){draft=e.target.value;err('')}});
// Coming back from the phone or WhatsApp opens the result sheet by itself.
document.addEventListener('visibilitychange',function(){if(document.hidden||!D)return;if(out){cur=out;out=null;sheet()}else if(!busy&&!$('sheet').open)load(true)});
// The phone keeps an old copy of the page for a while, so ask for the newest one on opening and on every return.
var VER=(document.querySelector('script[src^="app.js"]').src.match(/v=(\d+)/)||[])[1],looked=0;
function fresh(){if(Date.now()-looked<6e4)return;looked=Date.now();fetch(location.pathname,{cache:'reload'}).then(function(r){return r.ok?r.text():''}).then(function(h){var n=(h.match(/app\.js\?v=(\d+)/)||[])[1];
if(!n||+n<=+VER||busy||out||$('sheet').open||draft||$('cd').value||$('em').value)return;try{if(sessionStorage.getItem('pc_v')===n)return;sessionStorage.setItem('pc_v',n)}catch(e){return}location.reload()}).catch(function(){})}
document.addEventListener('visibilitychange',function(){if(!document.hidden)fresh()});
sound();if(token)opening();show();if(token)load();fresh();
