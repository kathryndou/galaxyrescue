'use strict'
const $=s=>document.querySelector(s), canvas=$('canvas'); let c=canvas.getContext('2d')
const colors=['#60ffff','#ff78b7','#ffdf60','#7f96ff'], enemy=['#55fa85','#bc73ff','#ff8738'], damage=[2.2,5.5,11,50], points=[1,20,50,100]
const galaxies=['Orion Drift','Ember Reach','Jade Horizon'], hues=[225,339,172]
const controls=['wasd','arrowup arrowleft arrowdown arrowright','ijkl','-p[]'].map(s=>s.includes(' ')?s.split(' '):[...s])
let W,H,S,sky,count=1,level=0,state,team=[],bots=[],shots=[],sparks=[],queue=[],time=0,spawn=0,keys={},stars=Array.from({length:450},()=>[Math.random(),Math.random(),Math.random()])
const galaxy=()=>Math.floor(level/10), label=()=> (galaxy()+1)+" / "+galaxies[galaxy()]+'  /  STAGE '+(level%10+1)+' OF 10'
const prefixes=['Nova','Vega','Lyra','Solar','Ion','Lunar','Echo','Astral','Polar','Titan']
const suffixes=['Vale','Rift','Halo','Spire','Sea','Crown','Belt','Veil','Gate','Expanse']
const sectors=['','Azure ','Crimson ','Golden ','Silent ','Frozen ','Emerald ','Violet ','Silver ','Eternal ']
const galaxyCount=1000,finalLevel=galaxyCount*10-1
while(galaxies.length<galaxyCount){
 const n=galaxies.length
 galaxies.push(sectors[Math.floor(n/100)]+prefixes[Math.floor(n/10)%10]+' '+suffixes[n%10])
 hues.push(n*137.508%360)
}
const difficulty=()=>Math.min(galaxy(),2)+Math.max(0,Math.min(galaxy(),99)-2)/50+Math.max(0,galaxy()-99)/450
const atlas=$('dialog'), saveKey='galaxy-rescue-v1'
let progress={cleared:Array(galaxyCount).fill(0),pilots:[],last:0},persistent=true
try{
 const data=JSON.parse(localStorage.getItem(saveKey))
 if(Array.isArray(data?.cleared)&&[100,galaxyCount].includes(data.cleared.length)&&Array.isArray(data.pilots)&&Number.isInteger(data.last)&&data.last>=0&&data.last<data.cleared.length*10){
  progress=data
  if(progress.cleared.length===100){
   if(progress.last===999&&progress.cleared.every(n=>n===10))progress.last=1000
   progress.cleared.push(...Array(galaxyCount-100).fill(0))
  }
 }
}catch{persistent=false}
function furthestStage(){
 const i=progress.cleared.findIndex(n=>n!==10)
 return i<0?finalLevel:i*10+progress.cleared[i]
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
for(const pilot of progress.pilots){
 if(!pilot?.animal)continue
 pilot.picks={[Math.floor(progress.last/10)]:pilot.animal}
 delete pilot.animal
}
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
// Bake the sky once per sector and viewport so flight never samples terrain noise.
let skyKey=''
function resize(){
 const key=innerWidth+'x'+innerHeight+'@'+galaxy()
 if(key===skyKey)return
 skyKey=key
 W=canvas.width=innerWidth;H=canvas.height=innerHeight;S=Math.min(W/1040,H/640)
 sky=document.createElement('canvas');sky.width=W;sky.height=H
 const g=sky.getContext('2d'),h=hues[galaxy()]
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
 if(mode==='home')rexPractice=false
 $('#go').hidden=false
 $('#map').hidden=true;state=mode;keys={};$('main').hidden=false;$('#pause').hidden=true
 let home=mode==='home',shop=mode==='shop',dead=mode==='dead',win=mode==='win'
 $('#tag').textContent=home?'✦   1,000 galaxies   /   10,000 stages':label()
 $('h1').innerHTML=home?'GALAXY<br><em>RESCUE</em>':shop?'STAGE <em>CLEAR</em>':dead?'SQUAD<br><em>DOWN</em>':win?'GALAXY<br><em>SAVED</em>':'PAUSED'
 $('#info').innerHTML=home?'Steer your jet to line up shots. Both forms fire bullets automatically. Special attacks recharge in 8 seconds.<br>Dodge incoming fire and destroy each galaxy’s boss.':shop?'All jets repaired. Spend 500 points per upgrade.<br>Gun adds barrels up to five, then increases damage. Defense reduces incoming damage.':win?'Final boss defeated! Explore the galaxy map to revisit any sector.':dead?'Retry with your squad’s points and upgrades from the start of this stage.':'Steer with WASD, arrows, IJKL or - P [ ]. Press Esc to resume.'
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
 button('Galaxy race',startRace)
 const rexButton=button('T Rex',fightRex)
 rexButton.style.cssText='padding:5px 9px;font-size:11px;letter-spacing:1px'
 rexButton.title='Fight the T-Rex immediately without changing campaign progress'
 panel.insertAdjacentHTML('beforeend','<small>Auto throttle · ' + count + ' local / ' + (10-count) + ' bots / Fly through rings to boost</small>')
 button('PvP arena · '+Math.max(2,count)+' players',startArena)
 panel.insertAdjacentHTML('beforeend','<small>Local PvP · Dodge auto-fire and stay inside the shrinking ring</small><small>Local players · PvP requires at least 2</small>')
 for(let i=1;i<=4;i++)button(i,()=>{count=i;menu(mode)},count===i)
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
 if((shop||results)&&localOwner&&p.i===0){
  const unlock=button(progress.tailLaser?'Nine Tails [Q] equipped':'Unlock Nine Tails [Q] · 500',()=>{
   if(progress.tailLaser||p.cash<500)return
   p.cash-=500;progress.tailLaser=true;bank();menu(mode)
  })
  unlock.disabled=progress.tailLaser||p.cash<500
  unlock.style.opacity=unlock.disabled?.6:1
  panel.insertAdjacentHTML('beforeend','<small>Campaign · 9 blue lasers × 250M damage · 8s recharge</small>')
 }
 })
 if(shop||dead||mode==='pause')button('Change animal',()=>chooseAnimals(mode))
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
let checkpoint,blast,acidSplash,rexBoss=false,doubleBoss=false,bossArrival=null
let fruits=[],nextFruit=0
function start(){
 fruits=[];nextFruit=5
 rexBoss=level%10===9&&Math.random()<.5
 doubleBoss=level%10===9&&Math.random()<.2
 bossArrival=null
 blast=acidSplash=null
 if(!rexPractice){progress.last=level;save()}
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
 if(e.target.matches?.('input,select')||atlas.open)return
 const key=e.key.toLowerCase()
 if(state==='cinema'&&key!=='m'){
  if(!e.repeat&&key==='escape')finishScene()
  return
 }
 if(!e.repeat&&key==='q')return fireTails()
 if(state==='play'&&!e.ctrlKey&&!e.altKey&&!e.metaKey){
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
 if(!e.repeat&&key==='z'&&!e.ctrlKey&&!e.metaKey&&localOwner&&state==='play'&&team[0].hp>0){
  const p=team[0]
  p.fox=!p.fox;p.shift=time;p.tips=[];p.pickupParts=[]
  burst(p,'#26baff');swoosh()
  return
 }
 if(!e.repeat&&key==='r'&&!e.ctrlKey&&!e.altKey&&!e.metaKey)return selfDestruct()
 if(!e.repeat&&key==='m')return toggleSound()
 if(!e.repeat&&key==='g')return openMap()
 keys[key]=1
 if(!e.repeat&&key==='escape')pause()
}
onkeyup=e=>delete keys[e.key.toLowerCase()]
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
const campaignHealth=100
const foxFireBoost=1.25
const shotDamage=(b,p)=>localOwner&&p.i===0?250_000_000:(b.k===3?100:1)
function kitsuneSpecial(b,p,volley){
 damageBot(b,p,shotDamage(b,p),volley,true)
}
function damageBot(b,p,amount,volley,special=false){
 if(b.hp<=0)return
 if(special&&localOwner&&p.i===0&&b.k!==3){
  amount=b.hp
 }else{
  // Protected targets share one damage limit across a volley.
  const remaining=volley?.get(b)??b.max/2
  if(remaining<=0)return
  amount=Math.min(amount,remaining)
  volley?.set(b,remaining-amount)
 }
 b.flash=.08
 b.hp=Math.max(0,b.hp-amount)
 if(!b.hp&&b.k===3)rexBoss=b.rex
 if(!b.hp){burst(b,enemy[b.k]||'#fff');p.cash+=points[b.k];p.score+=points[b.k]}
}
const pilotHitRadius=45,rayRadius=85
function hitPilot(p,amount){
 amount*=1.25
 p.hp=Math.max(0,p.hp-amount*(1-p.animal.stats[2]/100)/(1+.25*(p.defense-1)))
 p.flash=.18;burst(p,colors[p.i])
}
function selfDestruct(){
 const p=team[0]
 if(state!=='play'||!localOwner||p.hp<=0||blast)return
 blast={x:p.x,y:p.y,start:time}
 for(const b of bots)kitsuneSpecial(b,p)
 bots=bots.filter(b=>b.hp>0);shots=[]
 for(const pilot of team)if(pilot.hp>0){
  pilot.hp=0
  burst(pilot,colors[pilot.i])
 }
 if(audio&&!progress.muted){
  synth('noise',audio.currentTime,.8,4400,60,.8)
  synth('sine',audio.currentTime,.85,180,32,.6)
 }
}
const attackKeys=[['shift','enter'],['shift','enter'],['8','9'],['=','\\']]
const canUseAnimalAttacks=p=>p.hp>0&&p.animal!==noAnimal&&!(localOwner&&p.i===0)
function fireMouthLaser(p){
 if(time<p.mouthLaserReady)return
 p.mouthLaserReady=time+attackCooldown
 p.mouthLaser={start:time}
}
function updateMouthLaser(p){
 const r=p.mouthLaser,age=time-r.start
 if(age>=.8){p.mouthLaser=null;return}
 if(age<.18||r.target)return
 const distance=b=>Math.hypot(b.x-p.x,b.y-p.y)
 r.target=bots.filter(b=>b.hp>0).sort((a,b)=>distance(a)-distance(b))[0]
 if(r.target)damageBot(r.target,p,45_000_000)
 else r.target={x:p.x,y:p.y-250,z:1600}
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
 if(state!=='play'||!localOwner||p.hp<=0||time<p.acidReady)return
 p.acidReady=time+attackCooldown
 acidSplash={x:p.x,y:p.y,start:time}
 shots.push({p,acid:true,x:p.x,y:p.y,z:0,vx:0,vy:0,vz:1250})
 swoosh()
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
 if(state!=='play'||!localOwner||p.hp<=0||time<p[ready])return
 const targets=bots.filter(b=>b.hp>0)
 if(!targets.length)return
 p[ready]=time+attackCooldown
 const volley=new Map()
 for(let i=0;i<9;i++){
  const origin=p.tips[i]||{x:p.x,y:p.y,z:0}
  shots.push({...origin,origin,p,weapon,volley,side:i-4,target:targets[i%targets.length],start:time})
 }
 swoosh()
}
function flyVolley(s){
 if(s.target.hp<=0)s.target=bots.find(b=>b.hp>0)
 if(!s.target)return false
 const crystal=s.weapon==='crystal',trident=s.weapon==='trident'
 const t=(time-s.start)/(crystal?1.05:trident?.8:.65),b=s.target
 if(t>=1){
  if(crystal||trident)burst({x:b.x+(crystal?s.side*b.r*.15:0),y:b.y,z:b.z},trident?'#ffe187':'#43cfff')
  kitsuneSpecial(b,s.p,s.volley)
  return false
 }
 if(crystal){
  const rise=fraction(t/.55),drop=fraction((t-.62)/.38)**2
  s.x=s.origin.x*(1-rise)+(b.x+s.side*(48*(1-drop)+b.r*.15*drop))*rise
  s.y=s.origin.y*(1-rise)+b.y*rise-310*rise*(1-drop)
  s.z=s.origin.z*(1-rise)+b.z*rise
  return true
 }
 if(trident){
  const fan=Math.sin(Math.PI*t),seek=t*t
  s.x=s.origin.x*(1-seek)+b.x*seek+s.side*48*fan
  s.y=s.origin.y*(1-seek)+b.y*seek+(Math.abs(s.side)*20-125)*fan
  s.z=s.origin.z*(1-seek)+b.z*seek
  return true
 }
 const arc=Math.sin(Math.PI*t)
 s.x=s.origin.x*(1-t)+b.x*t+s.side*36*arc
 s.y=s.origin.y*(1-t)+b.y*t-100*arc
 s.z=s.origin.z*(1-t)+b.z*t
 return true
}
function fireTails(){
 const p=team[0]
 if(state!=='play'||!localOwner||!progress.tailLaser||p.hp<=0||time<p.laserReady)return
 const targets=bots.filter(b=>b.hp>0).sort((a,b)=>a.z-b.z)
 if(!targets.length)return
 p.laserReady=time+attackCooldown
 p.volley={until:time+.45,targets:Array.from({length:9},(_,i)=>targets[i%targets.length])}
 const volley=new Map()
 for(const b of p.volley.targets)kitsuneSpecial(b,p,volley)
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
  if(b.rex){b.bites=0;b.charge=.25}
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
function bossAttack(b,dt){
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
  const hp=3_000_000_000_000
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
   f.heal=Math.min(5,campaignHealth-p.hp)
   p.hp+=f.heal
   f.eaten=time
   if(audio&&!progress.muted)synth('sine',audio.currentTime,.25,530,1100,.35)
  }
  return true
 })
}
function tick(dt){
 time+=dt
 if(blast){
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
 let hp=[550_000_000,1_100_000_000,5_500_000_000][k]
 bots.push({k,hp,max:hp,r:29+k*6,x:0,y:0,z:1700,base:Math.random()*700-350,row:Math.random()*340-170,phase:Math.random()*7,cd:.15,flash:0})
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
  shots.push({p,power:p.fox?power*foxFireBoost:power,volley,x:p.x+(j-(barrels-1)/2)*16,y:p.y,z:0,vx:0,vy:0,vz:1520*(1+p.animal.stats[3]/100),color:colors[p.i]})
 }
 }}
 updateFruit()
 for(let b of bots){
 if(b.hp<=0)continue
 b.flash-=dt;b.z=Math.max(300+b.phase*46,b.z-dt*560)
 b.x=b.base+Math.sin(time*.92+b.phase)*(b.k===3&&!b.side?210:78);b.y=b.row+Math.cos(time*1.2+b.phase)*(b.k===3?75:57)
 tailBurn(b,team[0])
 if(b.hp<=0)continue
 if(b.k===3&&b.z<950)bossAttack(b,dt)
 if(!team.some(p=>p.hp>0))break
 if(!b.rex&&b.z<950&&(b.cd-=dt)<=0){
 let alive=team.filter(p=>p.hp>0),p=alive[Math.floor(Math.random()*alive.length)]
 let t=.98-.09*difficulty()
 b.cd+=[.25,.20,.15,.75][b.k]
 shots.push({x:b.x,y:b.y,z:b.z,vx:(p.x-b.x)/t,vy:(p.y-b.y)/t,vz:-b.z/t,color:'#ff364f',hit:damage[b.k]})
 }}
 shots=shots.filter(s=>{
 if(s.weapon)return flyVolley(s)
 let old=s.z;s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt
 if(s.p){
 for(let b of bots)if(b.hp>0&&old<=b.z+b.r&&s.z>=b.z-b.r&&Math.hypot(s.x-b.x,s.y-b.y)<b.r+11){
 if(s.glass){
  damageBot(b,s.p,5_000_000,s.volley)
  burst(s,'#bbfaff')
 }else if(s.acid){
  burst(b,'#159aff')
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
 if(rexPractice)return menu('rexWin')
 const i=galaxy()
 progress.cleared[i]=Math.max(progress.cleared[i],level%10+1)
 progress.last=Math.min(level+1,finalLevel)
 bank()
 if(level%10!==9)return menu('shop')
 state='cinema';keys={};sceneTime=0
 $('#pause').hidden=$('#map').hidden=true
 swoosh()
}

let sceneTime=0
function finishScene(){
 menu(level===finalLevel?'win':'shop')
}
function advanceScene(dt){
 const before=sceneTime
 sceneTime+=dt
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
 const jump=fraction((t-1.25)/2),h=hues[galaxy()+1]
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
 write(galaxies[galaxy()+1].toUpperCase(),0,-225,'white',34,'center')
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
 if(t<2){
  if(rexBoss)rexHead(0,-68,1.55,fraction(t*2),false)
  else model({x:0,y:-88,z:0,k:3},true,4.6,.05*Math.sin(t*8),.1,0,sceneCamera)
  light(0,-68,31,'#100e2e')
 }else headquarters(t)
 if(t>=.45&&hit<0){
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
// Build each craft from rotated solid panels and draw distant faces first.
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
 const kitsune=localOwner&&!robot&&o.i===0
 if(o.pickupParts){
  for(const point of [[-55,1,-34],[55,1,-34],[0,0,68]]){
   const [x,y]=vertex(point)
   o.pickupParts.push([(x-W/2)/S-o.x,(y-H/2)/S-o.y,7])
  }
 }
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
   const [x,y,f,z]=tail(1,0)
   if(o.pickupParts)o.pickupParts.push([(x-W/2)/S-o.x,(y-H/2)/S-o.y,8])
   if(o.tips)o.tips[k+4]={x:(x-W/2)/f,y:(y-H/2)/f,z}
   light(x,y,1.7*f*scale,'#79e4ff')
   if(o.volley?.until>time){
    const b=o.volley.targets[k+4]
    const end=project(b.x+k*b.r*.12,b.y,b.z)
    beam([x,y],end,'#087aff',4)
    light(end[0],end[1],4*S,'#49cdff')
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
 face([tip,root,ridge],skin?skin.body:kitsune?'#86dfff':'#e5f3ff');face([ridge,root,rear],skin?skin.trim:kitsune?'#092873':'#687eae');face([tip,ridge,rear],accent)
 face([[s*17,1,-27],[s*19,-24,-33],[s*21,0,-4]],accent)
 face([[s*18,-2,-26],[s*31,-2,-17],[s*50,0,-32]],'#24364d')
 face([[s*21,-2,-26],[s*31,-2,-20],[s*43,0,-30]],accent)
 face([[s*18,-6,-28],[s*19,-20,-32],[s*21,-6,-12]],'#22354c')
 box(s*15,3,-17,12,12,35,kitsune?'#092467':'#354872');box(s*15,3,-36,9,7,4,accent)
 let nose=[0,0,68],top=[0,-12,-16],base=[s*12,6,-29]
 face([nose,top,base],skin?(s<0?skin.body:skin.trim):kitsune?(s<0?'#83d6ff':'#123b9e'):(s<0?'#efffff':'#899ec9'))
 face([nose,[0,-15,3],[s*7,-7,-9]],'#164583')
 face([base,top,[0,5,-32]],kitsune?'#081f64':'#354564')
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
   const patch=(pts,color)=>polygon(pts.map(([x,y])=>vertex([s*x,y,-33])),color)
   patch([[4,-18],[19,-37],[16,-9]],'#53caff')
   patch([[8,-17],[17,-31],[13,-11]],'#0a318d')
   patch([[0,-24],[17,-15],[12,-4],[0,4]],s<0?'#a5e7ff':'#58baff')
   patch([[0,-24],[7,-20],[0,-11]],'#1646b7')
   patch([[2,-8],[14,-15],[9,-7]],'#061e60')
   patch([[0,4],[4,0],[0,-2]],'#071943')
  }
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
 if(!robot)for(let s of [-1,1]){
  const [x,y,f]=vertex([15*s,3,-39])
  const thrust=27+7*Math.sin(performance.now()*.032+s)+Math.abs(o.bank||0)*16+(o.effect>0?38:0)
  const [tx,ty]=vertex([15*s,3,-39-thrust])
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
// Paint the skull and mandible once, then rotate both around the jaw joint.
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
 const hide=upper?'M-107 29 Q-107 -29 -86 -53 Q-81 -73 -63 -75 L-49 -79 Q-39 -89 -27 -74 L-16 -66 Q3 -65 18 -57 L49 -51 Q80 -53 91 -40 Q105 -20 93 -6 Q83 2 50 -4 Q15 -10 -9 -5 L-44 4 Q-61 24 -83 20Z':
 'M-81 4 Q-65 -13 -43 2 Q-16 15 24 10 L87 7 Q97 17 82 28 Q51 39 17 32 Q-37 25 -68 37Z'
 const skin=shade(upper?-80:0,upper?109:39,upper?['#c8bc7c','#8c874c','#545f35','#33412f','#161e22']:['#374432','#908257','#b69c70','#403a2e'])
 const shape=path(hide,skin,'#151c18',2)
 g.save();g.clip(shape)
 if(upper){
  for(let i=0;i<9;i++){
   const x=-96+i*22
   path('M'+x+' -85 q-16 27 13 57 q-10 -29 6 -57Z','#20271265')
  }
  oval(-71,-27,24,34,'#29382088',.32)
  oval(24,-32,32,13,'#29322188',.24)
  path('M-90 -24 Q-58 -8 -56 -53 Q-39 -28 -20 -40 Q-33 -13 -64 -7Z','#151f1c88')
  path('M-12 -50 Q15 -47 51 -44 Q15 -41 -12 -50','#d0c286')
 }
 // Irregular pebbled scales, with a sunlit edge on each ridge.
 let seed=7284
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(let j=0;j<4000;j++){
  const x=rand()*216-110,y=upper?rand()*116-86:rand()*44-6,r=.35+rand()*1.65
  oval(x,y,r,r*.7,'#13190e40')
  oval(x,y-.42,r*.86,r*.57,'#d4cd8a39')
 }
 for(let j=0;j<9;j++){
  const x=-85+j*4,y=upper?-50+j*5:12+j*2
  path('M'+x+' '+y+' q9 8 18 6 q-12 5 -18 -6','#1a21184d')
 }
 g.restore()
 const lip=upper?'M-51 2 Q-12 -20 38 -11 Q73 -6 94 -13 L91 -5 Q80 0 40 -5 Q-7 -10 -51 5Z':'M-50 2 Q-7 13 84 4 L87 11 Q0 21 -50 5Z'
 path(lip,'#7d4035','#381f21',.7)
 // Curved, tapered teeth with larger crowns toward the middle of the snout.
 for(let i=0;i<14;i++){
  const x=-39+i*9.35,y=upper?-2-6*Math.sin(i*.23):6+5*Math.sin(i*.22)
  const h=(7+8*Math.sin(i*.21)+rand()*4)*(upper?1:.72)
  g.save();g.translate(x,y);g.scale(1,upper?1:-1)
  path('M-4 0 Q-4 '+h*.6+' -6 '+h+' Q1 '+h*.74+' 4 0Z',shade(0,h,['#856148','#fff4c6','#d5ba88']),'#36231d',.6)
  g.restore()
 }
 if(upper){
  oval(-32,-52,18,13,'#222719',-.32)
  oval(-29,-50,8,6,'#0c1007',-.2)
  oval(-29,-50,5,5,'#ffac22')
  oval(-29,-50,2.1,4.4,'#161406')
  oval(-27,-52,1.4,1.4,'#fffbdc')
  path('M-56 -55 Q-38 -82 -14 -54 Q-30 -63 -56 -55Z',shade(-70,16,['#e9d593','#4d5529']),'#30341b')
  oval(73,-32,11,7,'#a69a60',-.23)
  oval(74,-31,9,5,'#161d16',-.23)
  for(let j=0;j<21;j++)oval(18+rand()*73,-14-rand()*8,1,.7,'#25291c')
 }
 return tile
}
function rexHead(x,y,size,open,flash,facing=1){
 if(!rexArt)rexArt=[paintRexJaw(true),paintRexJaw(false)]
 c.save();c.translate(x,y);c.scale(facing*size,size);c.translate(-52,-10*open)
 const throat=c.createLinearGradient(0,0,90,0)
 throat.addColorStop(0,'#100915');throat.addColorStop(.58,'#521426');throat.addColorStop(1,'#8f3440')
 c.fillStyle=throat;c.beginPath();c.moveTo(0,-4);c.lineTo(98,-6-open*22)
 c.quadraticCurveTo(52,2+open*6,85,13+open*41);c.lineTo(0,9);c.fill()
 c.save();c.rotate(open*.51)
 c.fillStyle='#ac5050';c.beginPath();c.ellipse(67,5-open*7,56,8,.04,0,7);c.fill()
 c.drawImage(rexArt[1],-68,-104,240,160);c.restore()
 c.rotate(-open*.19)
 c.drawImage(rexArt[0],-68,-104,240,160)
 if(flash){c.globalCompositeOperation='lighter';c.globalAlpha=.22;c.drawImage(rexArt[0],-68,-104,240,160)}
 c.restore()
}
function drawRexBoss(b){
 const [x,y,f]=project(b.x,b.y,b.z),a=b.bite
 const facing=b.side?-b.side:1,base=f*(b.side?3.05:4.1)
 if(!a){
  const open=b.rays?fraction((time-b.fireAt+1.2)*2):.09+.04*Math.sin(time*4)
  rexHead(x,y,base,open,b.flash>0,facing)
  if(b.rays){
   const mouth=[x+facing*base*12,y+base*3]
   light(...mouth,f*40*open,'#66ff5e')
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
 const size=base*(1-lunge)+S*5*lunge
 rexHead(x+(tx-x)*lunge,y+(ty-y)*lunge,size,open,b.flash>0,facing)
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
function drawBlast(){
 const [x,y]=project(blast.x,blast.y,0)
 const u=Math.min(1,(time-blast.start)/.9)
 const radius=1+Math.hypot(W,H)*(1-(1-u)**2)
 c.save()
 c.globalCompositeOperation='lighter'
 c.globalAlpha=(1-u)**2
 const glow=c.createRadialGradient(x,y,0,x,y,radius)
 glow.addColorStop(0,'#efffff');glow.addColorStop(.25,'#36baff')
 glow.addColorStop(.87,'#1328a0');glow.addColorStop(1,'#008aff00')
 c.fillStyle=glow;c.fillRect(0,0,W,H)
 for(const scale of [1,.65,.35]){
  c.beginPath();c.arc(x,y,radius*scale,0,Math.PI*2)
  c.lineWidth=8*S;c.strokeStyle='#80efff';c.stroke()
 }
 c.restore()
}
function drawFireFox(p){
 const [cx,cy]=project(p.x,p.y,0)
 const age=time-p.shift,t=time*4,tilt=p.bank*.12
 const scale=.45+.55*Math.min(1,age*5)+.2*Math.sin(Math.min(1,age*3)*Math.PI)
 c.save();c.translate(cx,cy);c.scale(S*scale,S*scale);c.rotate(tilt)
 const halo=c.createRadialGradient(0,-20,10,0,-20,210)
 halo.addColorStop(0,'#008aff99');halo.addColorStop(1,'#005aff00')
 c.fillStyle=halo;c.fillRect(-215,-235,430,430)
 function flame(x,y,size,phase){
  c.save();c.translate(x,y);c.scale(size,size)
  const bend=8*Math.sin(t*2+phase)
  for(const [s,color] of [[1,'#005affbb'],[.68,'#00cfff'],[.35,'#dfffff']]){
   c.scale(s,s);c.fillStyle=color;c.beginPath();c.moveTo(0,5)
   c.bezierCurveTo(-22,-2,2,-21,bend,-40)
   c.bezierCurveTo(bend+13,-22,1,-19,11,-22)
   c.quadraticCurveTo(16,-2,0,5);c.fill();c.scale(1/s,1/s)
  }
  c.restore()
 }
 for(let k=-4;k<=4;k++){
  const a=k*.51+.06*Math.sin(t+k),length=157+12*Math.cos(t+k)
  function plume(u,w){
   const d=length*u,b=12*u*Math.sin(5*u+t+k)+w*Math.sin(Math.PI*u)**.72
   return [d*Math.sin(a)+b*Math.cos(a),18-d*Math.cos(a)+b*Math.sin(a)]
  }
  for(const [width,col] of [[32,'#00caff'],[29,'#092173'],[22,'#1558df'],[12,'#27bcff'],[5,'#bfffff']]){
   const edge=[]
   for(let j=0;j<=16;j++)edge.push(plume(j/16,width))
   for(let j=15;j>0;j--)edge.push(plume(j/16,-width))
   polygon(edge,col)
  }
  const [x,y]=plume(1,0)
  const tip={x:p.x+scale*(x*Math.cos(tilt)-y*Math.sin(tilt)),y:p.y+scale*(x*Math.sin(tilt)+y*Math.cos(tilt)),z:0}
  p.tips[k+4]=tip
  p.pickupParts.push([tip.x-p.x,tip.y-p.y,22*scale])
  flame(x,y,1.4+.25*Math.sin(t+k),k)
  for(let j=0;j<4;j++){
   const u=(time*1.2+j*.25+k+5)%1
   flame(x+18*Math.sin(k+j+u*3),y-85*u,.64*(1-u),j+k)
  }
 }
 c.translate(0,3*Math.sin(t))
 for(const side of [-1,1]){
  c.save();c.scale(side,1)
  polygon([[0,-43],[90,-29],[75,2],[112,28],[77,26],[90,66],[42,54],[0,85]],'#061442')
  polygon([[24,9],[70,17],[88,64],[74,82],[33,82],[29,66]],'#1545b4')
  for(let j=0;j<3;j++)polygon([[37+j*15,68],[49+j*15,68],[44+j*15,89]],'#aafaff')
  polygon([[0,23],[77,-12],[60,26],[29,37],[38,55],[0,76]],'#48cfff')
  polygon([[17,-37],[72,-104],[61,-13]],'#08184c')
  polygon([[30,-40],[65,-89],[53,-24]],'#23c7ff')
  polygon([[0,-60],[46,-39],[57,-12],[82,-16],[57,13],[71,12],[0,52]],'#102b87')
  polygon([[0,14],[37,3],[65,-6],[40,23],[0,52]],'#c6faff')
  polygon([[5,-9],[48,-24],[29,-1],[12,5]],'#040b29')
  polygon([[10,-8],[40,-18],[27,-5],[15,-2]],'#52ffff')
  polygon([[0,-49],[14,-32],[0,-13]],'#62ffff')
  flame(70,-85,.85,side);flame(83,50,.9,side+3)
  c.restore()
 }
 polygon([[-13,21],[13,21],[0,34]],'#030921')
 c.restore()
 if(p.volley?.until>time)p.volley.targets.forEach((b,i)=>{
  const tip=p.tips[i]
  beam(project(tip.x,tip.y,0),project(b.x+(i-4)*b.r*.12,b.y,b.z),'#087aff',4)
 })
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
 for(const [scale,color] of [[1,'#064bdf'],[.91,'#119aff'],[.75,'#60eeff']]){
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
  c.fillStyle=j%2?'#1f7aff':'#5afaff'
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
  write('+5 HP',0,43,'#99ffbc',14,'center')
 }
 c.restore()
}
function draw(t){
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
 if(state==='cinema')return drawScene()
 if(arenaMode())return drawArena()
 if(raceMode()){drawRace();return}
 if(state==='pick')return
 if(state==='home'){
 model({x:W*.21/S,y:H*.08/S,z:0,i:0},false,3.6,.65,.6+.08*Math.sin(t),-.38)
 return}
 for(let b of [...bots].sort((a,b)=>b.z-a.z)){
 if(b.rex)drawRexBoss(b)
 else model(b,true,b.r/32,.2*Math.sin(t+b.phase),.15)
 let [x,y,f]=project(b.x,b.y,b.z)
 if(b.k!==3&&b.max>1){
 c.fillStyle='#151830';c.fillRect(x-b.r*f,y-b.r*f*1.6,2*b.r*f,5)
 c.fillStyle=enemy[b.k]||'#ff4774';c.fillRect(x-b.r*f,y-b.r*f*1.6,2*b.r*f*b.hp/b.max,5)}
 }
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
 if(p.mouthLaser)drawMouthLaser(p,px,py)
 }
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
  polygon([[-88,0],[-28,-5],[-28,5]],'#198aff99')
  c.shadowBlur=8;c.shadowColor='#13bfff'
  c.fillStyle='#77eeff';c.fillRect(-35,-2,59,4)
  for(const side of [-1,1]){
   polygon([[1,0],[10,side*15],[28,side*15],[28,side*11],[13,side*11],[7,0]],'#ffce56')
  }
  for(const offset of [-13,0,13]){
   polygon([[21,offset-5],[offset?37:45,offset],[21,offset+5],[24,offset]],'#fff2a8')
  }
  light(5,0,4,'#eaffff')
  c.restore()
  continue
 }
 if(a.weapon==='crystal'){
  c.save();c.translate(x,y);c.scale(f,f)
  c.rotate((1-fraction((time-a.start)/.6))*a.side*.4)
  light(0,0,17,'#0664ff')
  polygon([[0,-39],[19,-9],[0,43],[-19,-9]],'#178bff')
  polygon([[0,-39],[-19,-9],[0,0],[19,-9]],'#b0feff')
  polygon([[0,0],[19,-9],[0,43]],'#1239d6')
  polygon([[0,0],[-19,-9],[0,43]],'#48ddff')
  c.restore()
  continue
 }
 if(a.weapon==='missile'){
  const [tx,ty]=project(a.target.x,a.target.y,a.target.z)
  c.save();c.translate(x,y);c.rotate(Math.atan2(ty-y,tx-x));c.scale(f,f)
  polygon([[-9,-4],[-32,0],[-9,4]],'#27aeff')
  polygon([[-12,-8],[-2,0],[-12,8]],'#437fff')
  polygon([[-10,-4],[6,-4],[14,0],[6,4],[-10,4]],'#e8faff')
  light(-12,0,3,'#70eeff');c.restore()
  continue
 }
 if(a.acid){
  for(let j=5;j>0;j--){
   const [u,v,g]=project(a.x+Math.sin(time*16+j)*j*2,a.y+j*3,a.z-j*15)
   light(u,v,(7-j)*g,'#178aff')
  }
  light(x,y,15*f,'#105aff');light(x,y,10*f,'#12cfff');light(x-4*f,y-4*f,4*f,'#dcffff')
  continue
 }
 if(a.p&&!a.life){
 let [u,v]=project(a.x,a.y,a.z+95)
 c.strokeStyle=a.color;c.lineWidth=3*f;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()}
 light(x,y,(a.hit?11:a.life?2:4)*f,a.color)
 if(a.hit)light(x,y,5*f,'white')
 }
 if(state==='play'&&!blast)for(const fruit of fruits)drawFruit(fruit)
 if(acidSplash&&state==='play')drawAcidSplash()
 if(blast)drawBlast()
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
 if(localOwner&&team[0]?.hp>0){
  const p=team[0],items=[['Z',p.fox?'JET FORM':'KITSUNE'],['E','TRIDENTS',p.tridentReady],
   ['X','MISSILES',p.missileReady],['F','CRYSTALS',p.crystalReady],['C','ACID',p.acidReady]]
  if(progress.tailLaser)items.push(['Q','NINE TAILS',p.laserReady])
  items.push(['R','SELF-DESTRUCT'])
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















