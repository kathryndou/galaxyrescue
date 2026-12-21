'use strict'
const $=s=>document.querySelector(s), canvas=$('canvas'); let c=canvas.getContext('2d')
const colors=['#60ffff','#ff78b7','#ffdf60','#7f96ff'], enemy=['#55fa85','#bc73ff','#ff8738'], damage=[2,5,10,50], points=[1,20,50,100]
const galaxies=['Orion Drift','Ember Reach','Jade Horizon'], hues=[225,339,172]
const controls=['wasd','arrowup arrowleft arrowdown arrowright','ijkl','8456'].map(s=>s.includes(' ')?s.split(' '):[...s])
let W,H,S,sky,count=1,level=0,state,team=[],bots=[],shots=[],sparks=[],queue=[],time=0,spawn=0,keys={},stars=Array.from({length:450},()=>[Math.random(),Math.random(),Math.random()])
const galaxy=()=>Math.floor(level/10), label=()=> (galaxy()+1)+" / "+galaxies[galaxy()]+'  /  STAGE '+(level%10+1)+' OF 10'
const prefixes=['Nova','Vega','Lyra','Solar','Ion','Lunar','Echo','Astral','Polar','Titan']
const suffixes=['Vale','Rift','Halo','Spire','Sea','Crown','Belt','Veil','Gate','Expanse']
while(galaxies.length<100){
 const n=galaxies.length
 galaxies.push(prefixes[Math.floor(n/10)]+' '+suffixes[n%10])
 hues.push(n*137.508%360)
}
const difficulty=()=>Math.min(galaxy(),2)+Math.max(0,galaxy()-2)/50
const atlas=$('dialog'), saveKey='galaxy-rescue-v1'
let progress={cleared:Array(100).fill(0),pilots:[],last:0},persistent=true
try{
 const data=JSON.parse(localStorage.getItem(saveKey))
 if(data?.cleared?.length===100&&Array.isArray(data.pilots)&&Number.isInteger(data.last)&&data.last>=0&&data.last<1000)progress=data
}catch{persistent=false}
function furthestStage(){
 const i=progress.cleared.findIndex(n=>n!==10)
 return i<0?999:i*10+progress.cleared[i]
}
// Keep out-of-order clears from older saves, but resume within the unlocked campaign.
progress.last=Math.min(progress.last,furthestStage())
function save(){
 try{localStorage.setItem(saveKey,JSON.stringify(progress))}
 catch{persistent=false}
}
// Procedural soundtrack and effects. Start audio on a user gesture.
let audio,mix,hiss,beatAt=0,stepIndex=0,track='',lastPew=-1,lastRush=-1
const soundButton=$('#sound')
function soundLabel(){
 soundButton.textContent=progress.muted?'Sound off [M]':'Sound on [M]'
 soundButton.setAttribute('aria-pressed',String(!progress.muted))
}
function unlockAudio(){
 if(progress.muted||!window.AudioContext)return
 if(!audio){
  audio=new AudioContext()
  mix=audio.createGain()
  const limiter=audio.createDynamicsCompressor()
  mix.gain.value=.34
  mix.connect(limiter).connect(audio.destination)
  hiss=audio.createBuffer(1,audio.sampleRate,audio.sampleRate)
  const data=hiss.getChannelData(0)
  for(let j=0;j<data.length;j++)data[j]=Math.random()*2-1
 }
 if(audio.state==='suspended')audio.resume().catch(()=>{})
}
function toggleSound(){
 progress.muted=!progress.muted
 save();soundLabel();unlockAudio()
 if(audio)mix.gain.setTargetAtTime(progress.muted?0:.34,audio.currentTime,.012)
}
soundLabel()
soundButton.onclick=toggleSound
addEventListener('pointerdown',unlockAudio)
addEventListener('keydown',unlockAudio)
function synth(type,t,d,from,to,volume,attack=.004){
 const noise=type==='noise'
 const source=noise?audio.createBufferSource():audio.createOscillator()
 const gain=audio.createGain()
 let node=source
 if(noise){
  source.buffer=hiss
  node=audio.createBiquadFilter();node.type='bandpass';node.Q.value=1.3
  source.connect(node)
 }else source.type=type
 node.frequency.setValueAtTime(from,t)
 node.frequency.exponentialRampToValueAtTime(to,t+d)
 gain.gain.setValueAtTime(0,t)
 gain.gain.linearRampToValueAtTime(volume,t+attack)
 gain.gain.exponentialRampToValueAtTime(.0001,t+d)
 node.connect(gain).connect(mix)
 source.start(t);source.stop(t+d+.005)
}
function pew(p){
 if(!audio||progress.muted||audio.currentTime-lastPew<.045)return
 lastPew=audio.currentTime
 const pitch=1280+p.i*130+Math.random()*160
 synth('triangle',lastPew,.14,pitch,170,.29)
 synth('sine',lastPew+.024,.1,pitch*.72,110,.125)
}
function swoosh(){
 if(!audio||progress.muted||audio.currentTime-lastRush<.12)return
 lastRush=audio.currentTime
 synth('noise',lastRush,.52,250,7800,.94,.19)
 synth('noise',lastRush+.15,.65,5900,180,.72,.09)
 synth('sine',lastRush,.48,75,510,.21,.09)
}
function soundtrack(){
 if(!audio||audio.state!=='running')return
 const mode=progress.muted||atlas.open?'':state==='race'?'race':state==='play'?(level%10===9?'boss':'battle'):''
 if(track!==mode){track=mode;beatAt=audio.currentTime+.015;stepIndex=0}
 if(!track)return
 const now=audio.currentTime
 const interval=15/(mode==='race'?174:mode==='boss'?180:158)
 if(beatAt<now)beatAt=now+.005
 while(beatAt<now+.105){
  const t=beatAt,n=stepIndex%16,bar=Math.floor(stepIndex/16)%8
  const root=(mode==='race'?55:mode==='boss'?41.2:49)*2**([0,0,-4,-2,0,3,-4,-2][bar]/12)
  if(n%4===0||n===15&&bar%2)synth('sine',t,.22,155,39,.69)
  if(n%8===4||bar===7&&n>=13){
   synth('noise',t,.16,3600,950,.38)
   synth('triangle',t,.11,245,114,.22)
  }
  if(n%2===0||bar%2)synth('noise',t,n%4===2?.095:.042,9800,6200,.12)
  if(n%4!==0){
   const bass=root*(n%4===3?2:1)
   synth('sawtooth',t,interval*1.65,bass,bass*.98,.135)
  }
  const notes=mode==='race'?[0,7,12,15,19,15,12,7]:[0,12,7,3,10,7,15,12]
  if(n%2===0||bar>=4){
   const pitch=root*4*2**(notes[(Math.floor(n/2)+(n%2)*3+bar)%8]/12)
   synth('square',t,interval*1.8,pitch,pitch,.071)
   synth('triangle',t+interval*1.5,interval*2,pitch*2,pitch*2,.047)
  }
  stepIndex++;beatAt+=interval
 }
}
function bank(){
 for(const {i,gun,defense,speed,cash,score,animal} of team)progress.pilots[i]={gun,defense,speed,cash,score,animal:animal?.name}
 save()
}
const speedFactor=p=>1+.1*(p.speed-1)
const loadTeam=()=>Array.from({length:count},(_,i)=>{
 const pilot=progress.pilots[i]||{}
 return {i,speed:1,gun:1,defense:1,cash:0,score:0,...pilot,animal:animals.find(a=>a.name===pilot.animal)}
})
function launch(destination){
 if(!Number.isInteger(destination)||destination<0||destination>furthestStage())return
 level=destination
 team=loadTeam()
 chooseAnimals()
}
// Bonuses are percentages for movement, firing rate, damage reduction and projectile speed.
const traits=['Movement','Fire rate','Defense','Shot speed']
const bonuses=[
 [20,0,0,0],[0,20,0,0],[0,0,20,0],[0,0,0,25],
 [10,10,0,0],[0,10,10,0],[0,0,10,13],[10,0,10,0],[10,0,0,13],[0,10,0,13]
]
const packs=[
 "Fox:1f98a Cheetah:1f406 Rabbit:1f407 Deer:1f98c Horse:1f40e Kangaroo:1f998 Zebra:1f993 Greyhound:1f415 Chipmunk:1f43f Llama:1f999",
 "Falcon:1f985 Bee:1f41d Hummingbird:1f426 Bat:1f987 Monkey:1f412 Rooster:1f413 Parrot:1f99c Mosquito:1f99f Ant:1f41c Cricket:1f997",
 "Turtle:1f422 Rhino:1f98f Elephant:1f418 Hippo:1f99b Gorilla:1f98d Bear:1f43b Bison:1f9ac Crab:1f980 Lobster:1f99e Nautilus:1f41a",
 "Wolf:1f43a Eagle:1f985 Cobra:1f40d Dolphin:1f42c Shark:1f988 Tiger:1f405 Lion:1f981 Owl:1f989 Hawk:1f985 Jaguar:1f406",
 "Cat:1f408 Mouse:1f401 Otter:1f9a6 Raccoon:1f99d Badger:1f9a1 Poodle:1f429 Macaque:1f412 Goat:1f410 Ram:1f40f Beaver:1f9ab",
 "Crocodile:1f40a Boar:1f417 Panda:1f43c Koala:1f428 Buffalo:1f403 Ox:1f402 Orangutan:1f9a7 Cow:1f404 Sheep:1f411 Pig:1f416",
 "Octopus:1f419 Squid:1f991 Pufferfish:1f421 Clownfish:1f420 Tuna:1f41f Shrimp:1f990 Jellyfish:1fabc Whale:1f433 Seal:1f9ad Penguin:1f427",
 "Butterfly:1f98b Ladybug:1f41e Spider:1f577 Scorpion:1f982 Beetle:1fab2 Caterpillar:1f41b Worm:1fab1 Snail:1f40c Frog:1f438 Gecko:1f98e",
 "Peacock:1f99a Flamingo:1f9a9 Swan:1f9a2 Duck:1f986 Goose:1fabf Turkey:1f983 Dove:1f54a Raven:1f426 Chick:1f425 Sparrow:1f426",
 "Giraffe:1f992 Camel:1f42a Sloth:1f9a5 Skunk:1f9a8 Hedgehog:1f994 Hamster:1f439 Rat:1f400 Mammoth:1f9a3 T-Rex:1f996 Brachiosaurus:1f995"
]
// Body, trim, silhouette and markings in roster order.
const designs=[
 'ed7026 fff3cc point bib','ffbf43 392519 round spots','edeaff ff94ba long','c98045 ffe5bc antler spots','955036 ffead2 point blaze','cc8644 ffd799 long','f3f7ff 171829 point stripes','8094b0 eaf2ff fold','b66828 ffe3aa round stripes','f1debb 964c45 long',
 '50627e f2d6a1 bird','ffcd27 261b32 bug stripes','12bc99 f54891 bird','513e87 bf95ff bat','ab612b fbd599 round','fffbda e62d34 bird crest','ef4734 0ac596 bird','92b2c6 424968 bug','ab3423 53192a legs','8ab948 224533 bug',
 '4eac69 ffc446 shell','8193aa e5ebfc horn','8295b8 b1caf3 trunk','a08daf f2afce snout','384357 9da5ae round','945133 f4be73 round','593646 d89145 horns','f34e35 ffa959 claw','ca2137 ff7247 claw','ffad81 fff0cb spiral',
 '627998 e2f3ff point bib','fef9e7 784325 bird','4fb86b f7c639 hood','53b8ec e2feff fin','466481 c8ebff fin','ff892f 201930 round stripes','ffc047 a44922 mane','8f5950 ffe0a9 bird mask','b56a3b ffd792 bird','eba62f 351b24 round spots',
 'df9f76 fff2da point','a0a4ca ffaacb round','865337 ffd6a1 round','a2afc1 1d2030 round mask','22293e f5f5ff round blaze','f7c7d9 aa6389 wool','bd8059 f79887 round','c49975 fbf1dc horns','bd9466 f0c390 curl','945529 fce6b7 round teeth',
 '549749 d2ee69 reptile','885136 f3d1a5 tusk','fafaff 14182a round mask','8797ac dfefff wool','433434 f0cc92 horns','a84332 fce5cc horns','df6021 632624 round','faf5df 24263a horns spots','faf6e6 665765 wool','ff93af ffbccd snout',
 'bc4fc3 ff9fe9 tentacle','ed597a ffc9ae tentacle','efc13e 72421d spike spots','ff701c ffffff fin stripes','386ab2 c1edff fin','fa8578 ffd3be claw stripes','9091ff 65f4ff tentacle','1c5487 85cced fin','b3cde2 556383 round','182942 fff3c4 bird bib',
 'ff842a 171732 butterfly spots','f83038 181121 bug spots','412e62 ff616a legs','ab5918 ffbd38 claw','178c89 45eec5 bug','93cf3b ffc338 bug stripes','ff97ab c25773 feeler','b19573 f2c77c spiral','77cf36 ffee90 frog','36c7a7 203f62 reptile spots',
 '167fc2 50ed9a bird spots','ff79ac 25213d bird','fafaff ffa424 bird','0c997e ffce42 bird','e8ecfa 525364 bird','935440 e73532 bird crest','fefff4 a5ccff bird','1e2041 6e83d1 bird','ffe558 ff9427 bird','a76547 f8dfae bird',
 'ffcd63 91421e antler spots','d99d59 86492b fold','a57a62 432831 round mask','202235 f6f8ff point blaze','965637 edbc76 spike','f39d51 fff3dd round bib','685e78 f8a9ad round','79402a f8daba trunk','5f8b37 f1c864 reptile teeth','439db4 72e49b reptile blaze'
].map(row=>{const [body,trim,shape,pattern]=row.split(' ');return {body:'#'+body,trim:'#'+trim,shape,pattern}})
function animalPanels(animal,vertex){
 const {body,trim,shape,pattern}=animal.design
 const dark='#101932',white='#fff9e6'
 for(const side of [-1,1]){
  function panel(color,pts,z=-30){polygon(pts.map(([x,y])=>vertex([side*x,y,z])),color)}
  function oval(color,x,y,w,h,z=-30){
   panel(color,Array.from({length:14},(_,i)=>[x+w*Math.cos(i*Math.PI/7),y+h*Math.sin(i*Math.PI/7)]),z)
  }
  if(shape==='bird'||shape==='bat'){
   for(let j=0;j<4;j++)panel(j%2?body:trim,[[12,-8],[65-9*j,-31+12*j],[44-6*j,-2+7*j],[18,3]])
  }
  if(['bug','butterfly','feeler'].includes(shape)){
   panel(trim,[[5,-19],[17,-42],[8,-18]])
   oval(trim,17,-42,3,3)
   if(shape!=='feeler'){
    oval(shape==='butterfly'?dark:'#92e7fa',36,-19,23,18)
    oval(body,35,-18,18,14);oval(trim,34,4,15,10)
   }
  }
  if(shape==='legs'||shape==='tentacle'){
   for(let i=0;i<4;i++){
    const y=-32+i*15
    panel(i%2?trim:body,[[7,-14],[38,y-4],[51,y+10],[37,y+2],[8,-3]])
   }
  }
  if(shape==='claw')panel(body,[[13,1],[29,-12],[32,-31],[48,-43],[41,-26],[56,-34],[50,-14],[34,-6],[17,6]])
  if(shape==='fin'){
   panel(body,[[0,0],[34,21],[23,5],[0,-7]])
   panel(trim,[[0,-18],[0,-46],[14,-14]])
  }
  if(shape==='hood'||shape==='trunk'||shape==='fold')oval(body,21,-14,14,20)
  if(shape==='shell'||shape==='spiral'){
   oval(trim,16,-16,15,26);oval(body,16,-16,12,22)
   for(let j=0;j<3;j++)oval(trim,16,j*11-27,6,5)
  }
  if(shape==='spike'||shape==='mane')for(let j=0;j<6;j++){
   const a=j*.56
   panel(trim,[[0,-15],[Math.sin(a)*37,-15-Math.cos(a)*36],[Math.sin(a+.55)*24,-15-Math.cos(a+.55)*24]])
  }
  if(pattern==='spots')for(const [x,y] of [[27,-13],[38,-6],[45,-15]])oval(trim,x,y,4,4)
  if(pattern==='stripes'||pattern==='blaze')for(let j=0;j<3;j++)panel(trim,[[19+9*j,-18+j*5],[26+9*j,-14+j*5],[24+9*j,4+j*3]])
  if(['point','long','bat'].includes(shape)){
   const h=shape==='long'?-53:-36
   panel(body,[[4,-17],[19,h],[18,-6]]);panel(trim,[[9,-18],[17,h+7],[15,-13]])
  }
  if(['round','snout','wool','tusk'].includes(shape)){
   oval(pattern==='mask'?trim:body,15,-23,shape==='wool'?13:9,10)
   oval(trim,15,-23,5,6)
  }
  if(['antler','horns','curl'].includes(shape)){
   panel(trim,[[7,-18],[17,-37],[27,-44],[22,-30],[12,-14]])
   if(shape==='antler')panel(trim,[[15,-29],[12,-45],[20,-30]])
   if(shape==='curl'){oval(trim,21,-17,12,14);oval(body,21,-17,6,7)}
  }
  panel(body,Array.from({length:17},(_,i)=>[19*Math.sin(i*Math.PI/16),-11-17*Math.cos(i*Math.PI/16)]))
  if(pattern==='bib'||shape==='bird'||shape==='point')panel(trim,[[0,5],[18,-13],[5,-8],[0,-12]])
  if(pattern==='blaze'||pattern==='stripes')panel(trim,[[0,-28],[5,-25],[0,-14]])
  if(pattern==='mask'||pattern==='spots')oval(trim,9,-14,9,8)
  if(shape==='frog'||shape==='reptile')oval(body,11,-20,10,10)
  const y=shape==='frog'?-22:-14
  oval(white,9,y,5,5);oval(dark,8,y,3.5,4);oval(white,7,y-2,1,1)
  if(shape==='bird')panel('#ffb72f',[[0,-10],[7,-6],[0,animal.name==='Hummingbird'?21:5]])
  else if(shape==='trunk')panel(trim,[[0,-9],[6,-9],[3,17],[0,19]])
  else if(shape==='horn')panel(white,[[0,-32],[6,-6],[0,0]])
  else if(shape==='snout'){oval(trim,5,-3,6,7);oval(dark,5,-3,2,3)}
  else if(shape==='reptile'||pattern==='teeth'){
   panel(dark,[[0,-6],[14,-8],[9,1],[0,2]])
   for(let j=0;j<3;j++)panel(white,[[j*4,-6],[4+j*4,-6],[2+j*4,-1]])
  }else panel(dark,[[0,-2],[5,-7],[0,-8]])
  if(shape==='tusk'||animal.name==='Mammoth')panel(white,[[7,-4],[23,-13],[13,5]])
  if(pattern==='crest')oval('#fa3038',3,-30,5,9)
 }
}
const previews=new Map()
function previewJet(animal){
 if(!previews.has(animal)){
  const tile=document.createElement('canvas')
  tile.width=240;tile.height=156
  const screen=c
  try{
   c=tile.getContext('2d')
   model({i:1,x:0,y:0,z:0,animal},false,1,0,.55,0,(x,y,z)=>[120+x*1.7,88+y*1.7,1.7])
   previews.set(animal,tile.toDataURL())
  }finally{c=screen}
 }
 const image=new Image()
 image.src=previews.get(animal);image.alt=''
 image.style.cssText='display:block;width:120px;max-width:100%;margin:auto'
 return image
}
const animals=packs.flatMap((pack,i)=>pack.split(' ').map((entry,j)=>{
 const [name,hex]=entry.split(':')
 const stats=bonuses[i]
 const perk=stats.map((n,j)=>n?'+'+n+'% '+traits[j]:'').filter(Boolean).join(' / ')
 return {name,design:designs[i*10+j],icon:String.fromCodePoint(parseInt(hex,16)),perk,stats}
}))
function beginStage(){
    start()
    state='play';$('main').hidden=true;$('#go').hidden=false;$('#pause').hidden=false;$('#map').hidden=false
    document.activeElement?.blur()
}
function chooseAnimals(){
 if(localOwner)team[0].animal=animals.find(a=>a.name==='Fox')
 let current=team.findIndex(p=>!p.animal)
 if(current===-1)return beginStage()
 state='pick';keys={}
 $('main').hidden=false
 $('#map').hidden=$('#pause').hidden=$('#go').hidden=true
 $('main [onclick]').hidden=false
 $('#tag').textContent=label()
 $('h1').innerHTML='CHOOSE YOUR <em>ANIMAL</em>'
 const panel=$('section')
 panel.innerHTML='<div class="animals"><div id="pilots"></div><input type="search" id="findPet" placeholder="Search 100 animals" aria-label="Animal name"> <select id="trait" aria-label="Filter by perk"><option>All perks</option></select> <b id="total"></b><div id="roster"></div></div>'
 const search=$('#findPet'),filter=$('#trait'),grid=$('#roster')
 traits.forEach(t=>filter.add(new Option(t)))
 function refresh(){
  $('#info').textContent='P'+(current+1)+' picks next. The stage starts when everyone has chosen.'
  $('#pilots').replaceChildren()
  for(const p of team){
   const tab=document.createElement('button')
   tab.textContent='P'+(p.i+1)+' / '+(p.animal?.name||'Choose')
   tab.disabled=localOwner&&p.i===0
   tab.style.color=colors[p.i]
   tab.classList.toggle('active',p.i===current)
   tab.onclick=()=>{current=p.i;refresh()}
   $('#pilots').append(tab)
  }
  grid.replaceChildren()
  const matches=animals.filter(a=>a.name.toLowerCase().includes(search.value.trim().toLowerCase())&&(!filter.selectedIndex||a.stats[filter.selectedIndex-1]))
  $('#total').textContent=matches.length+' / 100'
  if(!matches.length)grid.textContent='No matches. Try another name or select All perks.'
  for(const animal of matches){
   const button=document.createElement('button')
   button.innerHTML=animal.name+'<small>'+animal.perk+'</small>'
   button.prepend(previewJet(animal))
   button.classList.toggle('active',team[current].animal===animal)
   button.onclick=()=>{
    if(state!=='pick')return
    team[current].animal=animal
    progress.pilots[current.i]={...progress.pilots[current.i],animal:animal.name}
    save()
    current=team.findIndex(p=>!p.animal)
    if(current!==-1){
     search.value='';filter.selectedIndex=0;refresh();grid.scrollTop=0;return
    }
    beginStage()
   }
   grid.append(button)
  }
 }
 search.oninput=filter.onchange=()=>{refresh();grid.scrollTop=0}
 const back=document.createElement('button')
 back.textContent='Back to title'
 back.onclick=()=>{level=progress.last;resize();menu('home')}
 panel.append(back)
 refresh()
}

function openMap(){
 if(atlas.open||raceMode())return
 keys={}
 const grid=$('#grid')
 grid.replaceChildren()
 const unlocked=Math.floor(furthestStage()/10)
 $('#note').textContent='Beat the stage 10 boss to unlock the next galaxy. '+(state==='play'||state==='pause'?'Travel restarts the selected stage. Unfinished stage points will be lost. ':'')+(persistent?'Progress saves in this browser.':'Saving unavailable. Progress lasts until you close this page.')
 function select(i){
 if(i>unlocked)return
 const done=progress.cleared[i]
 grid.querySelector('.active')?.classList.remove('active')
 grid.children[i].classList.add('active')
 $('#destination').textContent=(i+1)+' / '+galaxies[i]
 const stages=$('#stages')
 stages.replaceChildren()
 for(let j=0;j<10;j++){
 const b=document.createElement('button')
 b.textContent=j+1;b.disabled=j>done
 b.title=j===9?'Boss stage':'Stage '+(j+1)
 if(j===Math.min(done,9))b.className='active'
 b.onclick=()=>{atlas.close();launch(i*10+j)}
 stages.append(b)
 }
 }
 galaxies.forEach((name,i)=>{
 const b=document.createElement('button')
 b.disabled=i>unlocked
 b.innerHTML='<span>'+(i+1)+' / '+name+'</span><small>'+(b.disabled?'Locked':progress.cleared[i]===10?'Cleared':progress.cleared[i]+' of 10')+'</small>'
 b.style.borderLeft='4px solid hsl('+hues[i]+',90%,65%)'
 b.onclick=()=>select(i)
 grid.append(b)
 })
 select(galaxy())
 atlas.showModal()
 grid.children[galaxy()].scrollIntoView({block:'center'})
}
$('#close').onclick=()=>atlas.close()
$('#map').onclick=openMap
atlas.onclose=()=>{keys={};document.activeElement?.blur()}
function resize(){
 W=canvas.width=innerWidth;H=canvas.height=innerHeight;S=Math.min(W/1040,H/640)
 sky=document.createElement('canvas');sky.width=W;sky.height=H
 let g=sky.getContext('2d'),h=hues[galaxy()]
 g.fillStyle='#030619';g.fillRect(0,0,W,H)
 function glow(x,y,r,color){
 let a=g.createRadialGradient(x,y,0,x,y,r);a.addColorStop(0,color);a.addColorStop(1,'transparent');g.fillStyle=a;g.fillRect(x-r,y-r,2*r,2*r)}
 for(let i=0;i<100;i++){
 let x=Math.random(),y=.85-.7*x+.19*Math.sin(8*x)+Math.random()*.28
 glow(x*W,y*H,(.06+Math.random()*.28)*W,'hsla('+(h+Math.random()*65)+',95%,58%,.14)')}
 let x=W*.81,y=H*.32,r=S*173
 glow(x,y,r*1.45,'hsl('+h+',95%,63%)')
 let a=g.createRadialGradient(x+r*.3,y+r*.45,r*.35,x+r*.28,y+r*.39,r*1.47)
 ;['#03051a','#0d1032','hsl('+h+',70%,39%)','hsl('+h+',92%,70%)','#bcffff'].forEach((v,i)=>a.addColorStop([0,.6,.9,.98,1][i],v))
 g.fillStyle=a;g.beginPath();g.arc(x,y,r,0,7);g.fill()
}
onresize=resize
const raceLength=3000, prizes=[100,50,20]
const liveries=[...colors,'#fe7739','#87ff69','#eb82ff','#ff4747','#94beff','#ffeac3']
let racers=[],raceTime=0
function raceMode(){return ['race','pit','results'].includes(state)}
function startRace(){
 team=loadTeam()
 raceTime=-3
 racers=liveries.map((color,i)=>({
  i,color,name:i<team.length?'P'+(i+1):'BOT '+(i-team.length+1),x:[0,-125,125,-250,250][i%5],y:i<5?55:-90,
  bank:0,lift:0,dist:0,next:1,pace:i<team.length?speedFactor(team[i]):1.01-i*.011,
  effect:0,finish:Infinity
 }))
 resumeRace()
}
function resumeRace(){
 state='race';keys={};$('main').hidden=true;$('#map').hidden=true;$('#pause').hidden=false
 document.activeElement?.blur()
}
function gate(n){
 const phase=galaxy()*.52
 return n===20?{x:0,y:0}:{x:285*Math.sin(n*1.24+phase),y:168*Math.cos(n*1.58+phase)}
}
function standings(){
 return [...racers].sort((a,b)=>a.finish-b.finish||b.dist-a.dist||a.i-b.i)
}
function raceTick(dt){
 raceTime+=dt
 if(raceTime<0)return
 const pads=navigator.getGamepads?.()||[]
 for(const r of racers){
  if(r.finish<Infinity)continue
  const target=gate(r.next)
  if(r.i<team.length){
   const [up,left,down,right]=controls[r.i]
   const axis=i=>Math.abs(pads[r.i]?.axes[i])>.18?pads[r.i].axes[i]:0
   r.bank=clamp((keys[right]||0)-(keys[left]||0)+axis(0),1)
   r.lift=clamp((keys[down]||0)-(keys[up]||0)+axis(1),1)
  }else{
   const a=r.i*2.4+r.next*.36
   const offset=(r.next*7+r.i*3)%11<r.i+1?184:86
   r.bank=clamp((target.x+offset*Math.cos(a)-r.x)/90,1)
   r.lift=clamp((target.y+offset*Math.sin(a)-r.y)/90,1)
  }
  const step=dt*445*r.pace/Math.max(1,Math.hypot(r.bank,r.lift))
  r.x=clamp(r.x+r.bank*step,435);r.y=clamp(r.y+r.lift*step,275)
  const velocity=100*r.pace*(r.effect>0?1.48:1)
  r.dist+=velocity*dt
  r.effect=Math.max(0,r.effect-dt)
  if(r.dist>=r.next*150&&r.next<20){
   if(Math.hypot(r.x-target.x,r.y-target.y)<=120){r.effect=.83;if(r.i<team.length)swoosh()}
   r.next++
  }
  if(r.dist>=raceLength)r.finish=raceTime-(r.dist-raceLength)/velocity
 }
 if(team.every(p=>racers[p.i].finish<Infinity)){
  standings().forEach((r,index)=>{
   if(r.i>=team.length)return
   const p=team[r.i]
   p.place=index+1;p.reward=prizes[index]??10;p.cash+=p.reward;p.score+=p.reward
  })
  bank();menu('results')
 }
}
function drawRace(){
 const order=standings()
 const columns=team.length===1?1:2,rows=team.length>2?2:1
 const width=W/columns,height=H/rows,scale=Math.min(width/1040,height/640)
 for(const pilot of racers.slice(0,team.length)){
  c.save()
  c.translate((team.length===3&&pilot.i===2?.5:pilot.i%columns)*width,Math.floor(pilot.i/columns)*height)
  c.beginPath();c.rect(1,1,width-2,height-2);c.clip()
  c.drawImage(sky,-width*.12-pilot.x*width*.00022,-height*.12-pilot.y*height*.00032,width*1.24,height*1.24)
  c.translate(width/2,height/2);c.scale(scale,scale)
  const depth=d=>(d-pilot.dist)*6
  const camera=(x,y,z)=>{
   const f=480/(360+z)
   return [(x-pilot.x)*f,(y-pilot.y+95)*f,f]
  }
  for(const [a,b,d] of stars){
   const z=(d*3000+21000-pilot.dist*6)%3000-260
   const x=(a-.5)*2600,y=(b-.5)*1800
   const near=camera(x,y,z),far=camera(x,y,z+(pilot.effect>0?130:36))
   c.strokeStyle='rgba(198,225,255,'+(.15+.65*(1-z/3000))+')'
   c.lineWidth=1.6;c.beginPath();c.moveTo(...near.slice(0,2));c.lineTo(...far.slice(0,2));c.stroke()
  }
  for(let n=Math.min(20,pilot.next+4);n>=Math.max(1,pilot.next-1);n--){
   const z=depth(n*150)
   if(z< -245)continue
   const target=gate(n),[x,y,f]=camera(target.x,target.y,z)
   const radius=f*(n===20?650:120)
   c.strokeStyle=n===20?'#ffe782':n===pilot.next?'#65ffdf':'#8294ff'
   c.lineWidth=Math.max(2,f*9)
   c.beginPath();c.arc(x,y,radius,0,7);c.stroke()
   c.setLineDash([12,9]);c.lineWidth=2
   c.beginPath();c.arc(x,y,radius+f*14,0,7);c.stroke();c.setLineDash([])
   if(n===pilot.next)write(n===20?'FINISH':'BOOST',x,y-radius-12,'white',16,'center')
  }
  for(const r of order){
   const z=depth(r.dist)
   if(z< -110||z>3500||r===pilot)continue
   const [x,y,f]=camera(r.x,r.y,z)
   if(Math.abs(x)>740||Math.abs(y)>450)continue
   c.globalAlpha=z<0?Math.max(.15,1+z/110):1
   model({...r,z},false,.84,r.bank*.23,.38-r.lift*.21,r.bank*.52,camera)
   write(r.name,x,y-34*f,r.color,14,'center')
   c.globalAlpha=1
  }
  model({...pilot,z:0},false,1.06,pilot.bank*.24,.38-pilot.lift*.24,pilot.bank*.58,camera)
  if(pilot.next<20){
   const g=gate(pilot.next),dx=g.x-pilot.x,dy=g.y-pilot.y
   const hit=Math.hypot(dx,dy)<=120
   write(hit?'ON TARGET':(Math.abs(dx)>75?(dx>0?'RIGHT ':'LEFT '):'')+(Math.abs(dy)>75?(dy>0?'DOWN':'UP'):''),0,222,hit?'#64ffdb':'#ffe584',19,'center')
  }
  c.fillStyle='#050b24cd';c.fillRect(-510,-310,240,81)
  write(pilot.name+'   '+(order.indexOf(pilot)+1)+' / 10',-490,-273,pilot.color,28)
  write(Math.floor(pilot.dist)+' / 3000 M',-490,-244,'white',18)
  for(const r of order.slice().reverse()){
   const x=-440+880*r.dist/raceLength
   c.fillStyle=r===pilot?'white':r.color;c.fillRect(x-4,279,r===pilot?10:6,r===pilot?23:12)
  }
  if(raceTime<0)write(Math.ceil(-raceTime),0,-80,'white',80,'center')
  else if(pilot.finish<Infinity)write('FINISHED   '+pilot.finish.toFixed(2)+' s',0,-122,'white',30,'center')
  else if(pilot.effect>0)write('BOOST',0,-236,'#62ffde',25,'center')
  c.restore()
 }
}
function menu(mode){
 $('#go').hidden=false
 $('#map').hidden=true;state=mode;keys={};$('main').hidden=false;$('#pause').hidden=true
 let home=mode==='home',shop=mode==='shop',dead=mode==='dead',win=mode==='win'
 $('#tag').textContent=home?'✦   100 galaxies   /   1,000 stages':label()
 $('h1').innerHTML=home?'GALAXY<br><em>RESCUE</em>':shop?'STAGE <em>CLEAR</em>':dead?'SQUAD<br><em>DOWN</em>':win?'GALAXY<br><em>SAVED</em>':'PAUSED'
 $('#info').innerHTML=home?'Steer your jet to line up shots. Guns fire automatically.<br>Dodge incoming fire and destroy each galaxy’s boss.':shop?'All jets repaired. Spend 500 points per upgrade.<br>Gun adds one barrel. Defense reduces incoming damage.':win?'Final boss defeated! Explore the galaxy map to revisit any sector.':dead?'Retry with your squad’s points and upgrades from the start of this stage.':'Steer with WASD, arrows, IJKL or 8456. Press Esc to resume.'
 const results=mode==='results'
 $('main [onclick]').hidden=raceMode()
 if(raceMode()){
  $('#tag').textContent='GALAXY RACE / ' + (10-team.length) + ' BOTS / 3,000 M'
  $('h1').innerHTML=results?'RACE <em>OVER</em>':'PAUSED'
  $('#info').textContent=results?'1st +100 / 2nd +50 / 3rd +20 / 4th–10th +10. Upgrades cost 500 each.':'Fly up, down, left and right through turquoise rings to boost.'
 }
 if(shop||results)$('#info').innerHTML+='<br>Speed adds 10% per level in both modes.'
 let panel=$('section');panel.innerHTML=''
 function button(title,fn,active=false){
 let b=document.createElement('button');b.textContent=title;b.onclick=fn;b.className=active?'active':'';panel.append(b);return b}
 if(home){
 const skin=document.createElement('button')
 function showSkin(){
  skin.textContent='P1 skin / '+(progress.kitsune===false?'Classic':'Solar Kitsune')
  skin.title='Switch between Solar Kitsune and the classic jet'
 }
 skin.onclick=()=>{progress.kitsune=progress.kitsune===false;save();showSkin()}
 showSkin()
 if(localOwner)panel.append(skin)
 button('Galaxy race',startRace)
 panel.insertAdjacentHTML('beforeend','<small>Auto throttle · ' + count + ' local / ' + (10-count) + ' bots / Fly through rings to boost</small><small>Players for campaign and race</small>')
 for(let i=1;i<=4;i++)button(i,()=>{count=i;menu(mode)},count===i)
 panel.insertAdjacentHTML('beforeend','<small>'+['P1 WASD','P2 Arrows','P3 IJKL','P4 8456'].slice(0,count).join(' · ')+'  /  Gamepads supported</small>')
 }else{
 team.forEach((p,i)=>{
 panel.insertAdjacentHTML('beforeend','<small style="color:'+colors[i]+'">P'+(i+1)+' · '+(results?'#'+p.place+' +'+p.reward+' pts / ':'')+p.score+' points earned · '+p.cash+' available</small>')
 if(shop||results)for(let k of ['gun','defense','speed']){
 let b=button(k+' Lv '+p[k]+(p[k]>=5?' MAX':' +'),()=>{if(p.cash>=500&&p[k]<5){p.cash-=500;p[k]++;bank();menu(mode)}})
 b.disabled=p.cash<500||p[k]>=5;b.style.opacity=b.disabled?.55:1}
 })
 if(!win)button('Quit to title',()=>{level=progress.last;resize();menu('home')})
 }
 $('#go').textContent=(results?'Race again':home?'Launch '+(galaxy()+1)+' / Stage '+(level%10+1):shop?(level%10===9?'Next galaxy':'Next stage'):dead?'Retry stage':win?'Return to title':'Resume')+'   →'
 $('#go').onclick=()=>{
 if(results)return startRace()
 if(mode==='pit')return resumeRace()
 if(win){level=progress.last;resize();return menu('home')}
 if(home)return launch(level)
 if(shop)return launch(level+1)
 if(dead)return launch(level)
 state='play';$('main').hidden=true;$('#pause').hidden=false;$('#map').hidden=false;document.activeElement.blur()
 }
}
let checkpoint
function start(){
 progress.last=level;save()
 resize();time=spawn=0;bots=[];shots=[];sparks=[];queue=[]
 team.forEach((p,i)=>Object.assign(p,{x:(i-(count-1)/2)*140,y:140,z:0,hp:100,cd:0,bank:0,flash:0}))
 checkpoint=team.map(p=>({...p}))
 for(let i=1;i<=10+level%10*2+Math.round(difficulty()*6)+4*(count-1);i++)
 queue.push(i%8===0?2:i%4===0?1:0)
 if(level%10===9)queue.push(3)
}
function pause(){if(state==='race')menu('pit');else if(state==='pit')resumeRace();else if(state==='play')menu('pause');else if(state==='pause')$('#go').click()}
$('#pause').onclick=pause
onblur=()=>{keys={};if(state==='play'||state==='race')pause()}
onkeydown=e=>{if(e.target.matches?.('input,select'))return;if(atlas.open)return;if(!e.repeat&&e.key.toLowerCase()==='m')return toggleSound();if(!e.repeat&&e.key.toLowerCase()==='g')return openMap();keys[e.key.toLowerCase()]=1;if(!e.repeat&&e.key==='Escape')pause()}
onkeyup=e=>delete keys[e.key.toLowerCase()]
const clamp=(v,n)=>Math.max(-n,Math.min(n,v))
function burst(o,color){
 for(let i=0;i<17;i++)sparks.push({...o,vx:Math.random()*400-200,vy:Math.random()*400-200,life:.35,color})
}
function tick(dt){
 time+=dt
 if(queue.length&&(spawn-=dt)<=0&&bots.length<6+count){
 let k=queue[0],boss=k===3
 if(!boss||!bots.length){
 queue.shift();spawn=.72-.09*difficulty()
 let hp=[1,4,9,(65+Math.round(difficulty()*30))*count][k]
 bots.push({k,hp,max:hp,r:boss?115:29+k*6,x:0,y:0,z:1700,base:boss?0:Math.random()*700-350,row:boss?0:Math.random()*340-170,phase:Math.random()*7,cd:1,flash:0})
 }}
 let pads=navigator.getGamepads?.()||[]
 for(let p of team){
 if(p.hp<=0)continue
 let [u,l,d,r]=controls[p.i],pad=pads[p.i],axis=i=>Math.abs(pad?.axes[i])>.2?pad.axes[i]:0
 p.bank=clamp((keys[r]||0)-(keys[l]||0)+axis(0),1)
 p.x=clamp(p.x+p.bank*dt*410*speedFactor(p)*(1+p.animal.stats[0]/100),465);p.y=clamp(p.y+clamp((keys[d]||0)-(keys[u]||0)+axis(1),1)*dt*410*speedFactor(p)*(1+p.animal.stats[0]/100),234)
 p.flash-=dt
 if((p.cd-=dt)<=0){
 pew(p)
 p.cd=.145/(1+p.animal.stats[1]/100)
 for(let j=0;j<p.gun;j++)shots.push({p,x:p.x+(j-(p.gun-1)/2)*16,y:p.y,z:0,vx:0,vy:0,vz:1520*(1+p.animal.stats[3]/100),color:colors[p.i]})
 }}
 for(let b of bots){
 b.flash-=dt;b.z=Math.max(300+b.phase*46,b.z-dt*560)
 b.x=b.base+Math.sin(time*.92+b.phase)*(b.k===3?255:78);b.y=b.row+Math.cos(time*1.2+b.phase)*(b.k===3?122:57)
 if(b.z<950&&(b.cd-=dt)<=0){
 let alive=team.filter(p=>p.hp>0),p=alive[Math.floor(Math.random()*alive.length)]
 let t=.98-.09*difficulty()
 b.cd=[2.4,1.9,1.6,1.35][b.k]
 shots.push({x:b.x,y:b.y,z:b.z,vx:(p.x-b.x)/t,vy:(p.y-b.y)/t,vz:-b.z/t,color:'#ff364f',hit:damage[b.k]})
 }}
 shots=shots.filter(s=>{
 let old=s.z;s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt
 if(s.p){
 for(let b of bots)if(b.hp>0&&old<=b.z+b.r&&s.z>=b.z-b.r&&Math.hypot(s.x-b.x,s.y-b.y)<b.r+11){
 b.flash=.08
 if(--b.hp===0){burst(b,enemy[b.k]||'#fff');s.p.cash+=points[b.k];s.p.score+=points[b.k]}
 return false}
 return s.z<1900
 }
 if(s.z<=0){
 for(let p of team)if(p.hp>0&&Math.hypot(s.x-p.x,s.y-p.y)<35){
 p.hp=Math.max(0,p.hp-s.hit*(1-p.animal.stats[2]/100)/(1+.25*(p.defense-1)));p.flash=.18;burst(p,colors[p.i]);break}
 return false}
 return true})
 bots=bots.filter(b=>b.hp>0)
 sparks=sparks.filter(a=>{a.x+=a.vx*dt;a.y+=a.vy*dt;return (a.life-=dt)>0})
 if(!team.some(p=>p.hp>0)){team=checkpoint.map(p=>({...p,hp:0}));menu('dead')}
 else if(!bots.length&&!queue.length){
 const i=galaxy()
 progress.cleared[i]=Math.max(progress.cleared[i],level%10+1)
 progress.last=Math.min(level+1,999)
 bank()
 menu(level===999?'win':'shop')
 }
}

function project(x,y,z){
 let f=800/(800+z)
 return [W/2+x*S*f,H/2+y*S*f,f*S]
}
function polygon(pts,color){
 c.beginPath();for(let p of pts)c.lineTo(p[0],p[1]);c.closePath();c.fillStyle=color;c.fill()
}
function light(x,y,r,color){
 c.fillStyle=color;c.shadowColor=color;c.shadowBlur=14;c.beginPath();c.arc(x,y,r,0,7);c.fill();c.shadowBlur=0
}
// Build each craft from rotated solid panels and draw distant faces first.
function model(o,robot=false,scale=1,yaw=0,pitch=.38,roll=0,projectPoint=project){
 let faces=[],co=Math.cos,si=Math.sin
 function vertex([x,y,z]){
 ;[x,y]=[x*co(roll)-y*si(roll),x*si(roll)+y*co(roll)]
 ;[y,z]=[y*co(pitch)-z*si(pitch),y*si(pitch)+z*co(pitch)]
 ;[x,z]=[x*co(yaw)+z*si(yaw),z*co(yaw)-x*si(yaw)]
 z=o.z+z*scale
 return [...projectPoint(o.x+x*scale,o.y+y*scale,z),z]
 }
 function face(pts,col){
 let v=pts.map(vertex);faces.push([v.reduce((a,p)=>a+p[3],0)/v.length,v,col])}
 function box(x,y,z,w,h,d,col){
 let v=Array.from({length:8},(_,i)=>[x+(i&1?w:-w)/2,y+(i&2?h:-h)/2,z+(i&4?d:-d)/2])
 ;[[0,1,3,2],[4,5,7,6],[0,4,5,1],[2,6,7,3],[0,2,6,4],[1,3,7,5]].forEach((ids,i)=>face(ids.map(j=>v[j]),[col,'#253254','#98aacc','#10152a','#28335b','#49587b'][i]))
 }
 let accent=robot?enemy[o.k]||enemy[0]:(o.color||colors[o.i])
 const kitsune=localOwner&&!robot&&o.i===0&&progress.kitsune!==false
 const skin=!robot&&!kitsune&&o.animal?.design
 if(skin)accent=skin.trim
 if(kitsune){
  accent='#61d4ff'
  const t=performance.now()*.004
  c.save()
  c.globalAlpha*=.84
  for(let k=-4;k<=4;k++){
   const a=k*.31,side=Math.sin(a),back=Math.cos(a)
   function tail(u,w){
    const wave=Math.sin(t+k*.9+u*5)*u*5
    const width=w*Math.sin(Math.PI*u)**.7
    return vertex([k*3+side*65*u+back*width+wave,6+u*(14+8*back)+wave,-22-74*u*back+side*width])
   }
   for(const [width,col] of [[7,'#103eb8'],[4.5,'#309aff'],[2,'#a9eeff']]){
    const points=[]
    for(let j=0;j<=12;j++)points.push(tail(j/12,width))
    for(let j=11;j>0;j--)points.push(tail(j/12,-width))
    polygon(points,col)
   }
   const [x,y,f]=tail(1,0)
   light(x,y,1.7*f*scale,'#79e4ff')
  }
  c.restore()
 }
 if(robot){
 box(0,4,0,38,32,26,'#273155');box(0,-18,-3,33,22,28,accent)
 box(0,-17,-18,28,10,4,'#09102a');box(0,-17,-21,19,4,3,'#ff374c')
 box(0,4,-15,18,13,6,accent)
 for(let s of [-1,1]){
 let trim=o.k===3?enemy[s<0?1:2]:accent
 box(27*s,-2,0,16,21,26,trim);box(29*s,13,-10,13,17,30,'#475579')
 box(29*s,14,-27,8,8,5,'#ff5937');box(11*s,26,0,14,15,19,trim)
 if(o.k)box(16*s,-30,0,5,15,7,trim)
 }
 }else{
 for(let s of [-1,1]){
 let tip=[s*55,1,-34],root=[s*6,-5,33],rear=[s*10,3,-24],ridge=[s*25,-5,-12]
 face([tip,root,ridge],skin?skin.body:kitsune?'#86dfff':'#e5f3ff');face([ridge,root,rear],skin?skin.trim:kitsune?'#092873':'#687eae');face([tip,ridge,rear],accent)
 face([[s*17,1,-27],[s*19,-24,-33],[s*21,0,-4]],accent)
 box(s*15,3,-17,12,12,35,kitsune?'#092467':'#354872');box(s*15,3,-36,9,7,4,accent)
 let nose=[0,0,68],top=[0,-12,-16],base=[s*12,6,-29]
 face([nose,top,base],skin?(s<0?skin.body:skin.trim):kitsune?(s<0?'#83d6ff':'#123b9e'):(s<0?'#efffff':'#899ec9'))
 face([nose,[0,-15,3],[s*7,-7,-9]],'#164583')
 face([base,top,[0,5,-32]],kitsune?'#081f64':'#354564')
 }}
 faces.sort((a,b)=>b[0]-a[0])
 for(let [,v,col] of faces)polygon(v,o.flash>0?'#fff':col)
 if(kitsune){
  for(const s of [-1,1]){
   const patch=(pts,color)=>polygon(pts.map(([x,y])=>vertex([s*x,y,-33])),color)
   patch([[4,-18],[19,-37],[16,-9]],'#53caff')
   patch([[8,-17],[17,-31],[13,-11]],'#0a318d')
   patch([[0,-24],[17,-15],[12,-4],[0,4]],s<0?'#a5e7ff':'#58baff')
   patch([[0,-24],[7,-20],[0,-11]],'#1646b7')
   patch([[2,-8],[14,-15],[9,-7]],'#061e60')
   patch([[0,4],[4,0],[0,-2]],'#071943')
  }
 }
 if(skin)animalPanels(o.animal,vertex)
 if(!robot)for(let s of [-1,1]){
 let [x,y,f]=vertex([15*s,3,-39]);light(x,y,4*f*scale,accent);light(x,y,2*f*scale,'white')}
}
function write(str,x,y,col='white',size=14,align='left'){
 c.textAlign=align;c.fillStyle=col;c.font='bold '+size+'px monospace';c.fillText(str,x,y)
}
function draw(t){
 c.drawImage(sky,0,0)
 for(let [x,y,z] of stars){
 let f=(z+t*.12)%1
 c.fillStyle='rgba(210,234,255,'+(.2+f*.75)+')'
 c.fillRect(W*(.5+(x-.5)*(1+f)),H*(.5+(y-.5)*(1+f)),1+f,1+f)}
 if(raceMode()){drawRace();return}
 if(state==='pick')return
 if(state==='home'){
 model({x:W*.21/S,y:H*.08/S,z:0,i:0},false,3.6,.65,.6+.08*Math.sin(t),-.38)
 return}
 for(let b of [...bots].sort((a,b)=>b.z-a.z)){
 model(b,true,b.r/32,.2*Math.sin(t+b.phase),.15)
 let [x,y,f]=project(b.x,b.y,b.z)
 if(b.max>1){
 c.fillStyle='#151830';c.fillRect(x-b.r*f,y-b.r*f*1.6,2*b.r*f,5)
 c.fillStyle=enemy[b.k]||'#ff4774';c.fillRect(x-b.r*f,y-b.r*f*1.6,2*b.r*f*b.hp/b.max,5)}
 }
 for(let p of team)if(p.hp>0){
 let [x,y,f]=project(p.x,p.y,450)
 c.strokeStyle=colors[p.i];c.lineWidth=1.5;c.beginPath();c.arc(x,y,15*f,0,7);c.stroke()
 c.fillStyle=colors[p.i];c.fillRect(x-2,y-2,4,4)
 let [px,py]=project(p.x,p.y,0)
 if(Math.hypot(px-x,py-y)<45*S)c.globalAlpha=.52
 model(p,false,.78,0,.54,p.bank*.45)
 c.globalAlpha=1
 }
 for(let a of [...shots,...sparks]){
 let [x,y,f]=project(a.x,a.y,a.z)
 if(a.p&&!a.life){
 let [u,v]=project(a.x,a.y,a.z+95)
 c.strokeStyle=a.color;c.lineWidth=3*f;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()}
 light(x,y,(a.hit?11:a.life?2:4)*f,a.color)
 if(a.hit)light(x,y,5*f,'white')
 }
 write(label().toUpperCase(),16,30,'white',Math.min(16,W/30))
 write((bots.length+queue.length)+' HOSTILES',16,51,'#a0badf',12)
 for(let p of team){
 let w=Math.min(225,W/count-12),x=W/2+(p.i-count/2)*(w+12)+6
 c.fillStyle='#080e26dc';c.fillRect(x,H-65,w,60)
 write('P'+(p.i+1)+' '+Math.ceil(p.hp)+' HP',x+6,H-45,colors[p.i],Math.min(14,w/8))
 write(p.animal.name+' / '+p.cash+' PTS',x+6,H-27,'white',12)
 c.fillStyle='#34395a';c.fillRect(x+6,H-18,w-12,6);c.fillStyle=colors[p.i];c.fillRect(x+6,H-18,(w-12)*p.hp/100,6)}
}
let last=0
function frame(ms){
 soundtrack()
 let dt=Math.min(.08,(ms-last)/1000);last=ms
 while(!atlas.open&&(state==='play'||state==='race')&&dt>0){let step=Math.min(.01,dt);if(state==='race')raceTick(step);else tick(step);dt-=step}
 draw(ms/1000);requestAnimationFrame(frame)
}
let localOwner=false
function bootGame(){
 level=progress.last;resize();menu('home');requestAnimationFrame(frame)
}
function checkLocalInstall(){
 const profile=location.pathname.match(/^\/[a-z]:\/Users\/[^/]+\//i)
 if(location.protocol!=='file:'||location.host||!profile)return bootGame()
 const marker=new Image()
 marker.onload=()=>{
  localOwner=marker.naturalWidth===9&&marker.naturalHeight===1
  bootGame()
 }
 marker.onerror=bootGame
 marker.src=profile[0]+'AppData/Local/GalaxyRescue/solar-nine.svg'
}
checkLocalInstall()















