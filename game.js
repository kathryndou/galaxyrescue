'use strict'
const $=s=>document.querySelector(s), canvas=$('canvas'); let c=canvas.getContext('2d')
const colors=['#60ffff','#ff78b7','#ffdf60','#7f96ff'], enemy=['#55fa85','#bc73ff','#ff8738'], damage=[2.2,5.5,11,50], points=[1,20,50,100]
const galaxies=['Orion Drift','Ember Reach','Jade Horizon'], hues=[225,339,172]
const controls=['wasd','arrowup arrowleft arrowdown arrowright','ijkl','-p[]'].map(s=>s.includes(' ')?s.split(' '):[...s])
let W,H,S,sky,count=1,level=0,state,team=[],bots=[],shots=[],sparks=[],queue=[],time=0,spawn=0,keys={},stars=Array.from({length:450},()=>[Math.random(),Math.random(),Math.random()])
const galaxy=()=>Math.floor(level/10), label=()=> (galaxy()+1)+" / "+galaxyName(galaxy())+'  /  STAGE '+(level%10+1)+' OF 10'
const prefixes=['Nova','Vega','Lyra','Solar','Ion','Lunar','Echo','Astral','Polar','Titan']
const suffixes=['Vale','Rift','Halo','Spire','Sea','Crown','Belt','Veil','Gate','Expanse']
const sectors=['','Azure ','Crimson ','Golden ','Silent ','Frozen ','Emerald ','Violet ','Silver ','Eternal ']
const galaxyCount=100000,finalLevel=galaxyCount*10-1
function galaxyName(n){
 if(n<galaxies.length)return galaxies[n]
 const region=Math.floor(n/1000)
 return sectors[Math.floor(n/100)%10]+prefixes[Math.floor(n/10)%10]+' '+suffixes[n%10]+(region?' '+(region+1):'')
}
const galaxyHue=n=>hues[n]??n*137.508%360
// Keep spawn intervals and projectile travel times positive in distant galaxies.
const difficulty=()=>Math.min(galaxy(),2)+Math.max(0,Math.min(galaxy(),99)-2)/50+Math.max(0,Math.min(galaxy(),999)-99)/450
const atlas=$('dialog'), saveKey='galaxy-rescue-v1'
let progress={cleared:Array(galaxyCount).fill(0),pilots:[],last:0},persistent=true
function readProgress(raw){
 const data=JSON.parse(raw)
 if(!Array.isArray(data?.cleared)||!data.cleared.length||data.cleared.length>galaxyCount||
    !data.cleared.every(n=>Number.isInteger(n)&&n>=0&&n<=10)||
    !Array.isArray(data.pilots)||data.pilots.length>4||
    !Number.isInteger(data.last)||data.last<0||data.last>finalLevel)throw Error('Invalid campaign')
 for(const p of data.pilots){
  if(p==null)continue
  if(typeof p!=='object'||Array.isArray(p)||
     ![p.score??0,p.cash??0].every(n=>Number.isSafeInteger(n)&&n>=0)||
     (p.picks!=null&&(typeof p.picks!=='object'||!Object.values(p.picks).every(v=>typeof v==='string'))))
   throw Error('Invalid pilot')
  if(p.animal){
   p.picks={[Math.floor(data.last/10)]:p.animal}
   delete p.animal
  }
 }
 const size=data.cleared.length
 data.cleared.length=galaxyCount
 data.cleared.fill(0,size)
 return data
}
try{
 const raw=localStorage.getItem(saveKey)
 if(raw!==null)progress=readProgress(raw)
}catch{persistent=false}
function furthestStage(){
 const i=progress.cleared.findIndex(n=>n!==10)
 return i<0?finalLevel:i*10+progress.cleared[i]
}
// Replaying an earlier stage never moves the campaign checkpoint backwards.
progress.last=furthestStage()
count=[1,2,3,4].includes(progress.players)?progress.players:1
function save(){
 progress.players=count
 try{
  localStorage.setItem(saveKey,JSON.stringify(progress))
  persistent=true
 }catch{persistent=false}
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
 const mode=progress.muted||atlas.open?'':state==='race'?'race':state==='play'?(rexPractice||level%10===9?'boss':'battle'):''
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
const upgrades=['gun','defense','speed']
const maxLevel=1000,upgradePrice=500
function bank(pilots=team){
 for(const {i,gun,defense,speed,cash,score,picks,unlocked} of pilots)
  progress.pilots[i]={gun,defense,speed,cash,score,picks,unlocked}
 save()
}
const speedFactor=p=>1+.1*(Math.min(p.speed,5)-1)+Math.max(0,p.speed-5)*.002
const loadTeam=(size=count)=>Array.from({length:size},(_,i)=>{
 const pilot=progress.pilots[i]||{}
 const picks=pilot.picks||{},unlocked={}
 const selected=picks.preferred??picks[galaxy()]??picks[Math.floor(progress.last/10)]??Object.values(picks).at(-1)
 const p={i,cash:pilot.cash||0,score:pilot.score||0,picks,unlocked,animal:selected===noAnimal.name?noAnimal:animals.find(a=>a.name===selected)}
 for(const k of upgrades){
  const max=pilot.unlocked?.[k]??pilot[k]
  unlocked[k]=Number.isInteger(max)&&max>=1&&max<=maxLevel?max:1
  p[k]=Number.isInteger(pilot[k])&&pilot[k]>=1&&pilot[k]<=unlocked[k]?pilot[k]:unlocked[k]
 }
 return p
})
function launch(destination){
 if(!Number.isInteger(destination)||destination<0||destination>furthestStage())return
 level=destination
 team=loadTeam()
 chooseAnimals()
}
// Bonuses are percentages for movement, firing rate, damage reduction and projectile speed.
const attackCooldown=8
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
function animalPanels(animal,vertex,jaw=0){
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
   const bottom=2+jaw*23
   if(jaw)panel(body,[[0,-6],[15,-8],[13,bottom+3],[0,bottom+6]])
   panel(dark,[[0,-6],[14,-8],[10,bottom-1],[0,bottom]])
   if(jaw)for(let j=0;j<3;j++)panel(white,[[j*4,bottom],[4+j*4,bottom-1],[2+j*4,bottom-6]])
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
const noAnimal={name:'No Animal',stats:[0,0,0,0],perk:'No animal perks or attacks'}
const animals=packs.flatMap((pack,i)=>pack.split(' ').map((entry,j)=>{
 const [name,hex]=entry.split(':')
 const stats=bonuses[i]
 const perk=stats.map((n,j)=>n?'+'+n+'% '+traits[j]:'').filter(Boolean).join(' / ')
 return {name,design:designs[i*10+j],icon:String.fromCodePoint(parseInt(hex,16)),perk,stats}
}))
let rexPractice=false
function fightRex(){
 rexPractice=true
 team=loadTeam()
 for(const p of team)p.animal??=noAnimal
 beginStage()
}
function beginStage(){
    start()
    state='play';$('main').hidden=true;$('#go').hidden=false;$('#pause').hidden=false;$('#map').hidden=rexPractice
    document.activeElement?.blur()
}
function chooseAnimals(returnTo){
 let current=returnTo?0:team.findIndex(p=>!p.animal)
 if(current===-1)return beginStage()
 state='pick';keys={}
 $('main').hidden=false
 $('#map').hidden=$('#pause').hidden=$('#go').hidden=true
 $('main [onclick]').hidden=false
 $('#tag').textContent=label()
 $('h1').innerHTML=returnTo?'CHANGE <em>ANIMAL</em>':'CHOOSE YOUR <em>ANIMAL</em>'
 const panel=$('section')
 panel.innerHTML='<div class="animals"><div id="pilots"></div><input type="search" id="findPet" placeholder="Search 100 animals" aria-label="Animal name"> <select id="trait" aria-label="Filter by perk"><option>All perks</option></select> <b id="total"></b><div id="roster"></div></div>'
 const search=$('#findPet'),filter=$('#trait'),grid=$('#roster')
 traits.forEach(t=>filter.add(new Option(t)))
 function refresh(){
  $('#info').textContent=returnTo?'Select a player, then choose their new animal.':'P'+(current+1)+' picks next. Keep your animal until you choose to change it.'
  $('#pilots').replaceChildren()
  for(const p of team){
   const tab=document.createElement('button')
   tab.textContent='P'+(p.i+1)+' / '+(p.animal?.name||'Choose')
   tab.disabled=!returnTo&&!!p.animal
   tab.style.color=colors[p.i]
   tab.classList.toggle('active',p.i===current)
   tab.onclick=()=>{current=p.i;refresh()}
   $('#pilots').append(tab)
  }
  grid.replaceChildren()
  const matches=animals.filter(a=>a.name.toLowerCase().includes(search.value.trim().toLowerCase())&&(!filter.selectedIndex||a.stats[filter.selectedIndex-1]))
  $('#total').textContent=matches.length+' / 100'
  if(!matches.length)grid.textContent='No matches. Try another name or select All perks.'
  for(const animal of [...matches,noAnimal]){
   const button=document.createElement('button')
   if(animal===noAnimal)button.style.gridColumn='1 / -1'
   button.innerHTML=animal.name+'<small>'+animal.perk+'</small>'
   button.prepend(previewJet(animal))
   button.classList.toggle('active',team[current].animal===animal)
   button.onclick=()=>{
    if(state!=='pick')return
    const pilot=team[current]
    pilot.animal=animal
    pilot.mouthLaser=null
    pilot.picks[galaxy()]=pilot.picks.preferred=animal.name
    progress.pilots[pilot.i]={...progress.pilots[pilot.i],picks:pilot.picks}
    save()
    if(returnTo){
     if(returnTo==='pause'||returnTo==='dead')checkpoint[current].animal=animal
     return menu(returnTo)
    }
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
 back.textContent=returnTo?'Cancel':'Back to title'
 back.onclick=()=>{
  if(returnTo)return menu(returnTo)
  level=progress.last;resize();menu('home')
 }
 panel.append(back)
 refresh()
}

function openMap(){
 if(rexPractice)return
 if(atlas.open||raceMode()||arenaMode()||state==='cinema')return
 keys={}
 const grid=$('#grid'),jump=$('#jump'),pageSize=100
 let first=0,selected=galaxy()
 jump.max=galaxyCount
 const unlocked=Math.floor(furthestStage()/10)
 $('#note').textContent='Beat the stage 10 boss to unlock the next galaxy. '+(state==='play'||state==='pause'?'Travel restarts the selected stage. Unfinished stage points will be lost. ':'')+(persistent?'Progress saves in this browser.':'Saving unavailable. Progress lasts until you close this page.')
 function select(i){
 if(i>unlocked)return
 const done=progress.cleared[i]
 grid.querySelector('.active')?.classList.remove('active')
 selected=i
 jump.value=i+1
 grid.children[i-first].classList.add('active')
 $('#destination').textContent=(i+1)+' / '+galaxyName(i)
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
 function showPage(index){
  first=Math.floor(index/pageSize)*pageSize
  const end=Math.min(first+pageSize,galaxyCount)
  grid.replaceChildren()
  $('#prevPage').disabled=first===0
  $('#nextPage').disabled=end===galaxyCount
  $('#range').textContent=(first+1)+' - '+end+' of '+galaxyCount
  for(let i=first;i<end;i++){
   const b=document.createElement('button')
   b.disabled=i>unlocked
   b.innerHTML='<span>'+(i+1)+' / '+galaxyName(i)+'</span><small>'+(b.disabled?'Locked':progress.cleared[i]===10?'Cleared':progress.cleared[i]+' of 10')+'</small>'
   b.style.borderLeft='4px solid hsl('+galaxyHue(i)+',90%,65%)'
   b.onclick=()=>select(i)
   if(i===selected)b.className='active'
   grid.append(b)
  }
  jump.value=index+1
  if(index<=unlocked)select(index)
  else{
   $('#destination').textContent=(index+1)+' / '+galaxyName(index)+' (Locked)'
   $('#stages').replaceChildren()
   grid.children[index-first].style.outline='2px solid #8ef4ff'
  }
  grid.children[index-first].scrollIntoView({block:'center'})
 }
 $('#prevPage').onclick=()=>showPage(first-pageSize)
 $('#nextPage').onclick=()=>showPage(first+pageSize)
 $('#latest').onclick=()=>showPage(unlocked)
 $('#travel').onsubmit=e=>{e.preventDefault();showPage(jump.valueAsNumber-1)}
 atlas.showModal()
 showPage(galaxy())
}
$('#close').onclick=()=>atlas.close()
$('#map').onclick=openMap
atlas.onclose=()=>{keys={};document.activeElement?.blur()}
// Bake the sky once per sector and viewport so flight never samples terrain noise.
let skyKey=''
function resize(){
 const key=innerWidth+'x'+innerHeight+'@'+galaxy()
 if(key===skyKey)return
 skyKey=key
 W=canvas.width=innerWidth;H=canvas.height=innerHeight;S=Math.min(W/1040,H/640)
 sky=document.createElement('canvas');sky.width=W;sky.height=H
 const g=sky.getContext('2d'),h=galaxyHue(galaxy())
 let seed=galaxy()+3157
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const field=Float32Array.from({length:65536},random)
 function noise(x,y){
  const i=Math.floor(x),j=Math.floor(y),a=i&255,b=(i+1)&255,m=(j&255)*256,n=((j+1)&255)*256
  let u=x-i,v=y-j
  u*=u*(3-2*u);v*=v*(3-2*v)
  return (field[m+a]*(1-u)+field[m+b]*u)*(1-v)+(field[n+a]*(1-u)+field[n+b]*u)*v
 }
 function terrain(x,y){
  let sum=0,amp=.5
  for(let i=0;i<6;i++){
   sum+=amp*noise(x,y)
   ;[x,y]=[1.61*x-1.23*y+31,1.23*x+1.61*y+7]
   amp*=.5
  }
  return sum
 }
 const tile=document.createElement('canvas')
 function texture(w,h,shade){
  tile.width=w;tile.height=h
  const ctx=tile.getContext('2d'),img=ctx.createImageData(w,h)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)shade(img.data,4*(y*w+x),(x+.5)/w,(y+.5)/h)
  ctx.putImageData(img,0,0)
 }
 const tint=[0,240,120].map(d=>.52+.48*Math.cos((h+d)*Math.PI/180))
 texture(512,288,(pixels,i,u,v)=>{
  const cloud=terrain(6*u,4*v),dust=terrain(18*u+cloud,13*v)
  const band=v-.84+.7*u+.5*(cloud-.5)
  const strength=Math.exp(-band*band*17)*Math.max(0,cloud+dust-.67)**2
  for(let k=0;k<3;k++)pixels[i+k]=[3,6,16][k]+strength*(50+155*tint[k])+cloud*(k+1)*4
  pixels[i+3]=255
 })
 g.drawImage(tile,0,0,W,H)
 for(let i=0;i<3300;i++){
  const x=random()*W,y=random()*H,r=.35+random()**8*1.4
  g.fillStyle=i%7?'#d9ebff':'#ffdfb3';g.globalAlpha=random()*.85
  g.fillRect(x,y,r,r)
 }
 g.globalAlpha=1
 const x=.79*W,y=.29*H,r=193*S
 const halo=g.createRadialGradient(x,y,r*.98,x,y,r*1.42)
 halo.addColorStop(0,'#99eaff');halo.addColorStop(.12,'#478dfc75');halo.addColorStop(1,'#17379500')
 g.fillStyle=halo;g.fillRect(x-r*1.45,y-r*1.45,r*2.9,r*2.9)
 const res=Math.min(640,Math.max(128,Math.ceil(2*r)))
 texture(res,res,(pixels,i,u,v)=>{
  const a=u*2-1,b=v*2-1,d=1-a*a-b*b
  if(d<=0)return
  const z=Math.sqrt(d),lon=Math.atan2(a,z)*3,lat=Math.asin(b)*3
  const land=terrain(lon+4,lat+10)
  const clouds=Math.min(1,Math.max(0,(terrain(lon*2+land,lat*4+land*2)-.52)*4))
  const sun=Math.max(0,-.79*a-.57*b-.21*z)
  const rim=(1-z)**3
  const glint=land<.5?Math.max(0,-.63*a-.46*b+.625*z)**55:0
  for(let k=0;k<3;k++){
   const ground=land>.5?(55+120*land)*(.55+.45*tint[k]):[9,45,88][k]
   pixels[i+k]=[4,9,23][k]+sun*(ground*(1-clouds)+clouds*230)+glint*100+
    [88,175,255][k]*rim*(.24+sun*1.6)
  }
  pixels[i+3]=Math.min(255,d*res*85)
 })
 g.drawImage(tile,x-r,y-r,r*2,r*2)
 const sunX=x-r*.82,sunY=y-r*.61
 const sun=g.createRadialGradient(sunX,sunY,0,sunX,sunY,r*.88)
 sun.addColorStop(0,'#ffffff');sun.addColorStop(.04,'#ffe9b7');sun.addColorStop(.19,'#ffbc6e69');sun.addColorStop(1,'#ffa45c00')
 g.fillStyle=sun;g.fillRect(sunX-r,sunY-r,2*r,2*r)
}
onresize=resize
const raceLength=3000, prizes=[100,50,20]
const liveries=[...colors,'#fe7739','#87ff69','#eb82ff','#ff4747','#94beff','#ffeac3']
let racers=[],raceTime=0
let arena
const arenaMode=()=>state==='arena'||state==='arenaPause'||state==='arenaOver'
function startArena(){
 const n=Math.max(2,count)
 const pilots=Array.from({length:n},(_,i)=>{
  const a=Math.PI+2*Math.PI*i/n
  return {i,x:360*Math.cos(a),y:175*Math.sin(a),z:0,hp:100,cd:0,flash:0,
   animal:team[i]?.animal||animals[i*10]}
 })
 arena={pilots,bullets:[],clock:-3,radius:1}
 resumeArena()
}
function resumeArena(){
 state='arena';keys={}
 $('main').hidden=$('#map').hidden=true
 $('#pause').hidden=false
 document.activeElement?.blur()
}
function arenaMenu(done){
 state=done?'arenaOver':'arenaPause';keys={}
 $('main').hidden=false
 $('#pause').hidden=$('#map').hidden=$('main [onclick]').hidden=true
 const winner=arena.pilots.find(p=>p.hp>0)
 $('#tag').textContent='LOCAL PVP / ORBIT ARENA'
 $('h1').innerHTML=done?(winner?'P'+(winner.i+1)+' <em>WINS</em>':'<em>DRAW</em>'):'PAUSED'
 $('#info').textContent='Equal guns and health. Dodge enemy shots and stay inside the ring. Last pilot flying wins.'
 const back=document.createElement('button')
 back.textContent='Quit to title'
 back.onclick=()=>{arena=null;menu('home')}
 $('section').replaceChildren(back)
 $('#go').textContent=done?'Rematch →':'Resume →'
 $('#go').onclick=done?startArena:resumeArena
}
const outsideArena=p=>Math.hypot(p.x/480,p.y/250)>arena.radius
function arenaTick(dt){
 const {pilots,bullets}=arena
 arena.clock+=dt
 if(arena.clock<0)return
 arena.radius=1-fraction((arena.clock-10)/45)
 const pads=navigator.getGamepads?.()||[]
 for(const p of pilots){
  if(p.hp<=0)continue
  const [u,l,d,r]=controls[p.i],pad=pads[p.i]
  const axis=j=>Math.abs(pad?.axes[j])>.2?pad.axes[j]:0
  const dx=(keys[r]||0)-(keys[l]||0)+axis(0),dy=(keys[d]||0)-(keys[u]||0)+axis(1)
  const step=dt*285/Math.max(1,Math.hypot(dx,dy))
  p.x=clamp(p.x+dx*step,475);p.y=clamp(p.y+dy*step,248)
  p.flash-=dt
  if(outsideArena(p)||!arena.radius)p.hp=Math.max(0,p.hp-16*dt)
 }
 const alive=pilots.filter(p=>p.hp>0)
 for(const p of alive){
  if(alive.length<2||(p.cd-=dt)>0)continue
  const dist=q=>Math.hypot(q.x-p.x,q.y-p.y)
  const target=alive.filter(q=>q!==p).sort((a,b)=>dist(a)-dist(b))[0]
  const angle=Math.atan2(target.y-p.y,target.x-p.x)
  bullets.push({p,x:p.x,y:p.y,vx:475*Math.cos(angle),vy:475*Math.sin(angle)})
  p.cd=.42;pew(p)
 }
 arena.bullets=bullets.filter(b=>{
  b.x+=dt*b.vx;b.y+=dt*b.vy
  const victim=alive.find(p=>p!==b.p&&p.hp>0&&Math.hypot(b.x-p.x,b.y-p.y)<26)
  if(!victim)return Math.abs(b.x)<520&&Math.abs(b.y)<290
  victim.hp=Math.max(0,victim.hp-10);victim.flash=.12
  return false
 })
 if(pilots.filter(p=>p.hp>0).length<2)arenaMenu(true)
}
function drawArena(){
 const {clock,radius,pilots,bullets}=arena
 c.fillStyle='#050b24aa';c.fillRect(0,0,W,H)
 c.save();c.translate(W/2,H/2);c.scale(S,S)
 c.strokeStyle='#679bff38';c.lineWidth=1
 c.beginPath()
 for(let i=-500;i<=500;i+=50){c.moveTo(i,-250);c.lineTo(i,250)}
 for(let i=-250;i<=250;i+=50){c.moveTo(-500,i);c.lineTo(500,i)}
 c.stroke()
 c.beginPath();c.ellipse(0,0,480*radius,250*radius,0,0,Math.PI*2)
 c.fillStyle='#11448b52';c.fill()
 c.strokeStyle=clock<10?'#64ffed':'#ff8074';c.lineWidth=3;c.stroke()
 write('ORBIT ARENA   /   '+(clock<10?'RING CLOSES IN '+Math.ceil(10-Math.max(0,clock))+'s':'RING CLOSING'),0,-282,'#beeeff',17,'center')
 for(const p of pilots){
  if(p.hp<=0)continue
  const col=colors[p.i]
  sceneRing(p.x,p.y,26,outsideArena(p)?'#ff4a50':col,2)
  model(p,false,.47,0,.8,0,sceneCamera)
  write('P'+(p.i+1)+'  '+Math.ceil(p.hp),p.x,p.y-34,col,14,'center')
 }
 for(const b of bullets){
  c.beginPath();c.moveTo(b.x,b.y);c.lineTo(b.x-b.vx*.04,b.y-b.vy*.04)
  c.strokeStyle=colors[b.p.i];c.lineWidth=4;c.stroke()
  light(b.x,b.y,4,colors[b.p.i])
 }
 if(clock<0)write(Math.ceil(-clock),0,20,'white',72,'center')
 write(pilots.map(p=>'P'+(p.i+1)+' '+['WASD','ARROWS','IJKL','- P [ ]'][p.i]).join('   /   '),0,297,'#ddfaff',17,'center')
 c.restore()
}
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
function givePoints(from,to,amount){
 if(from===to||!Number.isSafeInteger(amount)||amount<1||amount>from.cash||!Number.isSafeInteger(to.cash+amount))return false
 from.cash-=amount
 to.cash+=amount
 return true
}
function transferMenu(panel){
 const details=document.createElement('details')
 details.innerHTML='<summary>Give points</summary><form class="transfer"><label>From <select></select></label> <label>To <select></select></label> <label>Points <input type="number" min="1" step="1" required></label> <button>Give points</button><small role="status"></small></form>'
 const form=details.querySelector('form'),[from,to,amount,send]=form.elements
 const status=form.querySelector('small')
 const pilots=team.concat(loadTeam(4).slice(team.length))
 for(const p of pilots){
  from.add(new Option('',p.i))
  to.add(new Option('',p.i))
 }
 to.value='1'
 function refresh(){
  for(const p of pilots){
   const label='P'+(p.i+1)+' / '+p.cash+' pts'
   from.options[p.i].text=to.options[p.i].text=label
   to.options[p.i].disabled=p.i===from.selectedIndex
  }
  if(from.value===to.value)to.selectedIndex=(from.selectedIndex+1)%4
  amount.max=pilots[from.selectedIndex].cash
  send.disabled=Number(amount.max)<1
  status.textContent=send.disabled?'This player has no points available.':'Only available points move. Scores stay the same.'
 }
 from.onchange=refresh
 form.onsubmit=e=>{
  e.preventDefault()
  const a=pilots[from.selectedIndex],b=pilots[to.selectedIndex],n=amount.valueAsNumber
  if(!givePoints(a,b,n))return
  bank(pilots)
  amount.value=''
  refresh()
  status.textContent='P'+(a.i+1)+' gave '+n+' points to P'+(b.i+1)+'.'
 }
 refresh()
 panel.append(details)
}
function equipment(panel,p,buy){
 for(const k of upgrades){
  const group=document.createElement('span'),input=document.createElement('input')
  group.className='equipment'
  input.setAttribute('aria-label','P'+(p.i+1)+' '+k+' level')
  const max=p.unlocked[k]
  input.type='number';input.min=1;input.max=max;input.step=1
  group.insertAdjacentHTML('beforeend','<small>'+k+' · '+max+' / '+maxLevel+' unlocked</small>')
  input.value=p[k]
  input.onchange=()=>{
   const n=Number(input.value)
   if(Number.isInteger(n)&&n>=1&&n<=max){p[k]=n;bank()}
   input.value=p[k]
  }
  group.append(input)
  if(buy){
   const affordable=Math.min(maxLevel-max,Math.floor(p.cash/upgradePrice))
   for(const levels of affordable>1?[1,affordable]:[1]){
    const b=document.createElement('button'),cost=levels*upgradePrice
    b.textContent=max===maxLevel?'Max unlocked':'Buy +'+levels+' · '+cost+' pts'
    b.disabled=levels>affordable
    b.onclick=()=>{
     if(p.cash<cost||max+levels>maxLevel||p.unlocked[k]!==max)return
     p.cash-=cost
     p[k]=p.unlocked[k]=max+levels
     bank();menu(state)
    }
    group.append(b)
   }
  }
  panel.append(group)
 }
}
function menu(mode){
 if(mode!=='home')showPickerOnHome=true
 if(mode==='home'){level=progress.last;rexPractice=false;foxSkin=foxSkins[0]}
 $('#go').hidden=false
 $('#map').hidden=true;state=mode;keys={};$('main').hidden=false;$('#pause').hidden=true
 let home=mode==='home',shop=mode==='shop',dead=mode==='dead',win=mode==='win'
 $('#tag').textContent=home?'✦   100,000 galaxies   /   1,000,000 stages':label()
 $('h1').innerHTML=home?'GALAXY<br><em>RESCUE</em>':shop?'STAGE <em>CLEAR</em>':dead?'SQUAD<br><em>DOWN</em>':win?'GALAXY<br><em>SAVED</em>':'PAUSED'
 $('#info').innerHTML=home?'Steer your jet to line up shots. Both forms fire bullets automatically. Special attacks recharge in 8 seconds.<br>Choose a Dragon skin for dragon attacks. As Kitsune, hold T to grab a meteor. Steer to aim and release T to throw it. After 10 throws, wait 8 seconds.':shop?'All jets repaired. Spend 500 points per upgrade.<br>Gun adds barrels up to five, then increases damage. Defense reduces incoming damage.':win?'Final boss defeated! Explore the galaxy map to revisit any sector.':dead?'Retry with your squad’s points and upgrades from the start of this stage.':'Steer with WASD, arrows, IJKL or - P [ ]. Press Esc to resume.'
 const results=mode==='results'
 $('main [onclick]').hidden=raceMode()
 if(raceMode()){
  $('#tag').textContent='GALAXY RACE / ' + (10-team.length) + ' BOTS / 3,000 M'
  $('h1').innerHTML=results?'RACE <em>OVER</em>':'PAUSED'
  $('#info').textContent=results?'1st +100 / 2nd +50 / 3rd +20 / 4th–10th +10. Upgrades cost 500 each.':'Fly up, down, left and right through turquoise rings to boost.'
 }
 if(shop||results)$('#info').innerHTML+='<br>After level 5, gun damage rises and speed gains are smaller.'
 let panel=$('section');panel.innerHTML=''
 function button(title,fn,active=false){
 let b=document.createElement('button');b.textContent=title;b.onclick=fn;b.className=active?'active':'';panel.append(b);return b}
 if(home){
 $('#tag').textContent=(persistent?'Checkpoint | ':'Saving unavailable | ')+label()
 button('Choose skin',openSkinPicker)
 button('Galaxy race',startRace)
 panel.insertAdjacentHTML('beforeend','<small>Auto throttle · ' + count + ' local / ' + (10-count) + ' bots / Fly through rings to boost</small>')
 button('PvP arena · '+Math.max(2,count)+' players',startArena)
 panel.insertAdjacentHTML('beforeend','<small>Local PvP · Dodge auto-fire and stay inside the shrinking ring</small><small>Local players · PvP requires at least 2</small>')
 for(let i=1;i<=4;i++)button(i,()=>{count=i;save();menu(mode)},count===i)
 panel.insertAdjacentHTML('beforeend','<small>'+['P1 WASD','P2 Arrows','P3 IJKL','P4 - P [ ]'].slice(0,count).join(' · ')+'  /  Gamepads supported</small>')
 team=loadTeam()
 button('Change animal',()=>chooseAnimals(mode))
 transferMenu(panel)
 const settings=document.createElement('details')
 settings.innerHTML='<summary>Choose equipment levels</summary>'
 for(const p of team){
  settings.insertAdjacentHTML('beforeend','<small>P'+(p.i+1)+'</small>')
  equipment(settings,p,false)
 }
 panel.append(settings)
 }else if(rexPractice){
  $('main [onclick]').hidden=true
  $('#tag').textContent='T-REX / BOSS PRACTICE'
  if(mode==='rexWin')$('h1').innerHTML='T-REX <em>DEFEATED</em>'
  $('#info').textContent='Practice fights leave your campaign progress and points unchanged.'
  button('Quit to title',()=>menu('home'))
  $('#go').textContent=mode==='pause'?'Resume →':'Fight again →'
  $('#go').onclick=()=>{
   if(mode!=='pause')return fightRex()
   state='play';$('main').hidden=true;$('#pause').hidden=false
   document.activeElement?.blur()
  }
  return
 }else{
 team.forEach((p,i)=>{
 panel.insertAdjacentHTML('beforeend','<small style="color:'+colors[i]+'">P'+(i+1)+' · '+(results?'#'+p.place+' +'+p.reward+' pts / ':'')+p.score+' points earned · '+p.cash+' available</small>')
 if(shop||results)equipment(panel,p,true)
 })
 if(shop||dead||mode==='pause')button('Change animal',()=>chooseAnimals(mode))
 if(!win)button('Quit to title',()=>{level=progress.last;resize();menu('home')})
 }
 $('#go').textContent=(results?'Race again':home?(level?'Continue ':'Launch ')+(galaxy()+1)+' / Stage '+(level%10+1):shop?(level%10===9?'Next galaxy':'Next stage'):dead?'Retry stage':win?'Return to title':'Resume')+'   →'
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
let checkpoint,blast,acidSplash,rexBoss=false,doubleBoss=false,bossArrival=null
let fruits=[],nextFruit=0
const meteorHP=3
const meteorLimit=10
let meteors=[],heldRock=null,nextRock=0,meteorThrows=0,meteorReady=0
function spawnMeteor(initial=false){
 const side=Math.random()<.5?1:-1
 meteors.push({
  x:initial?Math.random()*900-450:-side*560,y:Math.random()*480-240,z:0,
  vx:side*(80+Math.random()*85),vy:Math.random()*95-47.5,
  hp:meteorHP,r:12+Math.random()*9,spin:Math.random()*6
 })
}
function meteorTarget(){
 const p=team[0]
 let best=null,distance=Infinity
 for(const b of bots){
  if(b.hp<=0)continue
  const f=800/(800+b.z)
  const d=Math.hypot(b.x*f-p.x,b.y*f-p.y)
  if(d<distance){best=b;distance=d}
 }
 return best
}
function grabMeteor(){
 const p=team[0]
 if(time<meteorReady||heldRock||p.hp<=0||blast||holeStart!==null)return
 let distance=Infinity
 for(const m of meteors){
  if(m.thrown)continue
  const d=Math.hypot(m.x-p.x,m.y-p.y)
  if(d<distance){heldRock=m;distance=d}
 }
 if(heldRock)swoosh()
}
function releaseMeteor(){
 const m=heldRock
 heldRock=null
 if(!m||state!=='play'||atlas.open||team[0].hp<=0||blast||holeStart!==null)return
 m.thrown=true
 if(++meteorThrows===meteorLimit){
  meteorThrows=0
  meteorReady=time+attackCooldown
 }
 m.target=meteorTarget()
 m.until=time+.42
 swoosh()
}
function hitMeteor(from,shot){
 // Friendly fire only hits loose rocks. Enemy shots can break a held shield.
 const targets=shot.p?meteors.filter(m=>m!==heldRock&&!m.thrown):meteors
 const m=firstContact(from,shot,6,targets)
 if(!m)return false
 if(--m.hp===0){
  if(m===heldRock)heldRock=null
  meteors.splice(meteors.indexOf(m),1)
  burst(m,'#ff9142')
 }
 return true
}
function updateMeteors(dt){
 const p=team[0]
 if(p.hp<=0)heldRock=null
 meteors=meteors.filter(m=>{
  m.spin+=dt*(m.thrown?13:2)
  if(m===heldRock){
   const pull=1-Math.exp(-12*dt)
   m.x+=(p.x-m.x)*pull
   m.y+=(p.y+(p.y<-160?85:-85)-m.y)*pull
  }else if(m.thrown){
   if(!m.target?.hp)m.target=meteorTarget()
   const b=m.target
   const u=dt/Math.max(dt,m.until-time+dt)
   m.x+=((b?.x??p.x)-m.x)*u
   m.y+=((b?.y??p.y)-m.y)*u
   m.z+=((b?.z??1850)-m.z)*u
   if(time>=m.until){
    burst(m,foxSkin.accent)
    if(b)damageBot(b,p,b.k===3?b.max*.1:b.max,undefined,true,1)
    return false
   }
  }else{
   m.x+=m.vx*dt;m.y+=m.vy*dt
   if(Math.abs(m.y)>265&&m.y*m.vy>0)m.vy*=-1
   if(Math.abs(m.x)>565)return false
  }
  return true
 })
 if(meteors.length<5&&time>=nextRock){
  spawnMeteor()
  nextRock=time+.65
 }
}
function drawMeteors(){
 for(const m of meteors){
  const [x,y,f]=project(m.x,m.y,m.z)
  const held=m===heldRock
  if(held){
   beam(project(team[0].x,team[0].y,0),[x,y],foxColor('#bb69ff'),3)
   const b=meteorTarget()
   if(b){
    const [tx,ty,k]=project(b.x,b.y,b.z)
    sceneRing(tx,ty,Math.min(72*S,b.r*k+10*S),foxColor('#7fffff'),3*S)
   }
  }
  if(m.hp<meteorHP){
   const w=2*m.r*f,top=y-1.6*m.r*f
   c.fillStyle='#251724';c.fillRect(x-w/2,top,w,4*S)
   c.fillStyle=m.hp===1?'#ff5454':'#ffbd58'
   c.fillRect(x-w/2,top,w*m.hp/meteorHP,4*S)
  }
  c.save();c.translate(x,y);c.scale(f*m.r,f*m.r)
  if(!held){
   c.save()
   c.rotate(m.thrown?Math.atan2((m.target?.y??team[0].y)-m.y,(m.target?.x??team[0].x)-m.x):Math.atan2(m.vy,m.vx))
   const tail=m.thrown?6:3
   const fire=c.createLinearGradient(-tail,0,0,0)
   fire.addColorStop(0,m.thrown?foxSkin.accent+'00':'#ff351000');fire.addColorStop(1,m.thrown?foxSkin.accent:'#ffae42')
   polygon([[-tail,0],[0,-.8],[0,.8]],fire)
   c.restore()
  }
  c.rotate(m.spin)
  c.shadowColor=held?foxColor('#aa68ff'):m.thrown?foxSkin.accent:'#ff7324';c.shadowBlur=held?24:10
  polygon([[-1,-.3],[-.46,-1],[.39,-.88],[.94,-.28],[.76,.58],[.08,1],[-.8,.62]],'#613b3e')
  c.shadowBlur=0
  polygon([[-1,-.3],[-.46,-1],[.39,-.88],[.05,-.34],[-.65,.12]],'#d39068')
  polygon([[.05,-.34],[.94,-.28],[.76,.58],[.1,.76],[-.2,.2]],'#392837')
  polygon([[-.8,.62],[-.25,.09],[-.3,-.45],[-.12,.05],[.42,.34],[-.24,.24]],'#ffbd58')
  if(held)sceneRing(0,0,1.35+.1*Math.sin(time*9),foxColor('#9bffff'),.12)
  c.restore()
 }
}
const dragonPowers={q:'FIRE BREATH',x:'CLAW REND',c:'ICE SPIKES',f:'TAIL LASH',e:'LIGHTNING',g:'BLACK HOLE',t:'METEOR STORM'}
let dragonCasts=[],dragonReady={}
function dragonHit(b){
 if(b.hp<=0)return
 if(b.k===3)damageBot(b,team[0],b.max*.1,undefined,false,1)
 else destroyBot(b,team[0])
}
function castDragon(key){
 const p=team[0]
 if(p.hp<=0||blast||holeStart!==null||time<dragonReady[key])return
 if(key==='g'){
  if(dragonCasts.some(cast=>!cast.hit))return
  openBlackHole()
  return
 }
 const targets=bots.filter(b=>b.hp>0)
 if(!targets.length)return
 dragonReady[key]=time+attackCooldown
 const delay={q:.32,x:.18,c:.38,f:.34,e:.24,t:.55}[key]
 dragonCasts.push({key,start:time,delay,targets,hit:false})
 swoosh()
}
function updateDragonCasts(){
 dragonCasts=dragonCasts.filter(cast=>{
  const age=time-cast.start
  if(!cast.hit&&age>=cast.delay){
   cast.hit=true
   for(const b of cast.targets)dragonHit(b)
   if(audio&&!progress.muted)synth('noise',audio.currentTime,.24,2200,65,.35)
  }
  return age<cast.delay+.25
 })
}
function drawDragonCasts(){
 const p=team[0],color=foxSkin.accent
 const [px,py]=project(p.x,p.y,0)
 for(const {key,start,delay,targets} of dragonCasts){
  const age=time-start,u=fraction(age/delay)
  c.save()
  c.globalAlpha=1-fraction((age-delay)/.25)
  for(const b of targets){
   const [x,y]=project(b.x,b.y,b.z)
   const r=(b.k===3?100:46)*S
   if(key==='q'){
    const mouth=py+(p.fox?54:22)*S
    const tx=px+(x-px)*u,ty=mouth+(y-mouth)*u
    const a=Math.atan2(ty-mouth,tx-px)
    const dx=Math.sin(a)*r*u,dy=-Math.cos(a)*r*u
    polygon([[px,mouth],[tx+dx,ty+dy],[tx-dx,ty-dy]],color+'88')
    beam([px,mouth],[tx,ty],color,12)
    spiritGlow(tx,ty,r*1.4)
   }else if(key==='x'){
    for(const d of [-.45,0,.45]){
     const ax=x+(d-1)*r,ay=y+(.8+d)*r
     beam([ax,ay],[ax+2*r*u,ay-1.8*r*u],color,7)
    }
   }else if(key==='c'){
    for(let i=-2;i<=2;i++){
     const bx=x+i*r*.32,by=y+r
     const tx=bx+i*.22*r*u,ty=by-r*u*(2.5-.35*Math.abs(i))
     polygon([[bx-.26*r,by],[tx,ty],[bx+.26*r,by]],color)
     polygon([[bx,by],[tx,ty],[bx+.18*r,by]],'#efffff')
    }
   }else if(key==='f'){
    const tip=p.tips[0]||p
    const [sx,sy]=project(tip.x,tip.y,0)
    for(const [width,ink] of [[14,color],[4,'#fff']]){
     c.beginPath();c.moveTo(sx,sy)
     c.quadraticCurveTo(sx+(x-sx)*u+125*S*u,sy-125*S*u,sx+(x-sx)*u,sy+(y-sy)*u)
     c.strokeStyle=ink;c.lineWidth=width*S;c.stroke()
    }
   }else if(key==='e'){
    let last=[x,0]
    for(let i=1;i<=12;i++){
     const end=[x+(i===12?0:Math.sin(i*73+Math.floor(age*25))*r*.58),y*i*u/12]
     beam(last,end,color,5)
     last=end
    }
   }else if(key==='t'){
    const mx=x+(1-u)*W*.32,my=y-(1-u)*H
    beam([mx,my],[mx+65*S,my-115*S],color,22)
    light(mx,my,r*.56,color);light(mx,my,r*.41,'#392137')
    polygon([[mx-r*.3,my],[mx,my-r*.35],[mx+r*.22,my-r*.2]],'#ffba74')
   }
   if(u===1)sceneRing(x,y,r*(.4+4*(age-delay)),color,4*S)
  }
  c.restore()
 }
}
let shockStart=null
const shockCharge=1.8,shockBlast=3
let holeStart=null,holeReady=0,holeSpent=false
const pullDuration=1.45,holeDuration=1.9
function openBlackHole(){
 const p=team[0]
 if(p.hp<=0||blast||time<holeReady)return
 heldRock=null
 holeStart=time
 holeSpent=false
 holeReady=time+attackCooldown
 p.volley=null
 for(const pilot of team)pilot.mouthLaser=null
 swoosh()
 if(audio&&!progress.muted)synth('sine',audio.currentTime,holeDuration,230,30,.48)
}
function advanceBlackHole(dt){
 const age=time-holeStart
 if(bossArrival!==null)bossArrival+=dt
 if(age>=pullDuration&&!holeSpent){
  holeSpent=true
  for(const b of bots)if(b.hp>0){
   if(foxSkin.dragon&&b.k===3){dragonHit(b);continue}
   team[0].cash+=points[b.k]
   team[0].score+=points[b.k]
  }
  meteors=[]
  bots=bots.filter(b=>foxSkin.dragon&&b.k===3&&b.hp>0)
  shots=[];fruits=[];sparks=[];wrecks=[];acidSplash=null
 }
 if(age>=holeDuration){
  holeStart=null
  if(!bots.length&&!queue.length)clearStage()
 }
}
const foxSkins=[
 {name:'Galaxy',accent:'#60ffff'},
 {name:'Empereon',accent:'#ff630e',fur:'#ffffff',trim:'#ff5100',mantle:'#fff8f4',
  shades:['#321710','#863318','#cd4108','#ff5100','#ff7919','#ffbb89','#ffffff'],jewel:'#ff4300'},
 {name:'Normal',accent:'#00faff',fur:'#074aff',trim:'#00eaff',tail:'#008aff',
  shades:['#040d48','#001fb8','#003fff','#007aff','#00cfff','#00ffff','#caffff'],jewel:'#00ffef'}
]
foxSkins.push({...foxSkins[0],dragon:true},{...foxSkins[1],dragon:true},{
 name:'Normal',dragon:true,accent:'#42ff94',fur:'#00985c',trim:'#ffde46',tail:'#00bd78',
 shades:['#041e24','#004539','#00784a','#00bf66','#20f581','#ffdf54','#ecfff0'],jewel:'#ffb42e'
})
let foxSkin=foxSkins[0],nextSkin=null
for(const skin of foxSkins)skin.paint=new Map()
function chooseFoxSkin(){
 team[0].customJet=!!nextSkin
 foxSkin=nextSkin??foxSkins[0]
 nextSkin=null
}
// Map the original Galaxy artwork onto the active palette, preserving alpha and contrast.
function foxColor(hex){
 if(!foxSkin.shades)return hex
 const foxPaint=foxSkin.paint
 if(foxPaint.has(hex))return foxPaint.get(hex)
 const rgb=parseInt(hex.slice(1,7),16)
 const r=rgb>>16,g=(rgb>>8)&255,b=rgb&255
 const value=(Math.max(r,g,b)+Math.min(r,g,b))/2
 const shade=value<35?0:value<65?1:value<92?2:value<119?3:value<150?4:value<201?5:6
 const color=(r>140&&b>160&&g<135?foxSkin.jewel:foxSkin.shades[shade])+hex.slice(7)
 foxPaint.set(hex,color)
 return color
}
function start(){
 chooseFoxSkin()
 dragonReady={};dragonCasts=[]
 meteors=[];heldRock=null;nextRock=0;meteorThrows=meteorReady=0
 for(let i=0;i<5;i++)spawnMeteor(true)
 shockStart=null;holeStart=null;holeReady=0
 $('#map').textContent='Map'
 wrecks=[]
 fruits=[];nextFruit=5
 team[0].chewStart=-Infinity
 team[0].lockSpeech=-Infinity
 rexBoss=level%10===9&&Math.random()<.5
 doubleBoss=level%10===9&&Math.random()<.2
 bossArrival=null
 blast=acidSplash=null
 if(!rexPractice){progress.last=furthestStage();save()}
 resize();time=spawn=0;bots=[];shots=[];sparks=[];queue=[]
 team[0].laserReady=0;team[0].acidReady=0;team[0].crystalReady=0;team[0].volley=null
 team[0].missileReady=0;team[0].tridentReady=0;team[0].tips=[];team[0].fox=false
 team.forEach((p,i)=>Object.assign(p,{x:(i-(count-1)/2)*140,y:140,z:0,hp:campaignHealth,cd:0,bank:0,flash:0,mouthLaser:null,mouthLaserReady:0,glassReady:0}))
 checkpoint=team.map(p=>({...p}))
 if(rexPractice){
  rexBoss=true;doubleBoss=false
  spawnBosses()
  return
 }
 const waveSize=10+level%10*2+Math.round(difficulty()*6)+4*(count-1)
 for(let wave=0;wave<5;wave++){
  for(let i=1;i<=waveSize;i++)queue.push(i%8===0?2:i%4===0?1:0)
 }
 if(level%10===9)queue.push(3)
}
function pause(){
 if(state==='arena')arenaMenu(false)
 else if(state==='arenaPause')resumeArena()
 else if(state==='race')menu('pit')
 else if(state==='pit')resumeRace()
 else if(state==='play')menu('pause')
 else if(state==='pause')$('#go').click()
}
$('#pause').onclick=pause
onblur=()=>{keys={};if(state==='play'||state==='race'||state==='arena')pause()}
onkeydown=e=>{
 if(e.target.matches?.('input,select')||atlas.open||skinPicker.open)return
 const key=e.key.toLowerCase()
 if(state==='cinema'&&key!=='m'){
  if(!e.repeat&&key==='escape')finishScene()
  return
 }
 if(state==='play'&&!e.ctrlKey&&!e.altKey&&!e.metaKey){
  if(shockStart!==null&&key!=='escape'&&key!=='m')return
  if(key==='n'){
   const p=team[0]
   if(e.repeat||p.hp<=0||blast||holeStart!==null)return
   heldRock=null;dragonCasts=[]
   shockStart=time
   surroundPilot()
   p.x=p.y=p.bank=0
   if(!p.fox){p.fox=true;p.shift=time;p.tips=[]}
   p.flash=0
   bossArrival=null
   shots=[]
   swoosh()
   return
  }
  if(foxSkin.dragon&&Object.hasOwn(dragonPowers,key)){
   if(!e.repeat)castDragon(key)
   return
  }
  if(key==='g'){
   if(!e.repeat)openBlackHole()
   return
  }
  if(holeStart!==null&&key!=='escape'&&key!=='m')return
 }
 if(!e.repeat&&key==='q')return fireTails()
 if(state==='play'&&!e.ctrlKey&&!e.altKey&&!e.metaKey){
  if(key==='t'){
   if(!e.repeat)grabMeteor()
   return
  }
  if(key==='v'&&team[0].hp>0){
   const p=team[0]
   if(e.repeat)return
   p.focused=!p.focused
   if(p.focused)p.lockSpeech=time
   return
  }
  for(const p of team){
   const [laser,glass]=attackKeys[p.i]
   if(key!==laser&&key!==glass)continue
   e.preventDefault()
   if(e.repeat||!canUseAnimalAttacks(p))continue
   if(key===laser)fireMouthLaser(p)
   else fireGlass(p)
  }
 }
 if(!e.repeat&&key==='f'&&!e.ctrlKey&&!e.metaKey&&!e.altKey)return fireVolley('crystal')
 if(!e.repeat&&key==='c'&&!e.ctrlKey&&!e.metaKey&&!e.altKey)return fireAcid()
 if(!e.repeat&&key==='x'&&!e.ctrlKey&&!e.metaKey)return fireVolley('missile')
 if(!e.repeat&&key==='e'&&!e.ctrlKey&&!e.metaKey&&!e.altKey)return fireVolley('trident')
 if(!e.repeat&&key==='z'&&!e.ctrlKey&&!e.metaKey&&state==='play'&&team[0].hp>0){
  const p=team[0]
  p.fox=!p.fox;p.shift=time;p.tips=[];p.pickupParts=[]
  burst(p,foxColor('#26baff'));swoosh()
  return
 }
 if(!e.repeat&&key==='r'&&!e.ctrlKey&&!e.altKey&&!e.metaKey)return selfDestruct()
 if(!e.repeat&&key==='m')return toggleSound()
 if(!e.repeat&&key==='g')return openMap()
 keys[key]=1
 if(!e.repeat&&key==='escape')pause()
}
onkeyup=e=>{
 const key=e.key.toLowerCase()
 delete keys[key]
 if(key==='t'&&!foxSkin.dragon)releaseMeteor()
}
const clamp=(v,n)=>Math.max(-n,Math.min(n,v))
function burst(o,color){
 const size=o.k===3?2.5:1
 for(let i=0;i<22;i++){
  const a=i*2.4,speed=(50+Math.random()*260)*size
  const life=.25+Math.random()*.45
  sparks.push({x:o.x,y:o.y,z:o.z,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,vz:Math.random()*320-160,
   life,duration:life,color:i%4?color:'#ffcf87'})
 }
 if(o.k!==undefined&&audio&&!progress.muted){
  synth('noise',audio.currentTime,.34*size,1500,70,.28)
  synth('sine',audio.currentTime,.25*size,130,35,.3)
 }
}
const enemyHealthMultiplier=1.2,enemyDamageMultiplier=1.2
const campaignHealth=100,fruitHealing=20
const foxFireBoost=1.25
const shotDamage=(b,p)=>p.i===0?250_000_000:(b.k===3?100:1)
function kitsuneSpecial(b,p,volley){
 damageBot(b,p,shotDamage(b,p),volley,true)
}
function damageBot(b,p,amount,volley,special=false,boost=1.2){
 if(b.hp<=0)return
 if(special&&p.i===0&&b.k!==3){
  amount=b.hp
 }else{
  // Protected targets share one damage limit across a volley.
  const remaining=volley?.get(b)??b.max/2
  if(remaining<=0)return
  amount=Math.min(amount*boost,remaining)
  volley?.set(b,remaining-amount)
 }
 b.flash=.08
 b.hp=Math.max(0,b.hp-amount)
 if(!b.hp)destroyBot(b,p)
}
function destroyBot(b,p){
 b.hp=0
 if(b.k===3)breakBoss(b)
 burst(b,enemy[b.k]||'#fff')
 p.cash+=points[b.k];p.score+=points[b.k]
}
const pilotHitRadius=45,rayRadius=85
function hitPilot(p,amount){
 p.hp=Math.max(0,p.hp-amount*enemyDamageMultiplier*(1-p.animal.stats[2]/100)/(1+.25*(p.defense-1)))
 p.flash=.18;burst(p,colors[p.i])
}
function selfDestruct(){
 const p=team[0]
 if(state!=='play'||p.hp<=0||blast)return
 blast={x:p.x,y:p.y,start:time,hits:new Set()}
 shots=[]
 for(const pilot of team)if(pilot.hp>0){
  pilot.hp=0
  burst(pilot,pilot.i===0?foxSkin.accent:colors[pilot.i])
 }
 if(audio&&!progress.muted){
  synth('noise',audio.currentTime,.8,4400,60,.8)
  synth('sine',audio.currentTime,.85,180,32,.6)
 }
}
const attackKeys=[['shift','enter'],['shift','enter'],['8','9'],['=','\\']]
const canUseAnimalAttacks=p=>p.hp>0&&p.animal!==noAnimal
function fireMouthLaser(p){
 if(time<p.mouthLaserReady)return
 p.mouthLaserReady=time+attackCooldown
 p.mouthLaser={start:time}
}
// Sweep the entire path between ticks so fast attacks cannot skip a target.
function firstContact(from,to,radius,targets=bots){
 const dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z
 let first=null,nearest=Infinity
 for(const b of targets){
  if(b.hp<=0)continue
  // A large boss is wide, but its collision volume should not reach the pilot.
  const depth=(b.r+radius)/(Math.min(b.r,90)+radius)
  const dzScaled=dz*depth
  const length2=dx*dx+dy*dy+dzScaled*dzScaled
  const x=b.x-from.x,y=b.y-from.y,z=(b.z-from.z)*depth
  const dot=x*dx+y*dy+z*dzScaled
  const dist=x*x+y*y+z*z-(b.r+radius)**2
  let t=0
  if(dist>0){
   const disc=dot*dot-length2*dist
   if(!length2||dot<0||disc<0)continue
   t=(dot-Math.sqrt(disc))/length2
  }
  if(t<=1&&t<nearest){nearest=t;first=b}
 }
 return first
}
function updateMouthLaser(p){
 const r=p.mouthLaser,age=time-r.start
 if(age>=.8){p.mouthLaser=null;return}
 if(age<.18||r.target)return
 const end={x:p.x,y:p.y,z:1900}
 const hit=firstContact({x:p.x,y:p.y+33,z:0},end,7)
 r.target=hit?{x:hit.x,y:hit.y,z:hit.z}:end
 if(hit)damageBot(hit,p,45_000_000)
 swoosh()
}
function fireGlass(p){
 if(time<p.glassReady)return
 p.glassReady=time+attackCooldown
 const volley=new Map()
 for(let i=-3;i<=3;i++){
  shots.push({p,volley,glass:true,x:p.x+i*9,y:p.y,z:0,vx:i*105,vy:0,vz:1400})
 }
 swoosh()
}
function fireAcid(){
 const p=team[0]
 if(state!=='play'||p.hp<=0||time<p.acidReady)return
 p.acidReady=time+attackCooldown
 acidSplash={x:p.x,y:p.y,start:time}
 shots.push({p,acid:true,x:p.x,y:p.y,z:0,vx:0,vy:0,vz:1250})
 swoosh()
}
const haloRadius=u=>45+290*(1-(1-u)**3)
function dragonPulse(b,p){
 const age=time-p.shift
 if(!p.fox||p.hp<=0||age>=.65||b.lastPulse===p.shift)return
 const f=800/(800+b.z)
 if(Math.hypot(b.x*f-p.x,b.y*f-p.y)>haloRadius(age/.65)+b.r*f)return
 b.lastPulse=p.shift
 damageBot(b,p,b.max*(b.k===3 ? .01 : .1),undefined,false,1)
}
function tailBurn(b,p){
 if(!p.fox||p.hp<=0||time<b.burnReady)return
 // Match the visible flames against the enemy's projected silhouette.
 const f=800/(800+b.z)
 if(p.tips.some(t=>Math.hypot(t.x-b.x*f,t.y-22-b.y*f)<=b.r*f+22)){
  b.burnReady=time+attackCooldown
  damageBot(b,p,shotDamage(b,p)*foxFireBoost)
 }
}
function fireVolley(weapon){
 const p=team[0]
 const ready=weapon+'Ready'
 if(state!=='play'||p.hp<=0||time<p[ready])return
 const targets=bots.filter(b=>b.hp>0)
 if(!targets.length)return
 p[ready]=time+attackCooldown
 const volley=new Map()
 for(let i=0;i<9;i++){
  const origin=p.tips[i]||{x:p.x,y:p.y,z:0}
  const target=targets[i%targets.length]
  const duration=weapon==='crystal'?1.05:weapon==='trident'?0.8:0.65
  const z=Math.max(300+target.phase*46,target.z-duration*560)
  const aim={x:target.x,y:target.y,z,r:target.r}
  shots.push({...origin,origin,p,weapon,volley,side:i-4,target:aim,start:time,duration})
 }
 swoosh()
}
function flyVolley(s){
 const from={x:s.x,y:s.y,z:s.z}
 const crystal=s.weapon==='crystal',trident=s.weapon==='trident'
 const t=fraction((time-s.start)/s.duration),b=s.target
 if(crystal){
  const rise=fraction(t/.55),drop=fraction((t-.62)/.38)**2
  s.x=s.origin.x*(1-rise)+(b.x+s.side*(48*(1-drop)+b.r*.15*drop))*rise
  s.y=s.origin.y*(1-rise)+b.y*rise-310*rise*(1-drop)
  s.z=s.origin.z*(1-rise)+b.z*rise
 }else if(trident){
  const fan=Math.sin(Math.PI*t),seek=t*t
  s.x=s.origin.x*(1-seek)+b.x*seek+s.side*48*fan
  s.y=s.origin.y*(1-seek)+b.y*seek+(Math.abs(s.side)*20-125)*fan
  s.z=s.origin.z*(1-seek)+b.z*seek
 }else{
  const arc=Math.sin(Math.PI*t)
  s.x=s.origin.x*(1-t)+b.x*t+s.side*36*arc
  s.y=s.origin.y*(1-t)+b.y*t-100*arc
  s.z=s.origin.z*(1-t)+b.z*t
 }
 const hit=firstContact(from,s,crystal?18:trident?13:7)
 if(!hit)return t<1
 burst(s,trident?foxColor('#ffe187'):foxColor('#43cfff'))
 kitsuneSpecial(hit,s.p,s.volley)
 return false
}
function fireTails(){
 const p=team[0]
 if(state!=='play'||p.hp<=0||time<p.laserReady)return
 const distance=b=>(b.x-p.x)**2+(b.y-p.y)**2+b.z**2
 const locks=bots.filter(b=>b.hp>0).sort((a,b)=>distance(a)-distance(b)).slice(0,9)
 if(!locks.length)return
 p.laserReady=time+attackCooldown
 const volley=new Map()
 // Lock all nine beams simultaneously and follow moving targets during the flash.
 const targets=Array.from({length:9},(_,i)=>locks[i%locks.length])
 targets.sort((a,b)=>a.x/(800+a.z)-b.x/(800+b.z))
 p.volley={until:time+.45,targets}
 for(const hit of targets)kitsuneSpecial(hit,p,volley)
 swoosh()
}
function bossRays(b,dt){
 if(!b.rays){
  if((b.charge-=dt)>0)return
  const alive=team.filter(p=>p.hp>0)
  const index=Math.floor(Math.random()*alive.length)
  b.rays=[-1,1].map((side,i)=>{
   const p=alive[(index+i)%alive.length]
   return {side,x:p.x+(alive.length===1?side*36:0),y:p.y}
  })
  b.fireAt=time+1.2
  b.fired=false
 }
 if(time>=b.fireAt&&!b.fired){
  b.fired=true
  for(const p of team)if(p.hp>0&&b.rays.some(r=>Math.hypot(r.x-p.x,r.y-p.y)<=rayRadius))hitPilot(p,40)
 }
 if(time>b.fireAt+.35){
  b.rays=null
  if(b.rex){b.bites=0;b.nextWhip=true;b.charge=.25}
  else{b.charge=.85;b.nextSmash=true}
 }
}
const smashRadius=105
const biteRadius=125
const biteWindup=.9
function chomp(b,dt){
 if(!b.bite){
  if((b.charge-=dt)>0)return
  const alive=team.filter(p=>p.hp>0)
  const target=alive[Math.floor(Math.random()*alive.length)]
  b.bite={x:target.x,y:target.y,impact:time+biteWindup}
 }
 const a=b.bite
 if(!a.hit&&time>=a.impact){
  a.hit=true
  if(audio&&!progress.muted){
   synth('noise',audio.currentTime,.24,2400,85,.65)
   synth('triangle',audio.currentTime,.36,145,32,.7)
  }
  for(const p of team)if(p.hp>0&&Math.hypot(p.x-a.x,p.y-a.y)<=biteRadius){
   p.hp=0
   burst(p,colors[p.i])
  }
 }
 if(time>a.impact+.4){b.bite=null;b.charge=.2;b.bites=(b.bites||0)+1}
}
const whipRadius=65,whipDuration=.65
const whipX=elapsed=>560*Math.cos(Math.PI*fraction(elapsed/whipDuration))
function tailWhip(b,dt){
 if(!b.whip){
  if((b.charge-=dt)>0)return
  const alive=team.filter(p=>p.hp>0)
  b.whip={y:alive[Math.floor(Math.random()*alive.length)].y,start:time+1.2,hits:new Set()}
 }
 const w=b.whip,elapsed=time-w.start
 if(elapsed<0)return
 if(!w.started){w.started=true;swoosh()}
 if(elapsed<=whipDuration){
  for(const p of team){
   if(p.hp<=0||w.hits.has(p.i)||Math.hypot(p.x-whipX(elapsed),p.y-w.y)>whipRadius)continue
   w.hits.add(p.i)
   hitPilot(p,48)
  }
 }else if(elapsed>whipDuration+.4){
  b.whip=null;b.nextWhip=false;b.charge=.25
 }
}
function bossAttack(b,dt){
 if(b.nextWhip)return tailWhip(b,dt)
 if(b.rex)return b.bites===2?bossRays(b,dt):chomp(b,dt)
 if(!b.nextSmash)return bossRays(b,dt)
 if(!b.smash){
  if((b.charge-=dt)>0)return
  const alive=team.filter(p=>p.hp>0)
  const target=alive[Math.floor(Math.random()*alive.length)]
  b.arm=b.arm===1?-1:1
  b.smash={x:target.x,y:target.y,impact:time+1.6}
 }
 const a=b.smash
 if(time>=a.impact&&!a.hit){
  a.hit=true
  burst({...a,z:0},'#ff822d')
  for(const p of team)if(p.hp>0&&Math.hypot(p.x-a.x,p.y-a.y)<=smashRadius){
   p.hp=0
   burst(p,colors[p.i])
  }
 }
 if(time>a.impact+.65){b.smash=null;b.nextSmash=false;b.charge=.65}
}
function spawnEnemy(k){
 const hp=enemyHealthMultiplier*[550_000_000,1_100_000_000,5_500_000_000][k]
 bots.push({k,hp,max:hp,r:29+k*6,x:0,y:0,z:1700,base:Math.random()*700-350,row:Math.random()*340-170,phase:Math.random()*7,cd:.15,flash:0})
}
function surroundPilot(){
 const active=bots.length
 for(const k of queue){
  if(k===3)spawnBosses()
  else spawnEnemy(k)
 }
 queue=[]
 bots.forEach((b,i)=>{
  b.incoming=i>=active
  b.originX=b.x;b.originY=b.y
 })
 bots.sort((a,b)=>Number(b.k===3)-Number(a.k===3))
 const inner=Math.min(14,bots.length)
 const ranks=Math.ceil((bots.length-inner)/32)
 bots.forEach((b,i)=>{
  const rank=i<inner?0:1+Math.floor((i-inner)/32)
  const first=rank?inner+(rank-1)*32:0
  const n=rank?Math.min(32,bots.length-first):inner
  const angle=2*Math.PI*((i-first)/n+rank*.037)
  const radius=207+rank*92/Math.max(1,ranks)
  const depth=1+b.z/800
  b.rank=rank;b.angle=angle
  b.targetX=Math.cos(angle)*radius*depth
  b.targetY=Math.sin(angle)*radius*depth
  if(b.incoming){
   b.originX=b.targetX*5
   b.originY=b.targetY*5
  }
 })
}
function bossWave(){
 if(bossArrival===null){
  bossArrival=time+3
  if(audio&&!progress.muted)for(let i=0;i<3;i++)
   synth('triangle',audio.currentTime+i,.35,doubleBoss?880:660,330,.4)
 }
 if(time<bossArrival)return
 queue.shift()
 bossArrival=null
 spawnBosses()
}
function spawnBosses(){
 for(const side of doubleBoss?[-1,1]:[0]){
  const hp=enemyHealthMultiplier*3_000_000_000_000
  bots.push({k:3,hp,max:hp,rex:side?side===1:rexBoss,side,
   r:side?310:558,charge:side===1?1.8:.5,x:side*315,y:0,z:1700,
   base:side*315,row:0,phase:Math.random()*7,cd:1,flash:0})
 }
}
const fruitBob=f=>4*Math.sin(3*(time-f.start))
function touchesFruit(p,f){
 const dx=f.x-p.x,dy=f.y+fruitBob(f)-p.y
 if(Math.hypot(dx,dy)<=(p.fox?115:46))return true
 // Test the fruit ring against the visible wings, nose and tails.
 return p.pickupParts?.some(([x,y,width])=>{
  const t=fraction((dx*x+dy*y)/(x*x+y*y||1))
  return Math.hypot(dx-x*t,dy-y*t)<=26+width
 })
}
function updateFruit(){
 if(time>=nextFruit){
  nextFruit=time+8
  fruits.push({x:Math.random()*800-400,y:Math.random()*340-170,start:time,apple:Math.random()<.5})
 }
 fruits=fruits.filter(f=>{
  if(f.eaten)return time-f.eaten<.8
  if(time-f.start>=12)return false
  const p=team.find(p=>p.hp>0&&p.hp<campaignHealth&&touchesFruit(p,f))
  if(p){
   f.heal=Math.min(fruitHealing,campaignHealth-p.hp)
   p.hp+=f.heal
   f.eaten=time
   if(p.fox)p.chewStart=time
   if(audio&&!progress.muted)synth('sine',audio.currentTime,.25,530,1100,.35)
  }
  return true
 })
}
function tick(dt){
 const previousTime=time
 time+=dt
 if(holeStart!==null)return advanceBlackHole(dt)
 if(dragonCasts.length)updateDragonCasts()
 if(wrecks.length)wrecks=wrecks.filter(w=>time-w.start<breakDuration)
 if(shockStart!==null){
  const age=time-shockStart
  for(const b of bots){
   const u=1-(1-fraction((age-b.rank*.055)/1.35))**3
   b.x=b.originX+(b.targetX-b.originX)*u
   b.y=b.originY+(b.targetY-b.originY)*u
  }
  updateSparks(dt)
  if(time>=shockStart+shockBlast&&previousTime<shockStart+shockBlast){
   for(const b of bots)if(b.hp>0)destroyBot(b,team[0])
   bots=[];queue=[]

   if(audio&&!progress.muted)synth('noise',audio.currentTime,.8,4400,60,.8)
  }
  if(age>=shockBlast+.8){shockStart=null;clearStage()}
  return
 }
 if(blast){
  const radius=blastRadius()
  const [x,y]=project(blast.x,blast.y,0)
  for(const b of bots){
   const [bx,by,f]=project(b.x,b.y,b.z)
   if(!blast.hits.has(b)&&Math.hypot(bx-x,by-y)<=radius+b.r*f){
    blast.hits.add(b)
    kitsuneSpecial(b,team[0])
   }
  }
  bots=bots.filter(b=>b.hp>0)
  updateSparks(dt)
  if(time-blast.start>=.9){
   blast=null
   if(queue.length||bots.length)squadDown()
   else clearStage()
  }
  return
 }
 if(queue.length&&(spawn-=dt)<=0&&bots.length<6+count){
 let k=queue[0],boss=k===3
 if(boss){
  if(!bots.length)bossWave()
 }else{
 queue.shift();spawn=.72-.09*difficulty()
 spawnEnemy(k)
 }}
 let pads=navigator.getGamepads?.()||[]
 for(let p of team){
 if(p.hp<=0)continue
 let [u,l,d,r]=controls[p.i],pad=pads[p.i],axis=i=>Math.abs(pad?.axes[i])>.2?pad.axes[i]:0
 const steer=clamp((keys[r]||0)-(keys[l]||0)+axis(0),1)
 const lift=clamp((keys[d]||0)-(keys[u]||0)+axis(1),1)
 const response=1-Math.exp(-dt*17)
 p.bank+=(steer-p.bank)*response
 p.lift=(p.lift||0)*(1-response)+lift*response
 const step=dt*410*speedFactor(p)*(1+p.animal.stats[0]/100)/Math.max(1,Math.hypot(p.bank,p.lift))
 p.x=clamp(p.x+p.bank*step,465);p.y=clamp(p.y+p.lift*step,234)
 p.flash-=dt
 if(p.mouthLaser)updateMouthLaser(p)
 if((p.cd-=dt)<=0){
 pew(p)
 p.cd=.145/(.9*(1+p.animal.stats[1]/100))
 const barrels=Math.min(p.gun,5),volley=new Map()
 for(let j=0;j<barrels;j++){
  const power=Math.floor(p.gun/barrels)+(j<p.gun%barrels?1:0)
  shots.push({p,power:p.fox?power*foxFireBoost:power,volley,x:p.x+(j-(barrels-1)/2)*16,y:p.y,z:0,vx:0,vy:0,vz:1520*(1+p.animal.stats[3]/100),color:p.i===0?foxSkin.accent:colors[p.i]})
 }
 }}
 updateFruit()
 updateMeteors(dt)
 for(let b of bots){
 if(b.hp<=0)continue
 b.flash-=dt;b.z=Math.max(300+b.phase*46,b.z-dt*560)
 b.x=b.base+Math.sin(time*.92+b.phase)*(b.k===3&&!b.side?210:78);b.y=b.row+Math.cos(time*1.2+b.phase)*(b.k===3?75:57)
 if(foxSkin.dragon)dragonPulse(b,team[0])
 if(b.hp>0)tailBurn(b,team[0])
 if(b.hp<=0)continue
 if(b.k===3&&b.z<950)bossAttack(b,dt)
 if(!team.some(p=>p.hp>0))break
 if(!b.rex&&b.z<950&&(b.cd-=dt*.7)<=0){
 let alive=team.filter(p=>p.hp>0),p=alive[Math.floor(Math.random()*alive.length)]
 let t=.98-.09*difficulty()
 b.cd+=[.25,.20,.15,.75][b.k]
 shots.push({x:b.x,y:b.y,z:b.z,vx:(p.x-b.x)/t,vy:(p.y-b.y)/t,vz:-b.z/t,color:'#ff364f',hit:damage[b.k]})
 }}
 shots=shots.filter(s=>{
 if(s.weapon)return flyVolley(s)
 const from={x:s.x,y:s.y,z:s.z}
 s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt
 if(!s.acid&&!s.glass&&hitMeteor(from,s))return false
 if(s.p){
 const b=firstContact(from,s,s.acid?15:11)
 if(b){
 if(s.glass){
  damageBot(b,s.p,5_000_000,s.volley,false,1)
  burst(s,'#bbfaff')
 }else if(s.acid){
  burst(b,foxColor('#159aff'))
  for(const target of bots)if(Math.hypot(target.x-b.x,target.y-b.y,target.z-b.z)<=180)kitsuneSpecial(target,s.p)
 }else damageBot(b,s.p,shotDamage(b,s.p)*s.power,s.volley)
 return false}
 return s.z<1900
 }
 if(s.z<=0){
 for(let p of team)if(p.hp>0&&Math.hypot(s.x-p.x,s.y-p.y)<pilotHitRadius){
 hitPilot(p,s.hit);break}
 return false}
 return true})
 bots=bots.filter(b=>b.hp>0)
 updateSparks(dt)
 if(!team.some(p=>p.hp>0))squadDown()
 else if(!bots.length&&!queue.length)clearStage()
}
function updateSparks(dt){
 sparks=sparks.filter(a=>{a.x+=a.vx*dt;a.y+=a.vy*dt;a.z+=a.vz*dt;return (a.life-=dt)>0})
}
function squadDown(){
 team=checkpoint.map(p=>({...p,hp:0}))
 menu('dead')
}
function clearStage(){
 if(!rexPractice){
  const i=galaxy()
  progress.cleared[i]=Math.max(progress.cleared[i],level%10+1)
  progress.last=furthestStage()
  bank()
  if(level%10!==9)return menu('shop')
 }
 state='cinema';keys={}
 sceneTime=wrecks.length?Math.min(0,time-wrecks.at(-1).start-breakDuration):0
 $('#pause').hidden=$('#map').hidden=true
 if(sceneTime===0)finishBreakup()
}

let sceneTime=0
function finishBreakup(){
 wrecks=[]
 if(rexPractice)return menu('rexWin')
 swoosh()
}
function finishScene(){
 wrecks=[]
 menu(rexPractice?'rexWin':level===finalLevel?'win':'shop')
}
function advanceScene(dt){
 const before=sceneTime
 sceneTime+=dt
 if(before<0){
  time+=dt;updateSparks(dt)
  if(sceneTime>=0)finishBreakup()
  return
 }
 const finale=level===finalLevel
 if(before<2&&sceneTime>=2)swoosh()
 if(finale&&before<5&&sceneTime>=5&&audio&&!progress.muted){
  synth('noise',audio.currentTime,2.4,6200,45,.85)
  synth('sine',audio.currentTime,1.9,160,22,.8)
 }
 if(sceneTime>=(finale?9:4.5))finishScene()
}
const fraction=x=>Math.min(1,Math.max(0,x))
function sceneRing(x,y,r,color,width){
 c.strokeStyle=color;c.lineWidth=width
 c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.stroke()
}
// The cinematic camera uses a centered 1040 by 640 frame.
function sceneCamera(x,y,z){
 const f=800/(800+z)
 return [x*f,y*f,f]
}
function squadFlight(t,zoom,bomb){
 for(const p of team){
  const lane=p.i-(team.length-1)/2
  const x=lane*201,y=135+Math.abs(lane)*32+8*Math.sin(4*t+p.i)
  const z=zoom*7000
  const [sx,sy,f]=sceneCamera(x,y,z)
  if(bomb)beam([sx,sy],bomb,colors[p.i],6/S)
  for(const side of [-1,1]){
   const ex=sx+side*17*f
   polygon([[ex-6*f,sy+19*f],[ex+6*f,sy+19*f],[ex+lane*22*f,sy+(112+12*Math.sin(25*t))*f]],colors[p.i])
  }
  model({i:p.i,animal:p.animal,x,y,z},false,1.15,0,.65,lane*.11,sceneCamera)
 }
}
function galaxyFlight(t){
 const jump=fraction((t-1.25)/2),h=galaxyHue(galaxy()+1)
 const color='hsl('+h+',95%,70%)'
 c.save();c.translate(0,-50);c.rotate(-.32);c.scale(1,.5)
 c.globalCompositeOperation='lighter'
 for(let i=0;i<820;i++){
  const u=i/820,r=u*(230+180*jump)
  const a=i%3*2.094+u*5+t*.38+.25*Math.sin(i*83)
  c.fillStyle=i%4?color:'#e4ffff';c.globalAlpha=.35+.6*(1-u)
  c.beginPath();c.arc(Math.cos(a)*r,Math.sin(a)*r,1.2+i%5,0,7);c.fill()
 }
 light(0,0,24,'#ceffff');c.restore()
 for(const [x,y,z] of stars){
  const d=(z+t*(.18+jump))%1,r=d*d
  const dx=(x-.5)*1800,dy=(y-.5)*1200
  c.strokeStyle='#aeeaff99';c.lineWidth=1.6
  c.beginPath();c.moveTo(dx*r,dy*r);c.lineTo(dx*r*(1.03+jump*.42),dy*r*(1.03+jump*.42));c.stroke()
 }
 c.save();c.globalAlpha=1-fraction((t-3)/.45)
 squadFlight(t,jump**3);c.restore()
 write(galaxyName(galaxy()+1).toUpperCase(),0,-225,'white',34,'center')
 write('ENTERING GALAXY '+(galaxy()+2),0,-267,'#8bfaff',16,'center')
}
function headquarters(t){
 const split=Math.max(0,t-5)
 c.save();c.translate(0,-85);c.rotate(t*.13)
 if(!split){
  sceneRing(0,0,129,'#222c53',26);sceneRing(0,0,129,'#ff438a',3)
 }
 for(let j=0;j<12;j++){
  c.save();c.rotate(j*Math.PI/6)
  c.translate(0,-split*(110+j%4*69));c.rotate(split*Math.sin(j*7)*2)
  polygon([[-13,-29],[-11,-138],[11,-138],[13,-29]],'#515679')
  polygon([[-32,-107],[-27,-154],[0,-177],[27,-154],[32,-107],[0,-96]],'#152044')
  polygon([[-26,-147],[0,-170],[26,-147],[0,-125]],'#737da3')
  c.fillStyle='#ff5789';c.fillRect(-19,-121,38,5)
  c.restore()
 }
 if(!split){
  light(0,0,65,'#111935');sceneRing(0,0,54,'#8c98c2',8)
  light(0,0,32+5*Math.sin(t*7),'#ff256b')
 }
 c.restore()
}
function finalBattle(t){
 const hit=t-5,launch=fraction((t-.45)/1.55),redirect=fraction((t-3)/2)
 const y=t<2?-68+launch*147:79-164*redirect**2
 if(t>=2)headquarters(t)
 if(hit<0){
  const r=(10+launch*23)*(1-.76*redirect)
  light(0,y,r,'#14112c');sceneRing(0,y,r,'#ffa940',3)
  light(0,y,r*.52,t<2.6?'#ff3f20':'#78fcff')
  sceneRing(0,y,r*.75,'white',2)
 }
 if(hit>=0){
  c.save();c.translate(0,-85)
  c.globalAlpha=1-fraction(hit/2.9)
  sceneRing(0,0,hit*360,'#ffeead',10)
  for(let i=0;i<145;i++){
   const a=i*2.4,d=(70+i%19*21)*hit
   c.fillStyle=i%2?'#ff7a23':'#ffe998'
   c.beginPath();c.arc(d*Math.cos(a),d*Math.sin(a),2+(i%24)*Math.exp(-hit),0,7);c.fill()
  }
  light(0,0,130*Math.exp(-hit*2),'#fff8cb');c.restore()
 }
 squadFlight(t,0,t>=2.25&&hit<0?[0,y]:null)
 const title=t<2?'BOMB RELEASED':t<5?'ALIEN HEADQUARTERS':t<6.5?'DIRECT HIT':'HEADQUARTERS DESTROYED'
 write(title,0,-265,'white',26,'center')
}
function drawScene(){
 c.fillStyle='#02051acc';c.fillRect(0,0,W,H)
 c.save();c.translate(W/2,H/2);c.scale(S,S)
 if(level===finalLevel)finalBattle(sceneTime)
 else galaxyFlight(sceneTime)
 c.restore()
 write('ESC  /  SKIP',W-20,H-20,'#c1daff',13,'right')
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
function beam([x,y],[tx,ty],color,width){
 c.save()
 c.lineCap='round'
 c.beginPath();c.moveTo(x,y);c.lineTo(tx,ty)
 c.shadowColor=color;c.shadowBlur=13
 c.strokeStyle=color;c.lineWidth=width*S;c.stroke()
 c.strokeStyle='#e6fcff';c.lineWidth=width*S*.32;c.stroke()
 c.restore()
}
function spiritGlow(x,y,r,strength=1){
 c.save()
 c.globalCompositeOperation='lighter'
 c.globalAlpha*=strength
 const glow=c.createRadialGradient(x,y,0,x,y,r)
 glow.addColorStop(0,foxColor('#30eaffcc'));glow.addColorStop(.24,foxColor('#008aff9c'))
 glow.addColorStop(.56,foxColor('#1645ff60'));glow.addColorStop(1,foxColor('#361aff00'))
 c.fillStyle=glow;c.fillRect(x-r,y-r,2*r,2*r)
 c.restore()
}
function neonLine(points,width){
 c.save();c.lineJoin='round';c.lineCap='round'
 c.shadowColor=foxSkin.accent;c.shadowBlur=5
 c.beginPath()
 for(const [x,y] of points)c.lineTo(x,y)
 for(const [size,color] of [[6,foxColor('#1852ff55')],[3,foxColor('#009dffb0')],[1,foxColor('#a3ffff')]]){
  c.lineWidth=width*size;c.strokeStyle=color;c.stroke()
 }
 c.restore()
}
function kitsuneStar(x,y,size,phase,color){
 const shine=(.5+.5*Math.sin(phase))**2
 const r=size*(.34+.66*shine)
 c.save();c.translate(x,y);c.globalAlpha*=.42+.58*shine
 c.shadowColor=color;c.shadowBlur=r
 polygon([[0,-r],[r*.2,-r*.2],[r*.8,0],[r*.2,r*.2],[0,r],[-r*.2,r*.2],[-r*.8,0],[-r*.2,-r*.2]],color)
 c.shadowBlur=0
 polygon([[0,-r*.66],[r*.22,0],[0,r*.66],[-r*.22,0]],'#fff')
 c.restore()
}
// Follow the moving tail spine so the fur and the attack origin stay together.
function fluffyTail(point,width,k,t){
 const [x,y]=point(0,0),[tx,ty]=point(1,0)
 const coat=c.createLinearGradient(x,y,tx,ty)
 const violet=k%2!==0,pink=Math.abs(k)===2
 coat.addColorStop(0,foxColor('#090b4c'))
 coat.addColorStop(.32,foxSkin.tail||foxSkin.mantle||foxSkin.trim||'#1923b7')
 coat.addColorStop(.65,foxSkin.fur||(violet?'#962bff':pink?'#b037ff':'#005bff'))
 coat.addColorStop(.82,foxSkin.mantle?foxSkin.trim:violet?foxColor('#ce68ff'):pink?foxColor('#ff3bbd'):foxColor('#00cfff'))
 coat.addColorStop(1,foxColor('#edffff'))
 const fur=(u,v)=>point(u,v*width)
 function curve(mid,end){
  c.quadraticCurveTo(mid[0],mid[1],end[0],end[1])
 }
 for(const side of [-1,1]){
  c.beginPath();c.moveTo(x,y)
  for(let j=0;j<7;j++){
   const u=.12+j*.112
   const fluff=1+.1*Math.sin(k*3+j*4+side+t*.7)
   curve(fur(u,side*1.2),fur(u+.12,side*fluff))
   c.lineTo(...fur(u+.075,side*.76).slice(0,2))
  }
  curve(fur(.94,side*.76),[tx,ty])
  for(let j=9;j>=0;j--)c.lineTo(...fur(j/10,-side*.04).slice(0,2))
  c.closePath();c.fillStyle=coat
  c.save();c.shadowColor=foxSkin.accent;c.shadowBlur=9;c.fill();c.restore()
  c.fillStyle=side===1?foxColor('#09388661'):foxColor('#8afaff20');c.fill()
 }
 // Tapered, overlapping locks with a pale winter coat at each tip.
 for(let j=0;j<26;j++){
  const u=.15+(j%7)*.095,v=Math.sin(j*2.4+k)*.69
  const drift=.12*Math.sin(t+k+j)
  const end=fur(Math.min(.995,u+.23+.07*Math.cos(j)),v*1.18+drift)
  const root=fur(u,v)
  c.beginPath();c.moveTo(root[0],root[1])
  curve(fur(u+.12,v-.23),end)
  curve(fur(u+.14,v+.09),root)
  c.fillStyle=u>.61?foxColor('#eeffffa1'):j%3?foxColor('#88eaff61'):foxColor('#123f9c60')
  c.fill()
 }
 const unit=Math.hypot(tx-x,ty-y)/90
 const ribbon=[]
 for(let i=0;i<=12;i++){
  const u=.22+i*.065
  ribbon.push(fur(u,.48*Math.sin(u*6-t*.65+k)))
 }
 neonLine(ribbon,unit*.82)
 const pulse=(t*.27+k*.13+5)%1
 const [px,py]=fur(pulse,.48*Math.sin(pulse*6-t*.65+k))
 spiritGlow(px,py,unit*10,.75*Math.sin(Math.PI*pulse))
 spiritGlow(tx,ty,unit*23,.86)
 const tint=k%2?foxColor('#ff8ae8'):foxColor('#bba4ff')
 const [sx,sy]=fur(.76,.6*Math.cos(k))
 kitsuneStar(sx,sy,unit*7,t*1.4+k*4,tint)
 const drift=1.36+.06*Math.sin(t*.6+k)
 kitsuneStar(x+(tx-x)*drift,y+(ty-y)*drift,unit*10,t+k*2.3,tint)
 // Embers drift away from the tip, following the tail's current direction.
 for(let j=0;j<3;j++){
  const age=(pulse+j/3)%1
  const offset=age*(.25+.11*Math.sin(k*4+j))
  const ex=tx+(tx-x)*offset+Math.sin(t+k+j)*age*unit*7
  const ey=ty+(ty-y)*offset
  const r=unit*(1-age)*1.65
  polygon([[ex,ey-2*r],[ex+r,ey],[ex,ey+2*r],[ex-r,ey]],foxColor('#91ffff'))
 }
}
// Spirit fire curls around the wing tips and trails the nine tails.
function spiritFire(x,y,r,angle,phase,stretch=1){
 const t=performance.now()*.006+phase
 const curl=3*Math.sin(t),length=14+2*Math.sin(1.8*t)
 c.save();c.translate(x,y);c.rotate(angle);c.scale(r,r*stretch)
 c.shadowColor=foxSkin.accent;c.shadowBlur=11
 for(const [size,color] of [[1,foxColor('#244bffcf')],[.72,foxColor('#00dfff')],[.4,foxColor('#efffff')]]){
  c.save();c.scale(size,size);c.fillStyle=color
  if(size<1)c.shadowBlur=0
  c.beginPath();c.moveTo(0,3)
  c.bezierCurveTo(-7,2,-5,-4,-3,-8)
  c.quadraticCurveTo(-3,-5,-1,-5)
  c.bezierCurveTo(-3,-9,curl+2,-10,curl,-length)
  c.bezierCurveTo(curl+6,-9,1,-6,4,-4)
  c.quadraticCurveTo(5,-5,5,-7)
  c.quadraticCurveTo(8,2,0,3);c.fill();c.restore()
 }
 c.restore()
}
function jetFlames(x,y,unit,angle,phase,thrust){
 const t=performance.now()*.005+phase
 c.save();c.translate(x,y);c.rotate(angle);c.scale(unit,unit)
 spiritGlow(0,-12,32,.77)
 for(const side of [-1,1]){
  spiritFire(side*5,0,.82,side*.31,phase+side,1.65+.32*Math.sin(t+side))
 }
 spiritFire(0,0,1.34,.09*Math.sin(t),phase,1.65+thrust*.6)
 for(let i=0;i<7;i++){
  const age=(t*.45+i/7+5)%1
  const dx=Math.sin(i*17+phase+age*3)*(4+age*7)
  const dy=-12-age*(30+12*thrust)
  const w=(1-age)*1.7
  polygon([[dx,dy-3*w],[dx+w,dy],[dx,dy+w],[dx-w,dy]],i%2?foxColor('#1c8bff'):foxColor('#9effff'))
 }
 c.restore()
}
// Build each craft from rotated solid panels and draw distant faces first.
// A tapered spine with overlapping armor plates, dorsal spikes and a forked blade.
function dragonTail(point,t,lash){
 const bend=lash?Math.sin(Math.PI*fraction((time-lash.start)/.6)):0
 const path=[]
 let x=0,y=0
 for(let i=0;i<=22;i++){
  const u=i/22
  const a=.58*Math.sin(6*u-t*.72)+u*.9+u*bend*2.8
  const width=19-14*u
  if(i){x+=Math.sin(a)*8;y+=Math.cos(a)*8}
  const at=(w,d=0)=>point(x+w*Math.cos(a)+d*Math.sin(a),y-w*Math.sin(a)+d*Math.cos(a))
  path.push({at,width})
 }
 for(let i=22;i>0;i--){
  const {at,width:w}=path[i],prev=path[i-1]
  const left=prev.at(-prev.width),right=prev.at(prev.width)
  polygon([left,right,at(w,2),at(-w,2)],foxColor('#101958'))
  polygon([left,prev.at(0),at(w*.2,3),at(-w,1)],foxSkin.fur||'#286cff')
  if(i%2===0){
   polygon([left,at(-w),at(-w*1.9,9)],foxSkin.accent)
   polygon([left,at(0,4),right,at(0,1)],foxSkin.trim||'#be77ff')
  }
 }
 const tip=path[22].at
 polygon([tip(-15,-6),tip(0,29),tip(15,-6),tip(0,1)],foxSkin.accent)
 polygon([tip(-5,2),tip(0,26),tip(5,2)],'#fff')
 return tip(0,29)
}
// One mirrored half of the dragon's head, projected onto the jet or drawn in flight.
function dragonFace(patch,focused,jaw){
 const dark=foxColor('#040923'),scale=foxSkin.fur||'#2455e8'
 const ridge=foxSkin.trim||'#ba66ff',glow=foxSkin.accent
 // Branching horns and the layered spines along the cheek.
 patch([[18,-38],[44,-84],[65,-93],[81,-127],[77,-80],[58,-60],[51,-27]],dark)
 patch([[23,-42],[46,-80],[66,-88],[81,-127],[72,-79],[51,-61],[40,-32]],ridge)
 patch([[45,-64],[88,-83],[72,-68],[52,-56]],glow)
 patch([[0,-68],[27,-50],[59,-42],[94,-63],[73,-20],[99,-26],[68,8],[83,7],[41,42],[0,62]],dark)
 patch([[0,-61],[25,-43],[54,-37],[85,-54],[58,-16],[22,-1],[0,-9]],scale)
 patch([[41,3],[87,-20],[61,9],[70,9],[34,36]],ridge)
 patch([[45,13],[75,-10],[53,13]],glow)
 patch([[0,-83],[15,-45],[0,-19]],ridge)
 patch([[0,-72],[6,-45],[0,-34]],glow)
 // Solid glowing eyes beneath a pronounced brow.
 const brow=focused?-9:-20
 patch([[8,-15],[62,-37],[47,-2],[29,10],[12,2]],dark)
 patch([[14,brow+5],[52,-25],[41,-4],[29,2],[18,-2]],glow)
 patch([[5,brow-10],[66,-43],[54,-29],[12,brow+4]],ridge)
 patch([[6,brow-7],[60,-39],[15,brow-2]],'#ffffff')
 // Tapered bridge, flared nostrils and an articulated lower jaw.
 patch([[0,14],[42,19],[31,66+jaw],[0,79+jaw]],dark)
 patch([[0,65+jaw],[29,56+jaw],[19,71+jaw],[0,76+jaw]],scale)
 patch([[0,-21],[14,-5],[23,20],[38,34],[33,50],[0,57]],scale)
 patch([[0,-14],[8,4],[13,26],[0,35]],ridge)
 patch([[0,31],[26,22],[38,34],[30,48],[0,52]],foxColor('#1941a9'))
 patch([[8,39],[14,30],[26,30],[21,39]],dark)
 patch([[19,49],[31,46],[24,67]],'#fff9e6')
 patch([[5,52],[14,51],[10,61]],'#fff9e6')
}
function model(o,robot=false,scale=1,yaw=0,pitch=.38,roll=0,projectPoint=project){
 let faces=[],co=Math.cos,si=Math.sin
 function vertex([x,y,z]){
 ;[x,y]=[x*co(roll)-y*si(roll),x*si(roll)+y*co(roll)]
 ;[y,z]=[y*co(pitch)-z*si(pitch),y*si(pitch)+z*co(pitch)]
 ;[x,z]=[x*co(yaw)+z*si(yaw),z*co(yaw)-x*si(yaw)]
 z=o.z+z*scale
 return [...projectPoint(o.x+x*scale,o.y+y*scale,z),z,x,y]
 }
 function face(pts,col){
 const v=pts.map(vertex)
 const [a,b,d]=v
 const ux=b[4]-a[4],uy=b[5]-a[5],uz=(b[3]-a[3])/scale
 const vx=d[4]-a[4],vy=d[5]-a[5],vz=(d[3]-a[3])/scale
 let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx
 // Two-sided panels have mixed winding. Orient the normal toward the cockpit camera.
 const length=(Math.hypot(nx,ny,nz)||1)*(nz>0?-1:1)
 nx/=length;ny/=length;nz/=length
 const diffuse=Math.max(0,-.73*nx-.58*ny-.36*nz)
 const shine=Math.max(0,-.44*nx-.35*ny-.827*nz)**24
 const rim=(1+nz)**3
 const energy=.42+diffuse*.91
 const rgb=parseInt(col.slice(1),16)
 const spec=shine*145+fraction((o.flash||0)*7)*90
 const paint='rgb('+((rgb>>16)*energy+spec+rim*22)+','+(((rgb>>8)&255)*energy+spec+rim*58)+','+((rgb&255)*energy+spec+rim*96)+')'
 faces.push([v.reduce((a,p)=>a+p[3],0)/v.length,v,paint])
 }
 function box(x,y,z,w,h,d,col){
 let v=Array.from({length:8},(_,i)=>[x+(i&1?w:-w)/2,y+(i&2?h:-h)/2,z+(i&4?d:-d)/2])
 ;[[0,1,3,2],[4,5,7,6],[0,4,5,1],[2,6,7,3],[0,2,6,4],[1,3,7,5]].forEach((ids,i)=>face(ids.map(j=>v[j]),[col,'#253254','#98aacc','#10152a','#28335b','#49587b'][i]))
 }
 let accent=robot?enemy[o.k]||enemy[0]:(o.color||colors[o.i])
 const kitsune=!robot&&o.i===0
 if(o.pickupParts){
  for(const point of [[-55,1,-34],[55,1,-34],[0,0,68]]){
   const [x,y]=vertex(point)
   o.pickupParts.push([(x-W/2)/S-o.x,(y-H/2)/S-o.y,7])
  }
 }
 const skin=!robot&&!kitsune&&o.animal?.design
 if(skin)accent=skin.trim
 if(kitsune){
  accent=foxColor('#61d4ff')
  const t=performance.now()*.004
  const [cx,cy,zoom]=vertex([0,0,-20])
  spiritGlow(cx,cy,zoom*scale*(115+7*Math.sin(t)),.82)
  c.save()
  c.globalAlpha*=.95
  if(foxSkin.dragon){
   const lash=o.preview?null:dragonCasts.find(cast=>cast.key==='f')
   const [x,y]=dragonTail((u,v)=>vertex([u*.55,6+v*.1,-22-v*.42]),t,lash)
   if(o.pickupParts){
    const tip={x:(x-W/2)/S,y:(y-H/2)/S,z:0}
    o.tips=[tip]
    o.pickupParts.push([tip.x-o.x,tip.y-o.y,9])
   }
  }else for(let k=-4;k<=4;k++){
   const a=k*.31,side=Math.sin(a),back=Math.cos(a)
   function tail(u,w){
    const wave=Math.sin(t+k*.9+u*5)*u*5
    const width=w*Math.sin(Math.PI*u)**.53
    return vertex([k*3+side*65*u+back*width+wave,6+u*(14+8*back)+wave,-22-74*u*back+side*width])
   }
   fluffyTail(tail,11,k,t)
   const [x,y,f,z]=tail(1,0)
   if(o.pickupParts)o.pickupParts.push([(x-W/2)/S-o.x,(y-H/2)/S-o.y,8])
   if(o.tips)o.tips[k+4]={x:(x-W/2)/f,y:(y-H/2)/f,z}
   const [ax,ay]=tail(.8,0)
   spiritFire(x,y,1.05*f*scale,Math.atan2(y-ay,x-ax)+Math.PI/2,k,1.55+.28*Math.sin(t+k))
   light(x,y,1.7*f*scale,foxColor('#79e4ff'))
   if(o.volley?.until>time){
    const b=o.volley.targets[k+4]
    const end=project(b.x,b.y,b.z)
    beam([x,y],end,foxColor('#087aff'),4)
    light(end[0],end[1],4*S,foxColor('#49cdff'))
   }
  }
  c.restore()
 }
 if(robot){
 box(0,4,0,38,32,26,'#273155');box(0,-18,-3,33,22,28,accent)
 box(0,-17,-18,28,10,4,'#09102a');box(0,-17,-21,19,4,3,'#ff374c')
 box(0,4,-15,18,13,6,accent)
 box(0,4,-19,13,10,3,'#111727')
 for(let j=-1;j<=1;j++)box(0,4+j*3,-21,10,1,1,'#8aa2b9')
 for(let s of [-1,1]){
 let trim=o.k===3?enemy[s<0?1:2]:accent
 box(27*s,-2,0,16,21,26,trim)
 box(27*s,-9,-14,14,4,3,'#94a9bb')
 box(27*s,0,-14,10,9,3,'#1c2d46')
 if(!o.smash||o.arm!==s){
  box(29*s,13,-10,13,17,30,'#475579')
  box(29*s,14,-27,8,8,5,'#ff5937')
 }
 box(11*s,26,0,14,15,19,trim)
 if(o.k)box(16*s,-30,0,5,15,7,trim)
 }
 }else{
 for(let s of [-1,1]){
 let tip=[s*55,1,-34],root=[s*6,-5,33],rear=[s*10,3,-24],ridge=[s*25,-5,-12]
 face([tip,root,ridge],skin?skin.body:kitsune?foxColor('#86dfff'):'#e5f3ff');face([ridge,root,rear],skin?skin.trim:kitsune?foxColor('#092873'):'#687eae');face([tip,ridge,rear],accent)
 face([[s*17,1,-27],[s*19,-24,-33],[s*21,0,-4]],accent)
 face([[s*18,-2,-26],[s*31,-2,-17],[s*50,0,-32]],'#24364d')
 face([[s*21,-2,-26],[s*31,-2,-20],[s*43,0,-30]],accent)
 face([[s*18,-6,-28],[s*19,-20,-32],[s*21,-6,-12]],'#22354c')
 box(s*15,3,-17,12,12,35,kitsune?foxColor('#092467'):'#354872');box(s*15,3,-36,9,7,4,accent)
 let nose=[0,0,68],top=[0,-12,-16],base=[s*12,6,-29]
 face([nose,top,base],skin?(s<0?skin.body:skin.trim):kitsune?(s<0?foxColor('#83d6ff'):foxColor('#123b9e')):(s<0?'#efffff':'#899ec9'))
 face([nose,[0,-15,3],[s*7,-7,-9]],'#164583')
 face([base,top,[0,5,-32]],kitsune?foxColor('#081f64'):'#354564')
 }}
 faces.sort((a,b)=>b[0]-a[0])
 for(const [,v,col] of faces)polygon(v,col)
 if(robot){
  const [x,y,f]=vertex([0,-17,-23])
  light(x,y,2.4*f*scale,'#ff4b25')
  light(x,y,1.1*f*scale,'#ffe7ac')
 }
 if(kitsune){
  for(const s of [-1,1]){
   const patch=(pts,color)=>polygon(pts.map(([x,y,z=-33])=>vertex([s*x,y,z])),color)
   if(foxSkin.dragon){
    // Scalloped wing membranes and swept horns distinguish the dragon silhouette.
    patch([[15,0,22],[65,-16,17],[92,-9,-22],[65,-6,-9],[70,0,-40],[43,0,-23],[27,0,-46]],foxColor('#142b9e'))
    for(const tip of [[92,-9,-22],[70,0,-40],[27,0,-46]]){
     patch([[18,-3,21],[65,-16,17],tip,[59,-12,10]],foxSkin.accent)
    }
   }
   // Swept feather-like wing armor wraps around a pointed fox mask.
   patch([[9,-6,27],[38,-9,-5],[63,-6,-39],[35,-4,-28],[18,1,-31]],foxSkin.mantle||foxColor('#091550'))
   patch([[16,-8,16],[39,-10,-8],[60,-7,-36],[36,-8,-19]],foxColor('#bc55ff'))
   patch([[18,-8,13],[40,-10,-12],[57,-7,-32],[36,-9,-16]],foxColor('#52edff'))
   patch([[20,-4,-21],[51,-2,-43],[25,3,-35]],foxColor('#3777ff'))
   const [fx,fy,f]=vertex([s*55,-7,-33])
   jetFlames(fx,fy,f*scale,s*.53,s,Math.abs(o.bank||0))
   for(let j=0;j<3;j++){
    const [wx,wy,wf]=vertex([s*(35+9*j),-3,-33-3*j])
    spiritFire(wx,wy,wf*scale*.95,s*(2.75-j*.19),s*(j+2),1.4+.45*Math.sin(performance.now()*.008+j))
   }
   if(foxSkin.dragon){
    dragonFace((pts,col)=>patch(pts.map(([x,y])=>[x*.47,y*.55-9]),col),o.focused,0)
    spiritGlow(fx,fy,22*f*scale)
    continue
   }
   patch([[5,-24],[29,-57],[24,-12],[12,-6]],foxColor('#72eeff'))
   patch([[7,-23],[27,-53],[22,-11],[12,-6]],foxColor('#111759'))
   patch([[11,-23],[24,-44],[18,-15]],foxColor('#ff42c1'))
   patch([[14,-23],[21,-37],[17,-18]],foxColor('#ffa1ed'))
   patch([[0,-34],[18,-25],[29,-17],[39,-22],[32,-7],[41,-9],[24,7],[0,17]],foxSkin.mantle||foxColor('#091349'))
   patch([[0,-34],[13,-25],[24,-22],[16,-12],[0,5]],s<0?foxColor('#2545ca'):foxColor('#142b9e'))
   patch([[0,-30],[7,-23],[0,-13]],foxColor('#70faff'))
   patch([[0,-28],[3,-23],[0,-18]],'#ffffff')
   patch([[0,11],[12,-1],[27,-8],[36,-17],[30,-4],[37,-6],[20,7],[0,16]],foxColor('#347dff'))
   patch([[0,10],[13,0],[29,-5],[18,4],[0,15]],foxColor('#b1faff'))
   patch([[2,-7],[25,-20],[19,-8],[6,-2]],foxColor('#030826'))
   c.save();c.shadowBlur=8;c.shadowColor=foxColor('#00efff')
   patch([[5,-7],[21,-16],[16,-8],[8,-5]],foxColor('#7bffff'))
   c.restore()
   patch([[24,-1],[34,-6],[27,0],[28,4],[20,7]],foxColor('#ffcf6d'))
   patch([[0,13],[6,6],[0,5]],foxColor('#030821'))
   const trace=pts=>neonLine(pts.map(([x,y,z=-33])=>vertex([s*x,y,z])),f*scale*.95)
   trace([[8,-24],[29,-57],[23,-22]])
   trace([[27,-12,4],[40,-10,-12],[58,-7,-34]])
   trace([[6,-6],[16,-10],[21,-16]])
   trace([[0,-30],[7,-23],[0,-13]])
   spiritGlow(fx,fy,22*f*scale)
  }
  const [gx,gy,gf]=vertex([0,-23,-33])
  spiritGlow(gx,gy,gf*scale*17,.68+.3*Math.sin(performance.now()*.005))
 }
 if(robot&&o.smash)drawSmash(o.smash,vertex([27*o.arm,-2,-13]),vertex([29*o.arm,13,-19]))
 if(robot&&o.rays)for(const r of o.rays){
  const muzzle=vertex([29*r.side,14,-30])
  const end=project(r.x,r.y,0)
  c.save()
  c.strokeStyle='#ff394d';c.fillStyle='#ff253833';c.lineWidth=3*S
  c.beginPath();c.arc(end[0],end[1],rayRadius*S,0,Math.PI*2);c.fill();c.stroke()
  if(o.fired)beam(muzzle,end,'#ff183c',24)
  else{
   c.setLineDash([8*S,6*S])
   c.beginPath();c.moveTo(...muzzle.slice(0,2));c.lineTo(end[0],end[1]);c.stroke()
   c.strokeStyle='#ffe08a'
   c.beginPath();c.arc(end[0],end[1],rayRadius*S*(o.fireAt-time)/1.2,0,Math.PI*2);c.stroke()
  }
  c.restore()
 }
 if(skin&&!o.mouthLaser)animalPanels(o.animal,vertex)
 // Dragon jets use the wing engines only, keeping the snout clear.
 if(!robot&&!(kitsune&&foxSkin.dragon))for(let s of [-1,1]){
  const [x,y,f]=vertex([15*s,3,-39])
  const thrust=27+7*Math.sin(performance.now()*.032+s)+Math.abs(o.bank||0)*16+(o.effect>0?38:0)
  const [tx,ty]=vertex([15*s,3,-39-thrust])
  if(kitsune)jetFlames(x,y,f*scale*.88,Math.atan2(ty-y,tx-x)+Math.PI/2,3*s,thrust/32)
  const glow=c.createLinearGradient(x,y,tx,ty)
  glow.addColorStop(0,'#ffffff');glow.addColorStop(.25,accent);glow.addColorStop(1,'#007bff00')
  c.save();c.globalCompositeOperation='lighter'
  polygon([vertex([15*s-5,3,-39]),[tx,ty],vertex([15*s+5,3,-39])],glow)
  light(x,y,4*f*scale,accent);light(x,y,2*f*scale,'white')
  c.restore()
 }
}
function write(str,x,y,col='white',size=14,align='left'){
 c.textAlign=align;c.fillStyle=col;c.font='bold '+size+'px monospace';c.fillText(str,x,y)
}
// Paint the skull and mandible once, then animate the opening bite.
let rexArt
function paintRexJaw(upper){
 const tile=document.createElement('canvas')
 tile.width=960;tile.height=640
 const g=tile.getContext('2d')
 g.scale(4,4);g.translate(120,104)
 function path(d,fill,stroke,width=1){
  const shape=new Path2D(d)
  g.fillStyle=fill;g.fill(shape)
  if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke(shape)}
  return shape
 }
 function oval(x,y,rx,ry,color,angle=0){
  g.fillStyle=color;g.beginPath();g.ellipse(x,y,rx,ry,angle,0,7);g.fill()
 }
 function shade(y,height,colors){
  const grad=g.createLinearGradient(0,y,0,y+height)
  colors.forEach((col,i)=>grad.addColorStop(i/(colors.length-1),col))
  return grad
 }
 let seed=upper?7284:543
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function scales(shape,y0,height){
  g.save();g.clip(shape)
  for(let j=0;j<height*42;j++){
   const x=rand()*180-90,y=y0+rand()*height,r=.45+rand()*1.45
   oval(x,y,r,r*.72,'#0b160e44')
   oval(x,y-.5,r*.85,r*.56,'#e9e39832')
  }
  g.restore()
 }
 if(upper){
  const skull=path('M-61 24 Q-94 -5 -80 -48 L-68 -76 Q-55 -96 -31 -82 Q0 -90 31 -82 Q55 -96 68 -76 L80 -48 Q94 -5 61 24 L45 -6 H-45Z',shade(-90,115,['#c7bd7a','#7d8043','#39432a','#142023']),'#161b12',2)
  scales(skull,-92,116)
  for(const side of [-1,1]){
   g.save();g.scale(side,1)
   oval(50,-49,21,18,'#232b19',-.32)
   oval(48,-47,13,10,'#0a100b',-.2)
   g.shadowBlur=20;g.shadowColor='#ff2200'
   oval(46,-47,8,8,'#ff250c')
   oval(46,-47,5.5,6,'#ff8123')
   g.shadowBlur=0
   oval(45,-47,2.7,6,'#161406')
   oval(43,-50,2,2,'#fffbdc')
   const brow=path('M18 -59 Q42 -92 68 -78 L76 -59 Q57 -66 29 -42Z',shade(-83,40,['#d4c580','#788044','#30341c']),'#292e1b')
   scales(brow,-84,42)
   path('M28 -43 L44 -58 L69 -64 L56 -56 L35 -42Z','#20251a')
   path('M64 -77 L51 -60 L56 -63 L47 -52 L60 -62 L56 -62Z','#502e21')
   path('M55 -30 Q70 -30 82 -50 Q76 -22 57 -14Z','#83935588')
   g.restore()
  }
  const snout=path('M-62 -6 Q-66 -27 -41 -36 Q-28 -51 -23 -70 Q0 -79 23 -70 Q28 -51 41 -36 Q66 -27 62 -6 Q37 1 0 -4 Q-37 1 -62 -6Z',shade(-72,71,['#696d38','#a9a363','#737b42','#343e22']),'#242a16')
  scales(snout,-74,77)
  for(const side of [-1,1]){
   g.save();g.scale(side,1)
   oval(33,-23,14,9,'#b4a965',-.38)
   oval(34,-22,11,6,'#121c13',-.38)
   for(let i=0;i<20;i++)oval(9+rand()*45,-8-rand()*7,1,.7,'#1c271b')
   g.restore()
  }
  path('M-63 -9 Q0 -16 63 -9 L60 -2 Q0 -8 -60 -2Z','#723a32')
 }else{
  const jaw=path('M-61 0 Q0 20 61 0 Q63 32 38 42 Q0 54 -38 42 Q-63 32 -61 0Z',shade(0,49,['#3c3822','#b39b67','#726946','#232c21']),'#262519',2)
  scales(jaw,0,50)
  path('M-60 0 Q0 14 60 0 L58 10 Q0 24 -58 10Z','#793d32')
 }
 const steel=shade(upper?-14:6,17,['#0b101a','#8295a4','#27313d','#080d15'])
 for(const side of [-1,1]){
  g.save();g.scale(side,1)
  g.translate(0,upper?-10:12)
  path('M2 -3 L42 -3 L59 -7 L64 -2 L55 5 L9 4Z',steel,'#090f19',1)
  for(const x of [8,31,54]){
   oval(x,0,2.4,2.4,'#050a11')
   oval(x,-.4,1.4,1.4,'#b9d3df')
  }
  g.fillStyle='#ff3d17';g.fillRect(14,-1,11,1.5)
  g.restore()
 }
 for(let i=0;i<14;i++){
  const x=(i-6.5)*8.2,u=x/55
  g.save();g.translate(x,upper?-6+4*u*u:9-7*u*u)
  g.scale(x<0?-1:1,upper?1:-1)
  const h=(12+rand()*5+(Math.abs(u)>.5?4:0))*(upper?1:.76)
  if([1,3,6,7,10,12].includes(i)){
   const length=h*(upper?1.52:1.18)
   g.scale(1,length/24)
   path('M-4 -3 L5 -3 L4 9 L-5 24 L-3 15 L-5 16 L-3 10 L-5 11 L-3 5Z',
    shade(-3,27,['#34455e','#eafaff','#768da4','#fff']), '#080e18',.8)
   path('M1 0 L4 0 L3 9 L-5 24 L0 8Z','#3c536c')
   path('M-3 1 L-1 1 L-3 15Z','#ffffff')
  }else path('M-4 0 Q-4 '+h*.6+' -3 '+h+' Q3 '+h*.74+' 4 0Z',shade(0,h,['#80563d','#fff4c6','#d5ba88']),'#352222',.6)
  g.restore()
 }
 return tile
}
function rexMachinery(gap,charging){
 const energy=charging?'#82ff48':'#ff4722'
 // Retracting braces run from the upper jaw to the lower hinge.
 for(const side of [-1,1]){
  c.save();c.scale(side,1)
  const top=-14-gap*.78,bottom=12+gap
  c.translate(65,top);c.rotate(Math.atan2(9,bottom-top))
  const length=Math.hypot(9,bottom-top)
  const chrome=c.createLinearGradient(-6,0,6,0)
  ;['#080e15','#516579','#f0ffff','#516479','#121820'].forEach((v,i)=>chrome.addColorStop(i/4,v))
  c.fillStyle=chrome;c.fillRect(-4,0,8,length)
  c.fillStyle='#151c26';c.fillRect(-7,length*.46,14,length*.54)
  for(let j=0;j<4;j++){
   c.fillStyle=j===1?energy:'#758798';c.fillRect(-7,length*(.48+.11*j),14,2)
  }
  for(const y of [0,length]){
   c.fillStyle=chrome;c.beginPath();c.arc(0,y,9,0,7);c.fill()
   light(0,y,5,'#111722');light(0,y,2,energy)
  }
  c.restore()
 }
}
function rexHead(x,y,size,open,flash,charging){
 if(!rexArt)rexArt=[paintRexJaw(true),paintRexJaw(false)]
 c.save();c.translate(x,y);c.scale(size,size)
 const gap=open*38
 const throat=c.createRadialGradient(0,0,3,0,0,65)
 throat.addColorStop(0,'#09050e');throat.addColorStop(.65,'#471221');throat.addColorStop(1,'#923e41')
 c.fillStyle=throat;c.beginPath();c.ellipse(0,0,61,16+gap*1.24,0,0,7);c.fill()
 c.save();c.clip()
 const energy=charging?'#80ff49':'#ff451c'
 for(const side of [-1,1]){
  c.save();c.scale(side,1)
  for(let i=-1;i<=1;i++){
   c.beginPath();c.moveTo(12,i*6);c.quadraticCurveTo(37,i*29,58,i*14)
   for(const [width,col] of [[8,'#080d15'],[5,'#526274'],[2,i?'#192434':energy]]){
    c.lineWidth=width;c.strokeStyle=col;c.stroke()
   }
  }
  c.restore()
 }
 light(0,0,22,'#0b111d')
 sceneRing(0,0,20,'#899399',2)
 for(let i=0;i<12;i++){
  c.rotate(Math.PI/6)
  polygon([[9,-2],[15,-6],[19,-4],[17,1],[11,3]],i%2?'#415167':'#788da1')
  c.fillStyle=energy;c.fillRect(15,-3,2,2)
 }
 sceneRing(0,0,10,energy,1.5)
 light(0,0,charging?8:5,energy);light(0,0,2,'#fff2c8')
 c.restore()
 c.drawImage(rexArt[1],-120,-104+gap,240,160)
 c.drawImage(rexArt[0],-120,-104-gap*.78,240,160)
 if(flash){c.globalCompositeOperation='lighter';c.globalAlpha=.22;c.drawImage(rexArt[0],-120,-104-gap*.78,240,160)}
 c.globalCompositeOperation='source-over';c.globalAlpha=1
 rexMachinery(gap,charging)
 c.restore()
}
const breakDuration=1.85
let wrecks=[]
function breakBoss(b){
 // Isolate just the defeated boss, keeping the HUD and other pilots out of the debris.
 const image=document.createElement('canvas')
 const [x,y]=project(b.x,b.y,b.z)
 const radius=b.side?365:565
 image.width=image.height=radius*2
 const screen=c
 try{
  c=image.getContext('2d')
  c.translate(radius,radius);c.scale(1/S,1/S);c.translate(-x,-y)
  const shell={...b,flash:0,whip:null,rays:null,smash:null,bite:null}
  if(b.rex)drawRexBoss(shell)
  else model(shell,true,b.r/32,.2*Math.sin(performance.now()*.001+b.phase),.15)
 }finally{c=screen}
 const pieces=[],step=radius/5
 const grid=Array.from({length:11},(_,row)=>Array.from({length:11},(_,col)=>[
  (col-5+(col%10?(Math.random()-.5)*.68:0))*step,
  (row-5+(row%10?(Math.random()-.5)*.68:0))*step
 ]))
 for(let j=0;j<10;j++)for(let i=0;i<10;i++){
  const points=[grid[j][i],grid[j][i+1],grid[j+1][i+1],grid[j+1][i]]
  const px=(i-4.5)*step,py=(j-4.5)*step
  const shape=new Path2D()
  for(const [u,v] of points)shape.lineTo(u-px,v-py)
  shape.closePath()
  const angle=Math.atan2(py,px)+Math.random()*.6-.3
  const speed=140+Math.random()*420
  pieces.push({px,py,shape,vx:speed*Math.cos(angle),vy:speed*Math.sin(angle),spin:Math.random()*9-4.5,depth:Math.random()-.4})
 }
 wrecks.push({image,pieces,radius,start:time,x:(x-W/2)/S,y:(y-H/2)/S})
}
function drawWreck(w){
 const age=time-w.start,u=fraction(age/breakDuration)
 if(u>=1)return
 c.save();c.translate(W/2,H/2);c.scale(S,S);c.translate(w.x,w.y)
 c.globalAlpha=1-fraction((u-.55)/.45)
 for(const p of w.pieces){
  const scale=1+p.depth*u
  c.save()
  c.translate(p.px+p.vx*age,p.py+p.vy*age)
  c.rotate(p.spin*age);c.scale(scale,scale)
  c.clip(p.shape)
  c.drawImage(w.image,-w.radius-p.px,-w.radius-p.py)
  c.restore()
 }
 c.globalCompositeOperation='lighter'
 c.globalAlpha=(1-u)**2
 sceneRing(0,0,age*535,'#ffb04f',9)
 for(let j=0;j<15;j++){
  const t=age-j*.027
  if(t<0||t>.9)continue
  const r=(j?85:215)*Math.sin(Math.PI*t/.9)**.5
  if(!r)continue
  const x=Math.cos(j*2.4)*j*11,y=Math.sin(j*2.4)*j*11
  const glow=c.createRadialGradient(x,y,0,x,y,r)
  glow.addColorStop(0,'#fffde5');glow.addColorStop(.32,'#ff9e27');glow.addColorStop(1,'#ed230000')
  c.fillStyle=glow;c.fillRect(x-r,y-r,2*r,2*r)
 }
 if(state==='cinema'&&level===finalLevel&&!rexPractice&&w===wrecks.at(-1)){
  const move=fraction((u-.3)/.7)
  c.globalAlpha=move
  light(-w.x*move,(-68-w.y)*move,10,'#ff3f20')
  sceneRing(-w.x*move,(-68-w.y)*move,11,'#ffa940',2)
 }
 c.restore()
}
let rexMetal
function drawRex(x,y,size,open,flash,t,lunge=0,whip=null,charging=false){
 if(!rexMetal){
  const tile=document.createElement('canvas')
  tile.width=tile.height=96
  const g=tile.getContext('2d')
  for(let i=0;i<96;i+=3){
   g.fillStyle='#e5efff14';g.fillRect(0,i,96,1)
   g.fillStyle='#03081e20';g.fillRect(0,i+1,96,1)
  }
  rexMetal=c.createPattern(tile,'repeat')
 }
 c.save();c.translate(x,y);c.scale(size,size)
 const energy=charging?'#92ff49':'#ff4826'
 function joint(x,y,r){
  sceneRing(x,y,r,'#0b1020',r*.65)
  sceneRing(x,y,r,'#b3c8d6',r*.14)
  light(x,y,r*.6,'#151f32');light(x,y,r*.33,energy)
 }
 function armor(d,cx,cy,r){
  const shape=new Path2D(d),paint=c.createRadialGradient(cx,cy,0,cx,cy,r)
  paint.addColorStop(0,'#d5e2eb');paint.addColorStop(.43,'#586a86')
  paint.addColorStop(.51,'#34435b');paint.addColorStop(1,'#121b32')
  c.fillStyle=paint;c.fill(shape)
  c.fillStyle=rexMetal;c.fill(shape)
  c.strokeStyle='#070d1a';c.lineWidth=2;c.stroke(shape)
 }
 const swing=Math.sin(t*1.7),breath=Math.sin(t*3)
 // The tail tip follows the same sweep as the moving hit area.
 function tail(){
 c.save();c.translate(0,122);c.rotate(.16*swing-.23*lunge)
 const tip=-105+32*Math.cos(t*1.7)
 armor('M-18 -44 C85 -78 130 29 212 '+tip+' C166 48 78 35 -15 35Z',76,-30,83)
 for(let i=0;i<9;i++){
  const u=i/9
  c.save();c.translate(64+135*u,-16+(tip+16)*u**4)
  c.rotate(-u*u)
  c.fillStyle='#121d31';c.fillRect(-3,-29+24*u,6,59-50*u)
  c.fillStyle=energy;c.fillRect(-1,-16+12*u,2,20-14*u)
  polygon([[-8,-24+18*u],[3,-44+28*u],[8,-23+18*u]],'#90a5b8')
  c.restore()
 }
 c.restore()
 }
 if(!whip)tail()
 for(const side of [-1,1]){
  c.save();c.scale(side,1);c.translate(0,side*5*swing)
  // Haunch, bent shin and three weight-bearing toes.
  armor('M22 101 Q69 59 94 102 Q111 139 85 170 L53 165 Q22 141 22 101Z',73,102,65)
  armor('M61 153 Q94 137 92 164 L78 203 L87 230 L54 229 L51 198Z',67,165,52)
  armor('M51 217 Q67 207 86 217 L101 239 Q73 249 39 237Z',70,219,35)
  polygon([[78,108],[94,115],[89,142],[76,149],[68,125]],'#1b263b')
  polygon([[81,115],[90,118],[84,137],[78,141]],energy)
  c.fillStyle='#d0e6ef';c.fillRect(63,168,5,44)
  c.fillStyle='#253140';c.fillRect(69,170,7,40)
  joint(78,159,13);joint(69,211,8)
  for(let i=-1;i<=1;i++){
   c.save();c.translate(69+i*22,234-Math.abs(i)*4);c.rotate(-i*.26)
   armor('M-10 0 Q0 -18 10 0 L10 10 Q0 19 -10 10Z',-3,0,17)
   polygon([[-7,8],[6,8],[1,25]],'#141c1c')
   polygon([[-6,8],[0,9],[1,21]],'#d9ecff')
   c.restore()
  }
  c.restore()
 }
 c.save();c.scale(1+breath*.018,1)
 armor('M-52 12 C-90 54 -81 125 -42 159 Q0 190 42 159 C81 125 90 54 52 12Z',-25,69,108)
 for(let j=0;j<5;j++){
  const h=91+j*14,w=52-j*6
  polygon([[-w,h],[0,h+9],[w,h],[w-3,h+12],[0,h+21],[3-w,h+12]],'#101b30')
  polygon([[-w,h],[0,h+9],[w,h],[w-5,h+6],[0,h+15],[5-w,h+6]],'#8294ac')
 }
 armor('M-62 -15 L-57 61 L-26 89 L26 89 L57 61 L62 -15Z',-16,60,70)
 for(const side of [-1,1]){
  c.save();c.scale(side,1)
  polygon([[4,74],[57,54],[59,87],[20,110]],'#121e31')
  polygon([[16,78],[55,62],[53,68],[17,87]],energy)
  c.restore()
 }
 joint(0,94,22)
 sceneRing(0,94,14,energy,2)
 light(0,94,4,'#fff9db')
 c.restore()
 for(const side of [-1,1]){
  c.save();c.scale(side,1);c.translate(56,66)
  c.rotate(.15*breath-.45*lunge)
  armor('M-10 -6 Q15 -21 25 10 L30 26 Q29 35 17 36 L-8 51 L-17 38 L8 21Z',7,6,36)
  joint(4,2,12);joint(19,26,7)
  for(let j=0;j<2;j++){
   const dx=-16+10*j
   polygon([[dx,40],[dx+9,44],[dx+4,61],[dx-2,66],[dx+1,55]],'#101613')
   polygon([[dx,41],[dx+4,43],[dx+1,55]],'#d5ecff')
  }
  c.restore()
 }
 if(whip){
  const elapsed=t-whip.start
  const reach=fraction(1+elapsed/.65)*fraction(1-(elapsed-whipDuration)/.4)
  const tx=212+((W/2+whipX(elapsed)*S-x)/size-212)*reach
  const ty=20+((H/2+whip.y*S-y)/size-20)*reach
  const active=elapsed>=0&&elapsed<=whipDuration
  const bend=active?135*Math.sin(Math.PI*elapsed/whipDuration):0
  const cx=tx*.55+bend,cy=(ty+122)*.5+75
  for(const [stroke,width] of [['#101a2b',1],['#637a95',.88],[rexMetal,.84],['#cbe5ff88',.48]]){
   c.strokeStyle=stroke;c.lineCap='round'
   let px=0,py=122
   for(let i=1;i<=32;i++){
    const u=i/32,v=1-u
    const nx=2*v*u*cx+u*u*tx,ny=v*v*122+2*v*u*cy+u*u*ty
    c.lineWidth=(64*v+10)*width
    c.beginPath();c.moveTo(px,py);c.lineTo(nx,ny);c.stroke()
    px=nx;py=ny
   }
  }
  if(active){
   sceneRing(tx,ty,whipRadius*S/size,'#ffb335',3*S/size)
   light(tx,ty,13,'#ffda58')
  }
 }
 c.restore()
 rexHead(x,y,size*(1+lunge*.55),open,flash,charging)
}
function drawRexBoss(b){
 const [x,y,f]=project(b.x,b.y,b.z),a=b.bite
 const base=Math.min(f*(b.side?1.65:2.05),S*1.4)
 const headY=y-base*(80+3*Math.sin(time*3))
 if(!a){
  const open=b.rays?fraction((time-b.fireAt+1.2)*2):.09+.04*Math.sin(time*4)
  drawRex(x,headY,base,open,b.flash>0,time,0,b.whip,!!b.rays)
  if(b.whip&&time<b.whip.start+whipDuration){
   const lane=H/2+b.whip.y*S,r=whipRadius*S
   c.save()
   c.fillStyle='#ff631f35';c.fillRect(0,lane-r,W,2*r)
   c.fillStyle='#ffb347'
   for(const edge of [-r,r])c.fillRect(0,lane+edge,W,2*S)
   if(time<b.whip.start)write('← TAIL WHIP   /   DODGE UP OR DOWN',W/2,lane,'#fff3c0',19*S,'center')
   c.restore()
  }
  if(b.rays){
   const mouth=[x,headY]
   light(...mouth,base*7*open,'#66ff5e')
   for(const r of b.rays){
    const end=project(r.x,r.y,0)
    if(b.fired)beam(mouth,end,'#70ff25',25)
    else{
     c.save();c.setLineDash([8*S,6*S]);c.lineWidth=2*S;c.strokeStyle='#a3ff7a'
     c.beginPath();c.moveTo(...mouth);c.lineTo(end[0],end[1]);c.stroke();c.restore()
     sceneRing(end[0],end[1],rayRadius*S,'#ff482a',4*S)
     sceneRing(end[0],end[1],rayRadius*S*fraction((b.fireAt-time)/1.2),'#adff64',3*S)
    }
   }
  }
  return
 }
 const [tx,ty]=project(a.x,a.y,0),t=time-a.impact
 const lunge=fraction(1+t/.37)**2*fraction((.4-t)/.32)
 const open=fraction((t+biteWindup)*3)*fraction(-t/.1)
 const size=base*(1-lunge)+S*3.2*lunge
 drawRex(x+(tx-x)*lunge,headY+(ty-headY)*lunge,size,open,b.flash>0,time,lunge)
 if(!a.hit){
  sceneRing(tx,ty,biteRadius*S,'#ff3b51',5*S)
  sceneRing(tx,ty,biteRadius*S*fraction(-t/biteWindup),'#ffed8a',3*S)
  write('CHOMP! DODGE',tx,ty+(a.y>0?-90:90)*S,'#fff9b0',19*S,'center')
 }
}
function drawSmash(a,[sx,sy],[hx,hy,f]){
 const [x,y]=project(a.x,a.y,0),t=time-a.impact
 const reach=t<0?Math.max(0,1+t/.38)**3:Math.min(1,Math.max(0,(.65-t)/.45))
 const lift=Math.min(1,(t+1.6)*3)*Math.max(0,1-reach)*(t<0?1:0)
 const fx=hx+(x-hx)*reach,fy=hy+(y-hy)*reach-125*S*lift
 c.save()
 c.lineCap='round'
 for(const [width,col] of [[78,'#131a39'],[63,'#687eae'],[22,'#273155']]){
  c.strokeStyle=col;c.lineWidth=width*S
  c.beginPath();c.moveTo(sx,sy);c.lineTo(fx,fy);c.stroke()
 }
 c.save()
 c.translate(fx,fy)
 const size=f+(S-f)*reach
 c.scale(size,size)
 c.fillStyle='#111933';c.fillRect(-78,-62,156,130)
 c.fillStyle='#475579';c.fillRect(-70,-52,140,108)
 for(let i=-2;i<2;i++){
  c.fillStyle='#94a8d0';c.fillRect(i*35+2,-48,31,65)
  c.fillStyle='#303c64';c.fillRect(i*35+2,-36,31,54)
 }
 c.fillStyle='#ff6434';c.fillRect(-56,30,112,12)
 c.restore()
 c.strokeStyle='#ff682c';c.lineWidth=5*S;c.fillStyle='#ff341f44'
 c.beginPath();c.arc(x,y,smashRadius*S,0,Math.PI*2);c.fill();c.stroke()
 if(t<0){
  c.strokeStyle='#ffe686'
  c.beginPath();c.arc(x,y,smashRadius*S*(-t/1.6),0,Math.PI*2);c.stroke()
  write('SMASH! DODGE',x,y+(a.y>0?-72:78)*S,'#fff193',18*S,'center')
 }
 c.restore()
}
function blastRadius(){
 const u=fraction((time-blast.start)/.9)
 return 1+Math.hypot(W,H)*(1-(1-u)**2)
}
function drawBlast(){
 const [x,y]=project(blast.x,blast.y,0)
 const u=Math.min(1,(time-blast.start)/.9)
 const radius=blastRadius()
 c.save()
 c.globalCompositeOperation='lighter'
 c.globalAlpha=(1-u)**2
 const glow=c.createRadialGradient(x,y,0,x,y,radius)
 glow.addColorStop(0,foxColor('#efffff'));glow.addColorStop(.25,foxColor('#36baff'))
 glow.addColorStop(.87,foxColor('#1328a0'));glow.addColorStop(1,foxColor('#008aff00'))
 c.fillStyle=glow;c.fillRect(0,0,W,H)
 for(const scale of [1,.65,.35]){
  c.beginPath();c.arc(x,y,radius*scale,0,Math.PI*2)
  c.lineWidth=8*S;c.strokeStyle=foxColor('#80efff');c.stroke()
 }
 c.restore()
}
function foxHalo(age,t){
 c.save()
 if(age<.65){
  const u=age/.65
  c.save();c.globalAlpha*=(1-u)**2
  c.strokeStyle=foxColor('#98ffff');c.lineWidth=12*(1-u)
  c.beginPath();c.arc(0,0,haloRadius(u),0,Math.PI*2);c.stroke()
  for(let i=0;i<36;i++){
   c.rotate(Math.PI/18)
   const y=-65-u*(210+60*Math.sin(i*13))
   polygon([[0,y-56],[3,y],[0,y+27],[-3,y]],foxColor('#cfffff'))
  }
  c.restore()
 }
 const radius=202+3*Math.sin(t)
 const glow=c.createRadialGradient(0,0,radius-32,0,0,radius+32)
 glow.addColorStop(0,foxColor('#003cff00'))
 glow.addColorStop(.4,foxColor('#005aff99'))
 glow.addColorStop(.5,foxColor('#00eaff'))
 glow.addColorStop(.6,foxColor('#005aff99'))
 glow.addColorStop(1,foxColor('#003cff00'))
 c.beginPath();c.arc(0,0,radius,0,Math.PI*2)
 c.lineWidth=64;c.strokeStyle=glow;c.stroke()
 c.lineWidth=5;c.strokeStyle=foxColor('#00bcff');c.stroke()
 c.lineWidth=2;c.strokeStyle=foxColor('#ceffff');c.stroke()
 c.rotate(t*.09)
 for(let i=0;i<9;i++){
  c.rotate(Math.PI*2/9)
  c.beginPath();c.arc(0,0,radius-10,-1.85,-1.29)
  c.strokeStyle=foxColor('#65edffbb');c.lineWidth=1.5;c.stroke()
  const y=-radius
  spiritGlow(0,y,26,.85)
  polygon([[0,y-19],[8,y],[0,y+15],[-8,y]],foxColor('#177aff'))
  polygon([[0,y-19],[0,y+10],[-8,y]],i%3===0?foxColor('#ff9ae9'):i%3===1?foxColor('#ae84ff'):foxColor('#aaffff'))
  kitsuneStar(65,y+12,13,t*1.2+i*2.4,i%2?foxColor('#ff96e8'):foxColor('#b99aff'))
  polygon([[0,y-8],[4,y],[0,y+5]],'#fff')
 }
 c.restore()
}
function drawSpeech(p,x,y,message,age,duration){
 if(!(age>=0&&age<duration))return
 const unit=Math.min(S*1.2,W/440,H/240)
 const center=Math.max(210*unit,Math.min(W-210*unit,x))
 const dir=y<(p.fox?195:125)*unit?1:-1
 const tip=Math.max(-165,Math.min(165,(x-center)/unit))
 c.save()
 c.translate(center,y+dir*(p.fox?145:77)*unit)
 const pop=unit*(1-.32*Math.max(0,1-age/.14)**2)
 c.scale(pop,pop);c.globalAlpha=Math.min(1,(duration-age)/.4)
 c.beginPath();c.roundRect(-200,-36,400,72,26)
 c.moveTo(tip-16,-dir*34);c.lineTo(tip,-dir*57);c.lineTo(tip+16,-dir*34)
 c.lineJoin='round';c.shadowColor='#9b4aff';c.shadowBlur=14*unit
 c.strokeStyle='#38eaff';c.lineWidth=8;c.stroke()
 c.shadowBlur=0;c.fillStyle='#f6fcff';c.fill()
 write(message,0,10,'#301060',message.length>18?24:30,'center')
 c.restore()
}
function drawFireFox(p){
 const [cx,cy]=project(p.x,p.y,0)
 const age=time-p.shift,t=time*4,tilt=p.bank*.12
 const scale=.45+.55*Math.min(1,age*5)+.2*Math.sin(Math.min(1,age*3)*Math.PI)
 c.save();c.translate(cx,cy);c.scale(S*scale,S*scale);c.rotate(tilt)
 spiritGlow(0,-20,264+10*Math.sin(t),.9)
 foxHalo(age,t)
 function flame(x,y,size,phase){
  c.save();c.translate(x,y);c.scale(size,size)
  const bend=8*Math.sin(t*2+phase)
  for(const [s,color] of [[1,foxColor('#005affbb')],[.68,foxColor('#00cfff')],[.35,foxColor('#dfffff')]]){
   c.scale(s,s);c.fillStyle=color;c.beginPath();c.moveTo(0,5)
   c.bezierCurveTo(-22,-2,2,-21,bend,-40)
   c.bezierCurveTo(bend+13,-22,1,-19,11,-22)
   c.quadraticCurveTo(16,-2,0,5);c.fill();c.scale(1/s,1/s)
  }
  c.restore()
 }
 if(foxSkin.dragon){
  const [x,y]=dragonTail((u,v)=>[u,38+v],t,dragonCasts.find(cast=>cast.key==='f'))
  const dx=scale*(x*Math.cos(tilt)-y*Math.sin(tilt)),dy=scale*(x*Math.sin(tilt)+y*Math.cos(tilt))
  p.tips=[{x:p.x+dx,y:p.y+dy,z:0}]
  p.pickupParts.push([dx,dy,15*scale])
 }else for(let k=-4;k<=4;k++){
  const a=k*.51+.06*Math.sin(t+k),length=157+12*Math.cos(t+k)
  function plume(u,w){
   const d=length*u,b=12*u*Math.sin(5*u+t+k)+w*Math.sin(Math.PI*u)**.53
   return [d*Math.sin(a)+b*Math.cos(a),18-d*Math.cos(a)+b*Math.sin(a)]
  }
  fluffyTail(plume,37,k,t)
  if(shockStart!==null){
   const power=fraction(time-shockStart-shockCharge)*fraction((shockStart+shockBlast+.8-time)/.8)
   if(power>0){
    c.save();c.globalCompositeOperation='lighter';c.globalAlpha=power
    c.shadowBlur=52*S;c.shadowColor='#00ffff';c.strokeStyle='#fff';c.lineWidth=36
    c.beginPath()
    for(let j=0;j<=16;j++)c.lineTo(...plume(j/16,0))
    c.stroke()
    blueGlow(...plume(.85,0),330)
    c.restore()
   }
  }
  const [x,y]=plume(1,0)
  const tip={x:p.x+scale*(x*Math.cos(tilt)-y*Math.sin(tilt)),y:p.y+scale*(x*Math.sin(tilt)+y*Math.cos(tilt)),z:0}
  p.tips[k+4]=tip
  p.pickupParts.push([tip.x-p.x,tip.y-p.y,22*scale])
  spiritFire(x,y,2.6,a,k,1.55+.3*Math.sin(t+k))
  flame(x,y,1.4+.25*Math.sin(t+k),k)
  for(let j=0;j<4;j++){
   const u=(time*1.2+j*.25+k+5)%1
   flame(x+18*Math.sin(k+j+u*3),y-85*u,.64*(1-u),j+k)
  }
 }
 c.translate(0,3*Math.sin(t))
 for(const side of [-1,1]){
  c.save();c.scale(side,1)
  if(foxSkin.dragon){
   const lift=12*Math.sin(t)
   polygon([[40,1],[124,-67+lift],[190,-51+lift],[151,-15],[165,24],[118,6],[102,55],[52,31]],foxColor('#142b9e'))
   for(const tip of [[190,-51+lift],[165,24],[102,55]]){
    polygon([[46,0],[124,-67+lift],tip,[117,-55+lift]],foxSkin.accent)
   }
  }
  polygon([[0,-43],[90,-29],[75,2],[112,28],[77,26],[90,66],[42,54],[0,85]],foxSkin.mantle||foxColor('#061442'))
  polygon([[24,9],[70,17],[88,64],[74,82],[33,82],[29,66]],foxSkin.mantle||foxColor('#1545b4'))
  polygon([[31,53],[74,41],[88,64],[74,82],[33,82]],foxColor('#081746'))
  neonLine([[38,56],[64,48],[81,56]],1.5)
  for(let j=0;j<3;j++){
   const x=40+j*16
   polygon([[x-6,68],[x,61],[x+8,68],[x-3,96]],foxColor('#2bcfff'))
   polygon([[x,61],[x+8,68],[x-3,96]],foxColor('#eaffff'))
  }
  polygon([[0,23],[77,-12],[60,26],[29,37],[38,55],[0,76]],foxSkin.mantle||foxColor('#48cfff'))
  if(foxSkin.dragon){
   const bite=time-(p.chewStart??-Infinity)
   const jaw=bite>=0&&bite<.9?10*Math.abs(Math.sin(bite*Math.PI/.3)):0
   dragonFace(polygon,p.focused,jaw)
   spiritFire(76,-96,1.25,.35,side,1.5)
   c.restore()
   continue
  }
  polygon([[17,-37],[72,-104],[61,-13]],foxSkin.mantle||foxColor('#08184c'))
  polygon([[30,-40],[65,-89],[53,-24]],foxColor('#9950ff'))
  polygon([[38,-41],[60,-76],[51,-32]],foxColor('#ff69ce'))
  polygon([[0,-60],[46,-39],[57,-12],[82,-16],[57,13],[71,12],[0,52]],foxSkin.fur||'#102b87')
  polygon([[0,-60],[46,-39],[58,-12],[28,-33],[0,-13]],foxSkin.trim||'#2065c9')
  if(foxSkin.mantle){
   polygon([[0,-58],[38,-39],[20,-41],[31,-24],[0,-37]],foxSkin.fur)
   polygon([[41,-12],[78,-15],[52,-4],[63,-3],[37,9]],foxSkin.trim)
  }
  polygon([[14,-8],[56,-29],[44,-9],[79,-15],[36,18],[0,32]],foxColor('#061136'))
  neonLine([[19,-29],[35,-38],[54,-32]],1.3)
  neonLine([[39,4],[63,-7],[49,6]],1.2)
  polygon([[0,-49],[14,-32],[0,-13]],foxColor('#62ffff'))
  neonLine([[17,-37],[72,-104],[63,-28]],1.8)
  neonLine([[0,-49],[14,-32],[0,-13]],1.6)
  spiritGlow(25,-7,29,.7)
  if(p.focused){
   polygon([[4,-10],[51,-27],[43,-2],[25,6],[10,3]],foxColor('#030923'))
   polygon([[10,-6],[45,-19],[37,-3],[24,2],[14,0]],foxColor('#79ffff'))
   neonLine([[7,-12],[43,-27],[54,-27]],2.6)
  }else{
   c.save();c.translate(25,-7);c.scale(side,1)
   const oval=(x,y,rx,ry,color)=>{
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill()
   }
   oval(0,0,19,20,foxColor('#030923'))
   const iris=c.createLinearGradient(0,-14,0,14)
   iris.addColorStop(0,foxColor('#2552e9'));iris.addColorStop(.65,foxColor('#00ccff'));iris.addColorStop(1,foxColor('#acffff'))
   oval(0,1,16,17,iris)
   oval(0,-1,12,13,foxColor('#060f37'))
   oval(-5,-7,6,6,'#fff')
   oval(7,4,3,3,foxColor('#caffff'))
   oval(-5,10,1.8,1.8,'#fff')
   c.restore()
  }
  polygon([[0,-48],[9,-32],[0,-17]],foxColor('#081349'))
  polygon([[0,-42],[5,-32],[0,-24]],foxColor('#faffff'))
  for(let j=0;j<3;j++)spiritFire(72+j*13,34-j*12,1.35,.6+j*.24,j+side,2.1)
  flame(70,-85,.85,side);flame(83,50,.9,side+3)
  c.restore()
 }
 if(!foxSkin.dragon)drawFoxMuzzle(p)
 c.restore()
 if(p.volley?.until>time)p.volley.targets.forEach((b,i)=>{
  const tip=p.tips[i]
  beam(project(tip.x,tip.y,0),project(b.x,b.y,b.z),foxColor('#087aff'),4)
 })
}
function drawFoxMuzzle(p){
 spiritFire(0,-58,1.75,0,0,1.8)
 const biteAge=time-(p.chewStart??-Infinity)
 const chewing=biteAge>=0&&biteAge<.9
 const chew=chewing?Math.sin(biteAge*Math.PI/.3):0
 const puff=chewing ? 0.6*Math.min(1,biteAge/.1,(.9-biteAge)/.1)+.4*chew**2:0
 c.save();c.scale(1+.16*puff,1+.08*puff)
 c.fillStyle=foxColor('#dcfbff');c.beginPath();c.moveTo(0,11)
 c.bezierCurveTo(23,19,42,10,65,-6)
 c.quadraticCurveTo(64,8,54,15);c.lineTo(63,13)
 c.bezierCurveTo(53,37,24,52,0,52)
 c.bezierCurveTo(-24,52,-53,37,-63,13);c.lineTo(-54,15)
 c.quadraticCurveTo(-64,8,-65,-6)
 c.bezierCurveTo(-42,10,-23,19,0,11);c.fill()
 for(const side of [-1,1]){
  if(chewing){
   c.save();c.scale(side,1);c.translate(40,23);c.scale(puff,puff)
   c.fillStyle=foxColor('#dcfbff');c.beginPath();c.moveTo(-16,-11)
   c.quadraticCurveTo(6,-12,32,-25);c.quadraticCurveTo(33,-14,26,-8)
   c.lineTo(38,-12);c.quadraticCurveTo(37,0,27,5)
   c.lineTo(35,6);c.quadraticCurveTo(30,17,17,18)
   c.lineTo(22,23);c.quadraticCurveTo(5,31,-13,21);c.fill()
   c.fillStyle='#fff';c.beginPath();c.ellipse(1,1,23,17,-.2,0,Math.PI*2);c.fill()
   c.restore()
  }
  if(p.focused){
   polygon([[side*26,18],[side*55,9],[side*43,19],[side*47,18],[side*30,27],[side*35,20]],foxColor('#1267cf'))
  }else{
   c.fillStyle=foxColor('#ff99c9');c.beginPath();c.ellipse(side*40,18,11+3*puff,5+3*puff,-side*.18,0,Math.PI*2);c.fill()
  }
 }
 c.restore()
 c.fillStyle='#fff';c.beginPath();c.ellipse(0,27,24,15,0,0,Math.PI*2);c.fill()
 c.fillStyle=foxColor('#091440');c.beginPath();c.moveTo(0,29)
 c.bezierCurveTo(-6,28,-14,18,0,18)
 c.bezierCurveTo(14,18,6,28,0,29);c.fill()
 c.fillStyle=foxColor('#92edff');c.beginPath();c.ellipse(-2,21,3,1.4,0,0,Math.PI*2);c.fill()
 c.strokeStyle=foxColor('#102455');c.lineWidth=2.4;c.lineCap='round'
 if(chewing){
  c.translate(3*chew,-2*chew**2)
  c.beginPath();c.moveTo(-8,35);c.quadraticCurveTo(0,p.focused?32:42,8,35);c.stroke()
 }else if(p.focused){
  c.beginPath();c.moveTo(-12,38);c.quadraticCurveTo(0,32,12,38);c.stroke()
 }else{
  c.fillStyle=foxColor('#ff78a6');c.beginPath();c.moveTo(-6,37)
  c.bezierCurveTo(-7,51,8,51,6,37);c.closePath();c.fill();c.stroke()
  c.fillStyle=foxColor('#ffcedd');c.beginPath();c.ellipse(-2,42,1.6,2,0,0,Math.PI*2);c.fill()
  c.beginPath();c.moveTo(-12,32);c.bezierCurveTo(-7,40,7,40,12,32);c.stroke()
 }
}
function drawMouthLaser(p,px,py){
 const age=time-p.mouthLaser.start
 const jaw=Math.min(1,age/.18,(.8-age)/.2)
 const size=S*(.8+jaw*.85)
 const vertex=([x,y])=>[px+x*size,py+(y+12)*size]
 animalPanels(p.animal,vertex,jaw)
 if(p.animal.design.shape!=='reptile'&&jaw>0){
  const [x,y]=vertex([0,8])
  c.fillStyle='#101932';c.beginPath();c.ellipse(x,y,10*size,9*size*jaw,0,0,Math.PI*2);c.fill()
 }
 if(p.mouthLaser.target&&age<.6){
  const b=p.mouthLaser.target,mouth=vertex([0,8])
  beam(mouth,project(b.x,b.y,b.z),'#78ff24',13)
  light(mouth[0],mouth[1],8*S,'#dbff75')
 }
}
function drawAcidSplash(){
 const u=(time-acidSplash.start)/.85
 if(u>=1)return
 const [x,y]=project(acidSplash.x,acidSplash.y,0)
 const radius=Math.min(W,H)*(.09+.56*(1-(1-u)**3))
 c.save();c.translate(x,y)
 c.globalAlpha=.85*(1-u)**1.6
 for(const [scale,color] of [[1,foxColor('#064bdf')],[.91,foxColor('#119aff')],[.75,foxColor('#60eeff')]]){
  const rim=[]
  for(let i=0;i<160;i++){
   const a=i*Math.PI/80
   const r=radius*scale*(.56+.09*Math.sin(7*a)+.39*Math.cos(9*a+u)**8)
   rim.push([r*Math.cos(a),r*Math.sin(a)])
  }
  polygon(rim,color)
 }
 for(let j=0;j<44;j++){
  const a=j*2.4,r=radius*(.8+.55*Math.sin(j*17)**2)
  c.save();c.translate(r*Math.cos(a),r*Math.sin(a)+u*u*H*.32);c.rotate(a)
  c.fillStyle=j%2?foxColor('#1f7aff'):foxColor('#5afaff')
  c.beginPath();c.ellipse(0,0,(12+j%17)*S,(4+j%7)*S,0,0,Math.PI*2);c.fill()
  c.restore()
 }
 c.restore()
}
function drawFruit(f){
 const [x,y]=project(f.x,f.y,0)
 c.save();c.translate(x,y);c.scale(S,S)
 if(f.eaten){
  const age=time-f.eaten
  c.globalAlpha=1-age/.8
  write('+'+Number(f.heal.toFixed(2))+' HP',0,-32-age*48,'#8affae',18,'center')
 }else{
  c.translate(0,fruitBob(f))
  sceneRing(0,0,26,'#76ffad',2)
  c.fillStyle='#56351b';c.fillRect(-2,-20,4,12)
  const skin=c.createRadialGradient(-6,-8,1,0,0,19)
  skin.addColorStop(0,'#fff3cc');skin.addColorStop(.4,f.apple?'#ff4546':'#ffc233')
  skin.addColorStop(1,f.apple?'#9c0924':'#ee6200')
  c.fillStyle=skin
  for(const side of [-1,1]){
   c.beginPath();c.ellipse(f.apple?side*5:0,2,f.apple?12:16,15,side*.2,0,Math.PI*2);c.fill()
  }
  c.fillStyle='#81ed55';c.beginPath();c.ellipse(6,-17,9,4,-.5,0,Math.PI*2);c.fill()
  write('+'+fruitHealing+' HP',0,43,'#99ffbc',14,'center')
 }
 c.restore()
}
function drawEncirclement(){
 const age=time-shockStart
 const aim=fraction((age-1.25)/.55)
 for(let i=bots.length-1;i>=0;i--){
  const b=bots[i],{rank,angle,k}=b
  const [x,y,f]=project(b.x,b.y,b.z)
  const radius=Math.hypot(x-W/2,y-H/2)
  c.save()
  c.translate(x,y)
  if(!rank){
   const scale=(k===3?56:24)*S/(b.r*f)
   c.save();c.scale(scale,scale);c.translate(-x,-y)
   if(b.rex)drawRexBoss(b)
   else model(b,true,b.r/32,0,.15)
   c.restore()
  }
  c.rotate(angle);c.scale(S,S)
  if(rank){
   polygon([[-8,0],[7,-6],[4,0],[7,6]],enemy[k])
   polygon([[-6,0],[5,-2],[5,2]],'#fff')
  }
  if(aim>0){
   c.globalAlpha=aim
   const muzzle=rank?7:k===3?52:22
   if(!rank){
    c.strokeStyle='#ff345da8';c.lineWidth=1.6
    c.beginPath();c.moveTo(-muzzle,0);c.lineTo(-radius/S+38,0);c.stroke()
   }
   c.fillStyle='#ffebc2';c.shadowColor='#ff183b';c.shadowBlur=12*S
   c.beginPath();c.arc(-muzzle,0,rank?2:5,0,2*Math.PI);c.fill()
  }
  c.restore()
 }
}
function drawPilots(){
 for(let p of team)if(p.hp>0){
 let [x,y,f]=project(p.x,p.y,450)
 c.strokeStyle=colors[p.i];c.lineWidth=1.5;c.beginPath();c.arc(x,y,15*f,0,7);c.stroke()
 c.fillStyle=colors[p.i];c.fillRect(x-2,y-2,4,4)
 let [px,py]=project(p.x,p.y,0)
 if(Math.hypot(px-x,py-y)<45*S)c.globalAlpha=.52
 p.pickupParts=[]
 if(p.fox)drawFireFox(p)
 else model(p,false,.78,p.bank*.21,.54-(p.lift||0)*.22,p.bank*.58)
 c.globalAlpha=1
 if(shockStart!==null&&p.i===0)drawSpeech(p,px,py,'ok thats it',time-shockStart,shockCharge)
 else if(p.focused)drawSpeech(p,px,py,'its time to lock in',time-p.lockSpeech,2.5)
 if(p.mouthLaser)drawMouthLaser(p,px,py)
 }
}
// Apply the spiral to the captured objects only. Pilots and HUD stay in screen space.
function beginPull(speed){
 const u=fraction((time-holeStart)/pullDuration)
 const scale=Math.max(.001,1-u*u)
 c.save()
 c.translate(W/2,H/2)
 c.rotate(speed*4*u*u)
 c.scale(scale,scale)
 c.translate(-W/2,-H/2)
}
function drawBlackHole(){
 const age=time-holeStart
 const size=S*Math.sqrt(fraction(age/.35)*fraction((holeDuration-age)/.45))
 if(!size)return
 c.save()
 c.translate(W/2,H/2);c.scale(size,size)
 const glow=c.createRadialGradient(0,0,55,0,0,205)
 glow.addColorStop(0,foxColor('#fff0ff'))
 glow.addColorStop(.16,foxColor('#a460ffcc'))
 glow.addColorStop(1,foxColor('#37138600'))
 c.fillStyle=glow;c.fillRect(-205,-205,410,410)
 c.rotate(-.28);c.scale(1,.51)
 for(let i=0;i<44;i++){
  const r=76+i*2.7,a=i*2.4+age*850/r
  c.strokeStyle=[foxColor('#fff5d9'),foxColor('#ff914f'),foxColor('#ae71ff'),foxColor('#58eaff')][i%4]
  c.globalAlpha=1-i/48;c.lineWidth=2+i%4
  c.beginPath();c.arc(0,0,r,a,a+1+i%5*.4);c.stroke()
 }
 c.restore()
 c.save();c.translate(W/2,H/2);c.scale(size,size)
 c.shadowColor=foxColor('#ffab54');c.shadowBlur=16*size
 sceneRing(0,0,65,foxColor('#fff4d2'),6)
 c.fillStyle='#020008';c.beginPath();c.arc(0,0,63,0,Math.PI*2);c.fill()
 c.restore()
}
const fleet=document.createElement('div')
fleet.id='kitsuneFleet'
let showPickerOnHome=true
const skinPicker=document.createElement('dialog')
skinPicker.id='skinPicker'
skinPicker.setAttribute('aria-label','Choose a skin for your next stage')
const skinActions=document.createElement('footer')
const randomSkin=document.createElement('button'),closePicker=document.createElement('button')
randomSkin.textContent='Random'
closePicker.textContent='Done'
randomSkin.onclick=()=>{nextSkin=foxSkins[Math.floor(Math.random()*foxSkins.length)];showSelection();skinPicker.close()}
closePicker.onclick=()=>skinPicker.close()
skinActions.append(randomSkin,closePicker)
skinPicker.append(skinActions)
document.body.append(skinPicker)
function openSkinPicker(){
 if(state!=='home'||skinPicker.open||atlas.open)return
 showPickerOnHome=false
 skinPicker.prepend(fleet)
 showSelection()
 skinPicker.showModal()
}
skinPicker.onclose=()=>{
 if(!skinPicker.open&&state==='home')$('h1').after(fleet)
}
const fleetStatus=document.createElement('b')
fleetStatus.setAttribute('aria-live','polite')
fleet.append(fleetStatus)
const jetPreviews=foxSkins.map(skin=>{
 const button=document.createElement('button')
 button.type='button'
 button.style.setProperty('--accent',skin.accent)
 const canvas=document.createElement('canvas')
 canvas.setAttribute('aria-hidden','true')
 button.append(canvas,skin.name+' '+(skin.dragon?'Dragon':'Kitsune'))
 button.onclick=()=>{
  nextSkin=nextSkin===skin?null:skin
  showSelection()
 }
 fleet.append(button)
 return {button,canvas,ctx:canvas.getContext('2d'),skin}
})
function showSelection(){
 fleetStatus.textContent=nextSkin?'Next stage: '+nextSkin.name+(nextSkin.dragon?' Dragon':' Kitsune'):'Choose a skin for your next stage'
 for(const item of jetPreviews)item.button.setAttribute('aria-pressed',String(nextSkin===item.skin))
}
function drawHomeFleet(t){
 const screen=c,original=foxSkin
 try{
  for(const {canvas,ctx,skin} of jetPreviews){
   const w=canvas.clientWidth,h=canvas.clientHeight
   if(!w||!h)continue
   if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
   c=ctx
   c.clearRect(0,0,w,h)
   foxSkin=skin
   const unit=Math.min(w/226,h/253)
   const y=h*.44+unit*4*Math.sin(t*1.6)
   const camera=(u,v,z)=>{
    const f=unit*900/(900+z)
    return [w/2+u*f,y+v*f,f]
   }
   model({x:0,y:0,z:0,i:0,preview:true},false,1,.12*Math.sin(t),.76+.05*Math.sin(t),0,camera)
  }
 }finally{
  c=screen
  foxSkin=original
 }
}
function draw(t){
 if(state!=='home'&&skinPicker.open)skinPicker.close()
 if(state!=='home'&&fleet.isConnected)fleet.remove()
 const flight=state==='play'||state==='pause'
 const driftX=flight?team.reduce((x,p)=>x+p.x,0)/team.length:0
 const driftY=flight?team.reduce((y,p)=>y+p.y,0)/team.length:0
 c.drawImage(sky,-W*.025-driftX*.03*S,-H*.025-driftY*.03*S,W*1.05,H*1.05)
 for(let [x,y,z] of stars){
 const depth=(z+(flight?time*.18:t*.025))%1
 const f=.7/(1.15-depth)
 const sx=(x-.5)*W-driftX*S*.13,sy=(y-.5)*H-driftY*S*.13
 const px=W/2+sx*f,py=H/2+sy*f
 if(px<0||py<0||px>W||py>H)continue
 c.fillStyle='rgba(210,234,255,'+depth*.83+')'
 c.fillRect(px,py,.65+depth,.65+depth)
 if(flight&&depth>.7){
  c.strokeStyle=c.fillStyle;c.lineWidth=.9;c.beginPath();c.moveTo(px,py)
  c.lineTo(px-sx*f*f*.006,py-sy*f*f*.006);c.stroke()
 }}
 if(state==='cinema'&&sceneTime>=0)return drawScene()
 if(arenaMode())return drawArena()
 if(raceMode()){drawRace();return}
 if(state==='pick')return
 if(state==='home'){
  if(showPickerOnHome)openSkinPicker()
  if(!fleet.isConnected){$('h1').after(fleet);showSelection()}
  return drawHomeFleet(t)
 }
 const pulling=flight&&holeStart!==null
 if(pulling)beginPull(1)
 for(const wreck of wrecks)drawWreck(wreck)
 if(flight&&shockStart!==null)drawEncirclement()
 else for(let b of [...bots].sort((a,b)=>b.z-a.z)){
 if(b.rex)drawRexBoss(b)
 else model(b,true,b.r/32,.2*Math.sin(t+b.phase),.15)
 let [x,y,f]=project(b.x,b.y,b.z)
 if(b.k!==3&&b.max>1){
 c.fillStyle='#151830';c.fillRect(x-b.r*f,y-b.r*f*1.6,2*b.r*f,5)
 c.fillStyle=enemy[b.k]||'#ff4774';c.fillRect(x-b.r*f,y-b.r*f*1.6,2*b.r*f*b.hp/b.max,5)}
 }
 if(flight)drawMeteors()
 if(pulling){
  c.restore()
  beginPull(1.6)
 }else drawPilots()
 for(let a of [...shots,...sparks]){
 let [x,y,f]=project(a.x,a.y,a.z)
 if(a.life){
  const [tx,ty]=project(a.x-a.vx*.045,a.y-a.vy*.045,a.z-a.vz*.045)
  c.save();c.globalAlpha=a.life/a.duration;c.globalCompositeOperation='lighter'
  c.strokeStyle=a.color;c.lineWidth=2*f;c.beginPath();c.moveTo(tx,ty);c.lineTo(x,y);c.stroke()
  c.fillStyle='#fff4db';c.fillRect(x-f,y-f,2*f,2*f)
  c.restore();continue
 }
 if(a.glass){
  c.save();c.translate(x,y);c.scale(f,f);c.rotate(a.vx/370)
  polygon([[0,-28],[10,6],[2,20],[-9,9]],'#84dfffaa')
  polygon([[0,-28],[-9,9],[1,4]],'#f5ffff')
  polygon([[1,4],[10,6],[2,20]],'#428bdb')
  light(1,4,2,'#ffffff')
  c.restore()
  continue
 }
 if(a.weapon==='trident'){
  const [tx,ty]=project(a.target.x,a.target.y,a.target.z)
  c.save();c.translate(x,y);c.rotate(Math.atan2(ty-y,tx-x));c.scale(f,f)
  polygon([[-88,0],[-28,-5],[-28,5]],foxColor('#198aff99'))
  c.shadowBlur=8;c.shadowColor=foxColor('#13bfff')
  c.fillStyle=foxColor('#77eeff');c.fillRect(-35,-2,59,4)
  for(const side of [-1,1]){
   polygon([[1,0],[10,side*15],[28,side*15],[28,side*11],[13,side*11],[7,0]],foxColor('#ffce56'))
  }
  for(const offset of [-13,0,13]){
   polygon([[21,offset-5],[offset?37:45,offset],[21,offset+5],[24,offset]],foxColor('#fff2a8'))
  }
  light(5,0,4,foxColor('#eaffff'))
  c.restore()
  continue
 }
 if(a.weapon==='crystal'){
  c.save();c.translate(x,y);c.scale(f,f)
  c.rotate((1-fraction((time-a.start)/.6))*a.side*.4)
  light(0,0,17,foxColor('#0664ff'))
  polygon([[0,-39],[19,-9],[0,43],[-19,-9]],foxColor('#178bff'))
  polygon([[0,-39],[-19,-9],[0,0],[19,-9]],foxColor('#b0feff'))
  polygon([[0,0],[19,-9],[0,43]],foxColor('#1239d6'))
  polygon([[0,0],[-19,-9],[0,43]],foxColor('#48ddff'))
  c.restore()
  continue
 }
 if(a.weapon==='missile'){
  const [tx,ty]=project(a.target.x,a.target.y,a.target.z)
  c.save();c.translate(x,y);c.rotate(Math.atan2(ty-y,tx-x));c.scale(f,f)
  polygon([[-9,-4],[-32,0],[-9,4]],foxColor('#27aeff'))
  polygon([[-12,-8],[-2,0],[-12,8]],foxColor('#437fff'))
  polygon([[-10,-4],[6,-4],[14,0],[6,4],[-10,4]],foxColor('#e8faff'))
  light(-12,0,3,foxColor('#70eeff'));c.restore()
  continue
 }
 if(a.acid){
  for(let j=5;j>0;j--){
   const [u,v,g]=project(a.x+Math.sin(time*16+j)*j*2,a.y+j*3,a.z-j*15)
   light(u,v,(7-j)*g,foxColor('#178aff'))
  }
  light(x,y,15*f,foxColor('#105aff'));light(x,y,10*f,foxColor('#12cfff'));light(x-4*f,y-4*f,4*f,foxColor('#dcffff'))
  continue
 }
 if(a.p&&!a.life){
 let [u,v]=project(a.x,a.y,a.z+95)
 c.strokeStyle=a.color;c.lineWidth=3*f;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()}
 light(x,y,(a.hit?11:a.life?2:4)*f,a.color)
 if(a.hit)light(x,y,5*f,'white')
 }
 if(state==='play'&&!blast)for(const fruit of fruits)drawFruit(fruit)
 if(state==='cinema')return
 if(acidSplash&&state==='play')drawAcidSplash()
 if(pulling){
  c.restore()
  drawBlackHole()
  drawPilots()
 }
 if(blast)drawBlast()
 if(flight&&shockStart!==null){
  const age=time-shockStart
  c.fillStyle='rgba(0,150,255,'+fraction((age-shockBlast+.42)/.42)*fraction((shockBlast+.8-age)/.8)+')'
  c.fillRect(0,0,W,H)
 }
 if(flight&&!pulling&&dragonCasts.length)drawDragonCasts()
 write(rexPractice?'T-REX / BOSS PRACTICE':label().toUpperCase(),16,30,'white',Math.min(16,W/30))
 write((bots.length+queue.length+(doubleBoss&&queue.includes(3)?1:0))+' HOSTILES',16,51,'#a0badf',12)
 for(const b of bots) if(b.k===3){
  const top=b.side===1?55:16
  c.fillStyle='#151830';c.fillRect(W*.3,top,W*.4,9)
  c.fillStyle=b.rex?'#ff923f':'#ff4774';c.fillRect(W*.3,top,W*.4*b.hp/b.max,9)
  write((b.rex?'T-REX':'ROBOT')+'  '+b.hp.toLocaleString('en-US')+' / '+b.max.toLocaleString('en-US')+' HP',W/2,top+25,'white',Math.min(14,W/65),'center')
 }
 if(bossArrival!==null&&state==='play'&&!blast){
  const remaining=bossArrival-time
  const name=doubleBoss?'ROBOT + T-REX':rexBoss?'T-REX':'ROBOT'
  c.save();c.translate(W/2,H*.36);c.scale(S,S)
  c.fillStyle='#14071eeb';c.fillRect(-355,-60,710,120)
  c.fillStyle=doubleBoss?'#ff396a':'#ffae40'
  for(const y of [-60,56])c.fillRect(-355,y,710,4)
  write(doubleBoss?'DOUBLE BOSS INCOMING':'BOSS INCOMING',0,-5,c.fillStyle,38,'center')
  write(name+'  /  '+Math.ceil(remaining),0,34,'white',24,'center')
  c.restore()
 }
 const meteorLabel=time<meteorReady?'METEORS':(heldRock?'THROW ':'METEORS ')+(meteorLimit-meteorThrows)+'/'+meteorLimit
 if(team[0]?.hp>0){
  write(foxSkin.name.toUpperCase()+(foxSkin.dragon?' DRAGON':' KITSUNE'),16,72,foxSkin.accent,12)
  const p=team[0],items=[['Z',p.fox?'JET FORM':foxSkin.dragon?'DRAGON':'KITSUNE']]
  if(foxSkin.dragon){
   for(const [key,name] of Object.entries(dragonPowers)){
    items.push([key.toUpperCase(),name,key==='g'?holeReady:dragonReady[key]])
   }
  }else{
   items.push(['E','TRIDENTS',p.tridentReady],['X','MISSILES',p.missileReady],
    ['F','CRYSTALS',p.crystalReady],['C','ACID',p.acidReady])
   items.push(['Q','NINE TAILS',p.laserReady])
   items.push(['G','BLACK HOLE',holeReady],['T',meteorLabel,meteorReady])
  }
  items.push(['N','NEON BLAST'],['R','SELF-DESTRUCT'])
  if(p.fox||foxSkin.dragon)items.push(['V',p.focused?'CUTE FACE':'LOCK IN'])
  c.save()
  const scale=Math.min(1,W/600,H/425)
  c.translate(12,H-(count===1&&W>830?10:88))
  c.scale(scale,scale)
  items.forEach(([key,name,ready],i)=>{
   const x=i%2*143,y=-Math.ceil(items.length/2)*25+Math.floor(i/2)*25
   const col=key==='R'?'#ffac87':ready>time?'#9aa9be':'#8ef4ff'
   c.fillStyle='#050d20ce';c.fillRect(x,y,140,23)
   c.fillStyle=col;c.fillRect(x,y,2,23)
   write(key,x+10,y+16,col,13)
   write(name,x+29,y+16,col,12)
   if(ready>time)write(Math.ceil(ready-time)+'s',x+132,y+16,col,12,'right')
  })
  c.restore()
 }
 for(let p of team){
 let w=Math.min(225,W/count-12),x=W/2+(p.i-count/2)*(w+12)+6
 c.fillStyle='#080e26dc';c.fillRect(x,H-81,w,76)
 if(canUseAnimalAttacks(p)){
  const [laser,glass]=attackKeys[p.i]
  write('['+glass.toUpperCase()+'] '+(time<p.glassReady?Math.ceil(p.glassReady-time)+'s':'GLASS SHARDS'),x+6,H-65,'#bbfaff',Math.min(12,w/15))
  write('['+laser.toUpperCase()+'] '+(time<p.mouthLaserReady?Math.ceil(p.mouthLaserReady-time)+'s':'LASER'),x+w-6,H-45,'#caff70',Math.min(12,w/16),'right')
 }
 write('P'+(p.i+1)+' '+Math.ceil(p.hp)+' HP',x+6,H-45,colors[p.i],Math.min(14,w/8))
 write(p.animal.name+' / '+p.cash+' PTS',x+6,H-27,'white',12)
 c.fillStyle='#34395a';c.fillRect(x+6,H-18,w-12,6);c.fillStyle=colors[p.i];c.fillRect(x+6,H-18,(w-12)*p.hp/campaignHealth,6)}
}
let last=0
function frame(ms){
 soundtrack()
 let dt=Math.min(.08,(ms-last)/1000);last=ms
 if(state==='cinema')advanceScene(dt)
 while(!atlas.open&&['play','race','arena'].includes(state)&&dt>0){
  const step=Math.min(.01,dt)
  if(state==='race')raceTick(step)
  else if(state==='arena')arenaTick(step)
  else tick(step)
  dt-=step
 }
 draw(ms/1000)
 requestAnimationFrame(frame)
}
level=progress.last;resize();menu('home');requestAnimationFrame(frame)
