// Sounds and fireworks. Every sound is made here in code, so there is no recording to load and none of it is anyone else's music.
var FX=(function(){
var ctx,out,hall,muted=false,D4=293.66;
function hz(n){return D4*Math.pow(2,n/12)}                    // n = semitones above D4
function wire(c){var m=c.createGain(),k=c.createDynamicsCompressor(),v=c.createConvolver(),w=c.createGain(),n=c.sampleRate*1.8|0,b=c.createBuffer(2,n,c.sampleRate);
m.gain.value=1.7;k.threshold.value=-10;k.ratio.value=8;w.gain.value=.35;
for(var h=0;h<2;h++){var d=b.getChannelData(h);for(var i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,3)}
v.buffer=b;v.normalize=true;v.connect(w);w.connect(m);m.connect(k);k.connect(c.destination);return {c:c,out:m,hall:v}}
function note(r,f,t,d,g,type,wet){var c=r.c,o=c.createOscillator(),a=c.createGain();o.type=type||'sine';o.frequency.value=f;
a.gain.setValueAtTime(0,t);a.gain.linearRampToValueAtTime(g,t+.006);a.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(a);a.connect(r.out);if(wet)a.connect(r.hall);o.start(t);o.stop(t+d+.02)}
function bell(r,f,t,d,g){note(r,f,t,d,g,'sine',1);note(r,f*2,t,d*.6,g*.35,'sine',1);note(r,f*3.01,t,d*.3,g*.15,'sine',1)}
function brass(r,f,t,d,g){var c=r.c,a=c.createGain(),l=c.createBiquadFilter();l.type='lowpass';l.Q.value=.6;l.frequency.setValueAtTime(f*1.5,t);l.frequency.linearRampToValueAtTime(Math.min(f*6,5200),t+.07);l.frequency.exponentialRampToValueAtTime(f*2,t+d);
a.gain.setValueAtTime(0,t);a.gain.linearRampToValueAtTime(g,t+.035);a.gain.setValueAtTime(g*.8,t+d*.6);a.gain.exponentialRampToValueAtTime(.0001,t+d+.25);l.connect(a);a.connect(r.out);a.connect(r.hall);
[-5,5].forEach(function(e){var o=c.createOscillator();o.type='sawtooth';o.frequency.value=f;o.detune.value=e;o.connect(l);o.start(t);o.stop(t+d+.3)})}
function hiss(r,t,d,g,type,f0,f1,q,wet){var c=r.c,n=Math.ceil(c.sampleRate*d),b=c.createBuffer(1,n,c.sampleRate),x=b.getChannelData(0);for(var i=0;i<n;i++)x[i]=Math.random()*2-1;
var s=c.createBufferSource(),l=c.createBiquadFilter(),a=c.createGain();s.buffer=b;l.type=type;l.Q.value=q||.8;l.frequency.setValueAtTime(f0,t);l.frequency.exponentialRampToValueAtTime(f1,t+d);
a.gain.setValueAtTime(.0001,t);a.gain.exponentialRampToValueAtTime(g,t+Math.min(.09,d*.35));a.gain.exponentialRampToValueAtTime(.0001,t+d);s.connect(l);l.connect(a);a.connect(r.out);if(wet)a.connect(r.hall);s.start(t)}
function slide(r,f0,f1,t,d,g){var o=r.c.createOscillator(),a=r.c.createGain();o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+d);a.gain.setValueAtTime(g,t);a.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(a);a.connect(r.out);o.start(t);o.stop(t+d+.02)}
// Rockets: [leaves the ground, bursts, across, up, colour]. Sound and picture both follow this one list.
var ROCKETS=[[.1,.75,.5,.3,'#ffd873'],[.75,1.35,.24,.42,'#d3a6ff'],[1.05,1.7,.77,.36,'#ffffff'],[1.5,2.2,.38,.22,'#ff9ec4'],[1.85,2.5,.66,.26,'#ffd873'],[2.15,2.8,.5,.4,'#b779ff'],[2.3,2.95,.18,.24,'#ffffff'],[2.4,3.05,.83,.22,'#ffd873']];
var S={
tap:function(r,t){note(r,hz(12),t,.07,.13);note(r,hz(24),t,.03,.04)},
tab:function(r,t){note(r,hz(7),t,.08,.11);note(r,hz(14),t+.035,.1,.1)},
open:function(r,t){note(r,hz(7),t,.12,.1);note(r,hz(12),t+.055,.18,.11)},
close:function(r,t){note(r,hz(12),t,.1,.1);note(r,hz(7),t+.055,.14,.09)},
left:function(r,t){hiss(r,t,.26,.3,'bandpass',2600,500,1.1);note(r,hz(2),t+.1,.14,.05)},
right:function(r,t){hiss(r,t,.26,.3,'bandpass',500,2900,1.1);note(r,hz(14),t+.12,.18,.07)},
reached:function(r,t){bell(r,hz(12),t,.5,.13);bell(r,hz(19),t+.1,.8,.15)},
noanswer:function(r,t){note(r,hz(4),t,.22,.13,'triangle');note(r,hz(0),t+.14,.35,.13,'triangle')},
callback:function(r,t){[0,.13].forEach(function(x){bell(r,hz(16),t+x,.6,.12)});bell(r,hz(12),t+.3,.9,.13)},
ok:function(r,t){bell(r,hz(12),t,.4,.12);bell(r,hz(16),t+.08,.6,.12)},
err:function(r,t){[0,.13].forEach(function(x){note(r,hz(-5),t+x,.12,.16,'triangle')})},
fulfilled:function(r,t){
[[0,.05],[4,.2],[7,.35]].forEach(function(x){brass(r,hz(x[0]),t+x[1],.13,.09)});
[[.5,.5,[-12,-5,4,7,12]],[1.12,.4,[-7,5,9,14]],[1.58,.4,[-5,4,11,16]],[2.05,1.5,[-12,-5,0,7,12,16,19]]].forEach(function(x){x[2].forEach(function(n){brass(r,hz(n),t+x[0],x[1],.042)})});
[12,16,19,24,28,31].forEach(function(n,i){bell(r,hz(n),t+2.08+i*.09,1.7,.07)});
ROCKETS.forEach(function(k){var b=t+k[1];slide(r,420,1500,t+k[0],k[1]-k[0],.022);slide(r,130,38,b,.5,.24);hiss(r,b,.75,.19,'lowpass',2600,160,.5,1);for(var i=0;i<12;i++)hiss(r,b+.18+Math.random()*.75,.025,.1,'highpass',3500,5500,.7)})}
};
function wake(){if(muted)return null;var A=window.AudioContext||window.webkitAudioContext;if(!A)return null;
if(!ctx){try{if(navigator.audioSession)navigator.audioSession.type='ambient'}catch(e){}ctx=wire(new A())}
if(ctx.c.state!=='running')ctx.c.resume().catch(function(){});return ctx}
function play(k){try{var r=wake();if(r&&S[k])S[k](r,r.c.currentTime+.01)}catch(e){}}
function fireworks(title,name){
play('fulfilled');
var box=document.createElement('div');box.className='win';box.setAttribute('aria-hidden','true');box.innerHTML='<div><b></b><span></span></div>';box.querySelector('b').textContent=title;box.querySelector('span').textContent=name;
var calm=matchMedia('(prefers-reduced-motion:reduce)').matches,cv=document.createElement('canvas');if(!calm)box.insertBefore(cv,box.firstChild);document.body.appendChild(box);setTimeout(function(){box.classList.add('bye')},4300);setTimeout(function(){box.remove()},5000);if(calm)return;
var W=innerWidth,H=innerHeight,q=Math.min(2,devicePixelRatio||1),g=cv.getContext('2d'),P=[],done={},t0=performance.now(),last=t0;cv.width=W*q;cv.height=H*q;g.scale(q,q);
(function step(now){var t=(now-t0)/1000,dt=Math.min(.04,(now-last)/1000);last=now;g.globalCompositeOperation='destination-out';g.fillStyle='rgba(0,0,0,.2)';g.fillRect(0,0,W,H);g.globalCompositeOperation='source-over';
ROCKETS.forEach(function(k,i){var x=k[2]*W,y=k[3]*H;if(t>=k[0]&&t<k[1]){var u=(t-k[0])/(k[1]-k[0]),e=1-Math.pow(1-u,2);g.globalAlpha=1;g.fillStyle='#fff3cf';g.beginPath();g.arc(x+Math.sin(u*9)*2,H+(y-H)*e,2.2,0,7);g.fill()}
if(t>=k[1]&&!done[i]){done[i]=1;for(var n=0;n<78;n++){var a=Math.random()*6.283,s=(n<52?1:.55)*(150+Math.random()*50)*Math.min(1.25,W/390);P.push({x:x,y:y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,l:1.15+Math.random()*.7,a:0,c:n%9?k[4]:'#ffffff'})}}});
P=P.filter(function(p){p.a+=dt;if(p.a>p.l)return false;var f=Math.pow(.2,dt);p.vx*=f;p.vy=p.vy*f+70*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;var z=1-p.a/p.l;g.globalAlpha=z<.45&&Math.random()<.35?0:Math.min(1,z*1.6);g.fillStyle=p.c;g.beginPath();g.arc(p.x,p.y,1+1.5*z,0,7);g.fill();return true});
if(t<5&&box.isConnected)requestAnimationFrame(step)})(t0)}
// One listener gives every button its sound. Swipes and saves play their own.
['pointerup','touchend'].forEach(function(e){document.addEventListener(e,wake,{passive:true})});
document.addEventListener('click',function(e){var t=e.target.closest('button,a');if(!t||t.disabled)return;var d=t.dataset,i=t.id;if(i==='skip'||i==='snd')return;
play(d.tab||d.view||d.via?'tab':/^(openLog|waGo|txGo|toGroups|change|setCom)$/.test(i)||d.pick||d.out==='callback'?'open':i==='shX'||i==='undo'?'close':'tap')},true);
return {play:play,fireworks:fireworks,mute:function(m){muted=m;if(!m)wake()},names:Object.keys(S),
render:function(k,secs){var O=window.OfflineAudioContext,c=new O(2,44100*secs,44100);S[k](wire(c),.02);return c.startRendering()}}
})();
