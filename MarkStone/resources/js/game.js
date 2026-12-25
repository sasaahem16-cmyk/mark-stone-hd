"use strict";
/* Mark Stone HD — 20 missions, English edition
   First-person stealth/shooter. Semi-realistic optimized for weak GPUs.
   Systems here are the foundation for missions 2-20. */
const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const dist2D=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

// ---------- save / settings ----------
const SAVE_KEY='markstone_save_v1';
let save={unlocked:1,done:{},settings:{quality:null,sens:1,vol:0.8,showFps:false}};
try{const s=JSON.parse(localStorage.getItem(SAVE_KEY));if(s&&s.settings)save=s;}catch(e){}
// strict sequential lock: unlocked can never exceed 1 + consecutive completed missions
(function(){save.done=save.done||{};let n=0;while(save.done[n])n++;
 save.unlocked=clamp(Math.min(save.unlocked||1,n+1),1,20);})();
const MISSION_DESC=['Escape the cell and drive the APC out of the secret base','Cross the mountain forest and activate the comms station',
 'Slip between the port containers and photograph the weapons shipment','Clear the coastal warehouse and find the ledger',
 'Enter Ivan Kroll\'s villa and copy the deal files','Destroy the secret desert airfield and stop the planes',
 'Stop the truck convoy in the valley and search its cargo','Free the besieged village and its hostages from Damian\'s men',
 'Descend into the smuggling tunnel and destroy the cargo carts','Fight across Damian\'s train and detach the weapons car',
 'Repel the hit squad at the hotel and take the vault key','Infiltrate the bank and open the vault unseen',
 'Restart the comms tower transmitter and defend it','Protect Sarah in the newspaper building while she copies the files',
 'Plant explosives in the weapons factory and escape before the blast','Watch the arms dealers\' island meeting and photograph the leaders',
 'Disable Damian\'s ship at the military port','Storm the main base and free the prisoners',
 'Save the network files from the burning complex','The final confrontation with Damian Ross at dawn'];
function persist(){try{localStorage.setItem(SAVE_KEY,JSON.stringify(save));}catch(e){}}
const MISSIONS=['The Secret Base Cell','The Mountain Road','Midnight Port','The Coastal Warehouse','Ivan Kroll\'s House',
 'Desert Airfield','The Truck Convoy','Village Under Siege','The Smuggling Tunnel','Damian\'s Train','Hotel Trap','The Bank Vault',
 'Comms Tower','Protect Sarah','Weapons Factory','Island Meeting','Military Port','The Main Base',
 'Heart of the Network','The Final Confrontation'];

// ---------- renderer / scene ----------
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.22;
if('useLegacyLights' in renderer)renderer.useLegacyLights=false;
const MAX_ANISO=renderer.capabilities.getMaxAnisotropy?renderer.capabilities.getMaxAnisotropy():4;
document.body.appendChild(renderer.domElement);
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x0b1220);
scene.fog=new THREE.Fog(0x0b1220,26,95);
const camera=new THREE.PerspectiveCamera(72,1,0.08,220);
scene.add(camera);
const hemi=new THREE.HemisphereLight(0xa8c4e8,0x3a342a,1.15);scene.add(new THREE.AmbientLight(0x5a6f92,0.85));scene.add(hemi);
const fillLight=new THREE.DirectionalLight(0xffd9a0,0.35);fillLight.position.set(40,26,30);scene.add(fillLight);
const rimLight=new THREE.DirectionalLight(0x7fb2ff,0.5);rimLight.position.set(-45,30,-40);scene.add(rimLight);
const moon=new THREE.DirectionalLight(0xbdd3f2,0.85);
moon.position.set(-30,42,18);moon.castShadow=true;
moon.shadow.mapSize.set(2048,2048);moon.shadow.radius=3;moon.shadow.bias=-0.0003;moon.shadow.normalBias=0.02;
Object.assign(moon.shadow.camera,{left:-42,right:42,top:42,bottom:-42,near:5,far:110});
scene.add(moon);scene.add(moon.target);
const rim=new THREE.DirectionalLight(0xffe0b3,0.35);rim.position.set(34,20,-28);scene.add(rim);
function resize(){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();}
addEventListener('resize',resize);
const QUALITY=[{name:'Low',pr:1,shadow:false,hd:false,expo:1.14,fogFar:95,env:0.4},{name:'Medium',pr:1.2,shadow:true,hd:true,expo:1.2,fogFar:120,env:0.85},{name:'High',pr:1.6,shadow:true,hd:true,expo:1.26,fogFar:150,env:1.15}];
let dynPR=1; // adaptive resolution factor, tuned in tick() to avoid lag/hangs
const HD=(typeof HD_MANIFEST!=='undefined')?HD_MANIFEST:{models:{},audio:{},voice:{},textures:{}};
const hdOn=()=>QUALITY[quality].hd&&Object.keys(HD.models).length>0;
function gpuName(){try{const gl=renderer.getContext();const e=gl.getExtension('WEBGL_debug_renderer_info');
 return e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):'';}catch(_){return '';}}
const isWeakGPU=/Quadro K620|GT 730|GT 710|Intel.*HD|UHD Graphics 6/i.test(gpuName());
let quality=save.settings.quality!==null?save.settings.quality:(isWeakGPU?0:1);
function setQuality(i){const prev=quality;quality=clamp(i,0,2);const q=QUALITY[quality];
 dynPR=1;renderer.setPixelRatio(Math.min(devicePixelRatio||1,q.pr));
 renderer.shadowMap.enabled=q.shadow;moon.castShadow=q.shadow;
 moon.shadow.mapSize.set(quality===2?2048:1024,quality===2?2048:1024);
 renderer.toneMappingExposure=q.expo;scene.fog.far=q.fogFar;
 scene.traverse(o=>{if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>{
  if('envMapIntensity' in m)m.envMapIntensity=q.env;});});
 if(moon.shadow.map){moon.shadow.map.dispose();moon.shadow.map=null;}
 if(prev!==quality){for(const k in modelCache)delete modelCache[k];
  for(const k in charTemplates)delete charTemplates[k];guardTpls=[];guardTplQuality=-1;
  if(typeof toast==='function'&&G.mode!=='loading')toast(quality===0?'Low quality: lightweight models':'Quality '+q.name+': HD models and textures from the next mission');}
 scene.traverse(o=>{if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.needsUpdate=true);});
 $('set-quality').value=String(quality);save.settings.quality=quality;persist();resize();
 if(typeof refreshMenu==='function'&&G.mode==='menu')refreshMenu();}

// ---------- audio: files if embedded, synth fallback ----------
let AC=null,masterGain=null,sfxGain=null,musicGain=null,ambGain=null;const audioBuffers={};
const HD_SFX=['sfx_pistol_silenced','sfx_pistol','sfx_rifle','sfx_rifle_guard','sfx_sniper','sfx_shotgun',
 'sfx_reload_clip','sfx_reload_bullet','sfx_dry_click','sfx_alarm_loop','sfx_siren_loop','sfx_camera_beep',
 'sfx_camera_alert','sfx_apc_start','sfx_apc_drive_loop','sfx_engine_idle_loop','sfx_gate_metal',
 'sfx_lock_open','sfx_keys','sfx_cell_door_open','sfx_body_hit','sfx_body_fall','sfx_explosion_small',
 'music_alert','sfx_step_concrete_1','sfx_step_concrete_2','sfx_step_run_1','sfx_step_run_2'];
function audioInit(){if(AC)return;try{AC=new (window.AudioContext||window.webkitAudioContext)();
 masterGain=AC.createGain();masterGain.gain.value=save.settings.vol;masterGain.connect(AC.destination);
 sfxGain=AC.createGain();sfxGain.gain.value=1;sfxGain.connect(masterGain);
 musicGain=AC.createGain();musicGain.gain.value=0.55;musicGain.connect(masterGain);
 ambGain=AC.createGain();ambGain.gain.value=0.8;ambGain.connect(masterGain);
 const comp=AC.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=5;
 masterGain.disconnect();masterGain.connect(comp);comp.connect(AC.destination);
 for(const name in AUDIO_DATA){const bin=atob(AUDIO_DATA[name]);const buf=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)buf[i]=bin.charCodeAt(i);
  AC.decodeAudioData(buf.buffer.slice(0)).then(b=>audioBuffers[name]=b).catch(()=>{});}
 for(const n of HD_SFX)loadHDAudio(n);startAmbience();
 if(typeof G!=='undefined'&&G.alarm){setMusicState('alarm');setAlarmSound(true);}
 else if(typeof chapterAudio==='function'&&typeof G!=='undefined')chapterAudio(G.mission,(currentDef()||{}).theme||'base');
 }catch(e){}}
function playFile(name,vol=1,rate=1){if(!AC)return false;
 if(!audioBuffers[name]){if(HD.audio[name])loadHDAudio(name);return false;}
 const s=AC.createBufferSource();s.buffer=audioBuffers[name];s.playbackRate.value=rate;
 const g=AC.createGain();g.gain.value=vol;s.connect(g);g.connect(sfxGain||masterGain);s.start();return true;}
function playAt(name,pos,vol=1,rate=1){ // distance-attenuated one-shot
 const d=pos?dist2D(pos,player.pos):0;const v=vol*clamp(1-d/46,0.08,1);
 return playFile(name,v,rate);}
function noiseBurst(dur,freq,vol,type='lowpass'){if(!AC)return;
 const n=AC.createBufferSource();const b=AC.createBuffer(1,AC.sampleRate*dur,AC.sampleRate);
 const d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(1-i/d.length);
 n.buffer=b;const f=AC.createBiquadFilter();f.type=type;f.frequency.value=freq;
 const g=AC.createGain();g.gain.value=vol;n.connect(f);f.connect(g);g.connect(masterGain);n.start();}
function tone(freq,dur,vol,type='sine',slideTo){if(!AC)return;
 const o=AC.createOscillator();o.type=type;o.frequency.value=freq;
 if(slideTo)o.frequency.exponentialRampToValueAtTime(slideTo,AC.currentTime+dur);
 const g=AC.createGain();g.gain.setValueAtTime(vol,AC.currentTime);
 g.gain.exponentialRampToValueAtTime(0.001,AC.currentTime+dur);
 o.connect(g);g.connect(masterGain);o.start();o.stop(AC.currentTime+dur);}
const SFX={
 shootPistol(){if(!playFile('sfx_pistol_silenced',0.95)&&!playFile('pistol_silenced',0.9)){noiseBurst(0.09,900,0.5);tone(180,0.07,0.25,'triangle',60);}},
 shootRifle(){if(!playFile('sfx_rifle',0.95)&&!playFile('rifle',0.95)){noiseBurst(0.16,2400,0.85);tone(120,0.14,0.5,'sawtooth',45);}},
 shootGuard(pos){if(!playAt('sfx_rifle_guard',pos,0.8,0.96+Math.random()*0.08)&&!playAt('rifle',pos,0.55,0.92))noiseBurst(0.14,2000,0.45);},
 shootSniper(){if(!playFile('sfx_sniper',1)&&!playFile('rifle',1,0.8)){noiseBurst(0.3,1600,1);tone(90,0.25,0.6,'sawtooth',40);}},
 shootShotgun(){if(!playFile('sfx_shotgun',1)&&!playFile('rifle',1,0.7)){noiseBurst(0.25,1100,1);tone(80,0.2,0.6,'sawtooth',38);}},
 reload(){if(!playFile('sfx_reload_clip',0.85)&&!playFile('reload',0.8)){tone(700,0.05,0.2,'square');
   setTimeout(()=>tone(500,0.05,0.2,'square'),160);setTimeout(()=>tone(900,0.06,0.25,'square'),420);}
  setTimeout(()=>playFile('sfx_reload_bullet',0.5),380);},
 dry(){if(!playFile('sfx_dry_click',0.75)&&!playFile('dry',0.7))tone(1200,0.04,0.18,'square');},
 step(run){const n=run?'sfx_step_run_'+(1+Math.floor(Math.random()*2))
   :'sfx_step_concrete_'+(1+Math.floor(Math.random()*2));
  if(!playFile(n,run?0.42:0.26,0.94+Math.random()*0.12)&&
     !playFile(run?'step_run':'step',run?0.5:0.32,0.94+Math.random()*0.12))
   noiseBurst(0.05,420,run?0.2:0.1);},
 melee(){if(!playFile('sfx_body_hit',0.9)&&!playFile('melee',0.9)){noiseBurst(0.12,500,0.6);tone(90,0.16,0.5,'sine',50);}},
 bodyFall(pos){playAt('sfx_body_fall',pos,0.7);},
 hurt(){if(!playFile('sfx_body_hit',0.55)&&!playFile('hurt',0.8))tone(220,0.18,0.35,'sawtooth',140);},
 door(){if(!playFile('sfx_cell_door_open',0.85)&&!playFile('door_metal',0.85)){noiseBurst(0.35,700,0.3,'bandpass');tone(140,0.3,0.2,'triangle',90);}},
 lock(){if(!playFile('sfx_lock_open',0.85)&&!playFile('sfx_keys',0.7)&&!playFile('lock',0.8)){
   tone(1500,0.05,0.2,'square');setTimeout(()=>tone(1100,0.05,0.2,'square'),120);}},
 alarmBeep(){if(!playFile('alarm',0.7))tone(880,0.35,0.22,'square');},
 cameraBeep(){playFile('sfx_camera_beep',0.5);},
 cameraAlert(){if(!playFile('sfx_camera_alert',0.9))SFX.alarmBeep();},
 explosion(pos){if(!playAt('sfx_explosion_small',pos,1))noiseBurst(0.5,300,0.9);},
 pickup(){if(!playFile('pickup',0.8)){tone(660,0.08,0.2,'sine');setTimeout(()=>tone(990,0.1,0.2,'sine'),80);}},
 engine(){if(!playFile('sfx_apc_start',0.95)&&!playFile('engine_start',0.9)){tone(70,0.7,0.5,'sawtooth',45);noiseBurst(0.5,300,0.3);}},
 gate(){if(!playFile('sfx_gate_metal',0.9)&&!playFile('gate',0.85))noiseBurst(0.8,350,0.35,'bandpass');},
 checkpoint(){tone(523,0.14,0.22,'sine');setTimeout(()=>tone(784,0.2,0.22,'sine'),140);}
};
let ambienceOn=false,musicSrc=null,musicGainNode=null,ambSrc=null,curMusic='',curAmb='';
let musicState='stealth',chapterMusic='',alertMusicSrc=null,alertGainNode=null;
async function loadHDAudio(name){if(audioBuffers[name]||!HD.audio[name])return audioBuffers[name];
 try{const r=await fetch('hd/audio/'+HD.audio[name]);if(!r.ok)return null;
  const b=await r.arrayBuffer();audioBuffers[name]=await AC.decodeAudioData(b);
  return audioBuffers[name];}catch(e){return null;}}
async function playHDLoop(name,vol,isMusic){if(!AC)return;const buf=await loadHDAudio(name);if(!buf)return;
 const src=AC.createBufferSource();src.buffer=buf;src.loop=true;
 const g=AC.createGain();g.gain.value=0;g.gain.linearRampToValueAtTime(vol,AC.currentTime+1.6);
 src.connect(g);g.connect(isMusic?(musicGain||masterGain):(ambGain||masterGain));src.start();
 if(isMusic){if(musicSrc){const old=musicSrc,og=musicGainNode;
    if(og)og.gain.linearRampToValueAtTime(0,AC.currentTime+1.2);
    setTimeout(()=>{try{old.stop()}catch(e){}},1400);}
   musicSrc=src;musicGainNode=g;curMusic=name;}
 else{if(ambSrc)try{ambSrc.stop()}catch(e){} ambSrc=src;curAmb=name;}}
async function ensureAlertMusic(){if(!AC||alertMusicSrc)return;
 const buf=await loadHDAudio('music_alert');if(!buf)return;
 alertMusicSrc=AC.createBufferSource();alertMusicSrc.buffer=buf;alertMusicSrc.loop=true;
 alertGainNode=AC.createGain();alertGainNode.gain.value=0;
 alertMusicSrc.connect(alertGainNode);alertGainNode.connect(musicGain||masterGain);
 alertMusicSrc.start();}
function setMusicState(state){if(!AC||musicState===state)return;musicState=state;
 ensureAlertMusic();
 const t=AC.currentTime;
 const alertVol=state==='combat'?0.85:state==='alarm'?0.6:0;
 const baseVol=state==='cutscene'?0.5:state==='combat'?0.12:0.34;
 if(alertGainNode)alertGainNode.gain.linearRampToValueAtTime(alertVol,t+1.1);
 if(musicGainNode)musicGainNode.gain.linearRampToValueAtTime(baseVol,t+1.1);}
async function chapterAudio(missionIdx,theme){if(!AC)return;
 const ch='music_ch'+(Math.floor(missionIdx/5)+1);chapterMusic=ch;
 if(HD.audio[ch]&&curMusic!==ch)playHDLoop(ch,0.34,true);
 ensureAlertMusic();setMusicState('stealth');musicState='stealth';
 const amb='amb_'+theme;
 if(HD.audio[amb]&&curAmb!==amb)playHDLoop(amb,0.4,false);}
let voiceSrc=null;
async function preloadVoice(missionIdx){if(!AC)return;
 for(const kind of ['intro','outro'])for(let i=0;i<8;i++){
  const name='m'+String(missionIdx+1).padStart(2,'0')+'_'+kind+'_'+i;
  if(HD.voice[name]&&!audioBuffers['v_'+name]){
   try{const r=await fetch('hd/voice/'+HD.voice[name]);if(!r.ok)continue;
    audioBuffers['v_'+name]=await AC.decodeAudioData(await r.arrayBuffer());}catch(e){}}}}
function playVoice(missionIdx,kind,i){if(!AC)return 0;
 const name='v_m'+String(missionIdx+1).padStart(2,'0')+'_'+kind+'_'+i;
 const buf=audioBuffers[name];if(!buf)return 0;
 if(voiceSrc)try{voiceSrc.stop()}catch(e){}
 voiceSrc=AC.createBufferSource();voiceSrc.buffer=buf;
 const g=AC.createGain();g.gain.value=1;voiceSrc.connect(g);g.connect(masterGain);
 voiceSrc.start();return buf.duration;}
function startAmbience(){if(!AC||ambienceOn)return;ambienceOn=true;
 if(audioBuffers['music_tension']){const ms=AC.createBufferSource();ms.buffer=audioBuffers['music_tension'];
  ms.loop=true;const mg=AC.createGain();mg.gain.value=0.16;ms.connect(mg);mg.connect(masterGain);ms.start();}
 if(audioBuffers['ambience_night']){const s=AC.createBufferSource();s.buffer=audioBuffers['ambience_night'];
  s.loop=true;const g=AC.createGain();g.gain.value=0.35;s.connect(g);g.connect(masterGain);s.start();return;}
 // procedural night wind
 const n=AC.createBufferSource();const b=AC.createBuffer(1,AC.sampleRate*3,AC.sampleRate);
 const d=b.getChannelData(0);let v=0;for(let i=0;i<d.length;i++){v=v*0.98+(Math.random()*2-1)*0.02;d[i]=v*8;}
 n.buffer=b;n.loop=true;const f=AC.createBiquadFilter();f.type='lowpass';f.frequency.value=320;
 const g=AC.createGain();g.gain.value=0.16;const lfo=AC.createOscillator();lfo.frequency.value=0.07;
 const lg=AC.createGain();lg.gain.value=0.07;lfo.connect(lg);lg.connect(g.gain);
 n.connect(f);f.connect(g);g.connect(masterGain);n.start();lfo.start();}
let alarmTimer=null,alarmSrc=null,alarmGainNode=null;
async function setAlarmSound(on){if(on&&!alarmSrc&&AC){
   const buf=await loadHDAudio('sfx_alarm_loop')||await loadHDAudio('sfx_siren_loop');
   if(buf&&G.alarm){alarmSrc=AC.createBufferSource();alarmSrc.buffer=buf;alarmSrc.loop=true;
    alarmGainNode=AC.createGain();alarmGainNode.gain.value=0;
    alarmGainNode.gain.linearRampToValueAtTime(0.5,AC.currentTime+0.5);
    alarmSrc.connect(alarmGainNode);alarmGainNode.connect(sfxGain||masterGain);alarmSrc.start();return;}}
  if(on&&!alarmTimer){SFX.alarmBeep();alarmTimer=setInterval(()=>SFX.alarmBeep(),2400);}
  if(!on){if(alarmTimer){clearInterval(alarmTimer);alarmTimer=null;}
   if(alarmSrc){const s=alarmSrc,g=alarmGainNode;alarmSrc=null;
    if(g)g.gain.linearRampToValueAtTime(0,AC.currentTime+0.4);
    setTimeout(()=>{try{s.stop()}catch(e){}},500);}}}

// ---------- procedural textures ----------
function canvasTex(w,h,fn,rx=1,ry=1){const c=document.createElement('canvas');c.width=w;c.height=h;
 fn(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);
 t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry);t.anisotropy=Math.min(MAX_ANISO,8);if(THREE.SRGBColorSpace!==undefined)t.colorSpace=THREE.SRGBColorSpace;return t;}
const texConcrete=canvasTex(256,256,(g,w,h)=>{g.fillStyle='#7d7a72';g.fillRect(0,0,w,h);
 for(let i=0;i<2600;i++){g.fillStyle=`rgba(${40+Math.random()*60|0},${40+Math.random()*55|0},${38+Math.random()*45|0},.25)`;
  g.fillRect(Math.random()*w,Math.random()*h,2,2);}
 g.strokeStyle='rgba(30,30,30,.5)';g.lineWidth=3;g.strokeRect(0,0,w,h);
 g.fillStyle='rgba(20,22,20,.28)';for(let i=0;i<7;i++)g.fillRect(Math.random()*w,h-40-Math.random()*60,8+Math.random()*30,90);},3,1.4);
const texAsphalt=canvasTex(256,256,(g,w,h)=>{g.fillStyle='#3a3d42';g.fillRect(0,0,w,h);
 for(let i=0;i<3200;i++){const v=45+Math.random()*55|0;g.fillStyle=`rgb(${v},${v},${v+6})`;
  g.fillRect(Math.random()*w,Math.random()*h,2,2);}
 g.strokeStyle='rgba(15,15,18,.65)';g.lineWidth=2;
 g.beginPath();g.moveTo(0,128);g.lineTo(w,120);g.moveTo(128,0);g.lineTo(120,h);g.stroke();},14,14);
const texMetal=canvasTex(128,128,(g,w,h)=>{g.fillStyle='#4c565f';g.fillRect(0,0,w,h);
 for(let x=0;x<w;x+=16){g.fillStyle='rgba(255,255,255,.10)';g.fillRect(x,0,3,h);
  g.fillStyle='rgba(0,0,0,.28)';g.fillRect(x+11,0,4,h);}
 for(let i=0;i<500;i++){g.fillStyle='rgba(90,60,35,.25)';g.fillRect(Math.random()*w,Math.random()*h,3,2);}},2,1);
const texFloor=canvasTex(256,256,(g,w,h)=>{g.fillStyle='#5b5e60';g.fillRect(0,0,w,h);
 for(let i=0;i<2000;i++){const v=70+Math.random()*50|0;g.fillStyle=`rgb(${v},${v},${v})`;
  g.fillRect(Math.random()*w,Math.random()*h,2,2);}
 g.strokeStyle='rgba(25,25,28,.8)';g.lineWidth=4;
 g.strokeRect(0,0,128,128);g.strokeRect(128,0,128,128);g.strokeRect(0,128,128,128);g.strokeRect(128,128,128,128);},10,6);
const MAT={
 wall:new THREE.MeshStandardMaterial({map:texConcrete,roughness:.95}),
 wallDark:new THREE.MeshStandardMaterial({map:texConcrete,color:0x8a8f96,roughness:.95}),
 floor:new THREE.MeshStandardMaterial({map:texFloor,roughness:.9}),
 asphalt:new THREE.MeshStandardMaterial({map:texAsphalt,roughness:1}),
 metal:new THREE.MeshStandardMaterial({map:texMetal,roughness:.55,metalness:.55}),
 darkMetal:new THREE.MeshStandardMaterial({color:0x23282e,roughness:.45,metalness:.75}),
 roof:new THREE.MeshStandardMaterial({color:0x2e343b,roughness:.9}),
 crate:new THREE.MeshStandardMaterial({color:0x5d6148,roughness:.9}),
 sandbag:new THREE.MeshStandardMaterial({color:0x6f6a52,roughness:1}),
 red:new THREE.MeshStandardMaterial({color:0x8e2f26,roughness:.7}),
 glass:new THREE.MeshStandardMaterial({color:0x9fc4e8,roughness:.15,metalness:.4,transparent:true,opacity:.45}),
 lamp:new THREE.MeshStandardMaterial({color:0xffe2a8,emissive:0xffc766,emissiveIntensity:2.2}),
 windowLit:new THREE.MeshStandardMaterial({color:0x8a6f42,emissive:0xffb45e,emissiveIntensity:0.85,roughness:.4}),
 screen:new THREE.MeshStandardMaterial({color:0x0d2b1d,emissive:0x1d7a4a,emissiveIntensity:1.1}),
 white:new THREE.MeshStandardMaterial({color:0xd8dde2,roughness:.8})};
for(const k of ['wall','wallDark','floor','asphalt','metal']){
 const m=MAT[k];if(m&&m.map){m.bumpMap=m.map;m.bumpScale=0.7;
  m.map.anisotropy=MAX_ANISO;}}

// ---------- colliders ----------
const colliders=[]; // {minX,maxX,minZ,maxZ,h,id}
function addCollider(x,z,w,d,h=3,id){const c={minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,h,id:id||''};
 colliders.push(c);return c;}
function removeCollider(c){const i=colliders.indexOf(c);if(i>=0)colliders.splice(i,1);}
function collideCircle(pos,r,feetY){for(let iter=0;iter<3;iter++){let any=false;
  for(const c of colliders){if(feetY!==undefined&&feetY>c.h-0.05)continue;
  const nx=clamp(pos.x,c.minX,c.maxX),nz=clamp(pos.z,c.minZ,c.maxZ);
  const dx=pos.x-nx,dz=pos.z-nz,d2=dx*dx+dz*dz;
  if(d2<r*r){any=true;if(d2<1e-6){
     const pl=pos.x-c.minX,pr=c.maxX-pos.x,pt=pos.z-c.minZ,pb=c.maxZ-pos.z,m=Math.min(pl,pr,pt,pb);
     if(m===pl)pos.x=c.minX-r;else if(m===pr)pos.x=c.maxX+r;else if(m===pt)pos.z=c.minZ-r;else pos.z=c.maxZ+r;
    }else{const d=Math.sqrt(d2);pos.x=nx+dx/d*r;pos.z=nz+dz/d*r;}}}
  if(!any)break;}}
function moveCircle(pos,vx,vz,dt,r,feetY){const dist=Math.hypot(vx,vz)*dt;
 const steps=Math.max(1,Math.ceil(dist/0.09)),sdt=dt/steps;
 for(let i=0;i<steps;i++){pos.x+=vx*sdt;pos.z+=vz*sdt;collideCircle(pos,r,feetY);}}
function segHitsCollider(x1,z1,x2,z2,pad=0,minH=1.2){for(const c of colliders){if(c.h<minH)continue;
  if(segRect(x1,z1,x2,z2,c.minX-pad,c.minZ-pad,c.maxX+pad,c.maxZ+pad))return true;}return false;}
function segRect(x1,z1,x2,z2,minX,minZ,maxX,maxZ){
 let t0=0,t1=1;const dx=x2-x1,dz=z2-z1;
 const p=[-dx,dx,-dz,dz],q=[x1-minX,maxX-x1,z1-minZ,maxZ-z1];
 for(let i=0;i<4;i++){if(Math.abs(p[i])<1e-9){if(q[i]<0)return false;}
  else{const r=q[i]/p[i];if(p[i]<0){if(r>t1)return false;if(r>t0)t0=r;}
   else{if(r<t0)return false;if(r<t1)t1=r;}}}
 return t0<t1&&t0>0.001&&t0<0.999;}
function lineOfSight(a,b,minH=1.2){return !segHitsCollider(a.x,a.z,b.x,b.z,0,minH);}
// Nearest distance where a 3D ray enters a solid collider (wall/cover), or
// Infinity. Height matters: a shot over a low crate passes, a shot into a
// wall or tall cover stops there (INSTINCT: cover blocks the hit).
function rayWallDist(o,dir,maxT=90){let best=Infinity;
 for(const c of colliders){if(c.h<0.35)continue;
  let t0=0,t1=maxT;
  const axes=[[o.x,dir.x,c.minX,c.maxX],[o.y,dir.y,0,c.h],[o.z,dir.z,c.minZ,c.maxZ]];
  let hit=true;
  for(const [oo,dd,lo,hi] of axes){
   if(Math.abs(dd)<1e-9){if(oo<lo||oo>hi){hit=false;break;}}
   else{let ta=(lo-oo)/dd,tb=(hi-oo)/dd;if(ta>tb){const tmp=ta;ta=tb;tb=tmp;}
    if(ta>t0)t0=ta;if(tb<t1)t1=tb;if(t0>t1){hit=false;break;}}}
  if(hit&&t0>0.05&&t0<best)best=t0;}
 return best;}

// ---------- world building helpers ----------
const worldGroup=new THREE.Group();scene.add(worldGroup);
function box(w,h,d,x,y,z,mat,opts={}){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat||MAT.wall);
 m.position.set(x,y,z);if(opts.ry)m.rotation.y=opts.ry;
 m.castShadow=!opts.noShadow;m.receiveShadow=true;worldGroup.add(m);
 if(opts.collide!==false){const ry=Math.abs(opts.ry||0);
  addCollider(x,z,Math.abs(Math.cos(ry))*w+Math.abs(Math.sin(ry))*d,
   Math.abs(Math.sin(ry))*w+Math.abs(Math.cos(ry))*d,h,opts.id);}
 return m;}
function cyl(r,h,x,y,z,mat,seg=10){const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,seg),mat||MAT.darkMetal);
 m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;worldGroup.add(m);
 if(r>0.05&&y<h)addCollider(x,z,Math.max(0.22,r*2),Math.max(0.22,r*2),h,'cyl');return m;}
function lampPost(x,z,h=5.2,intensity=26,dist=17){cyl(0.07,h,x,h/2,z,MAT.darkMetal,8);
 const head=box(0.55,0.12,0.3,x,h,z,MAT.lamp,{collide:false,noShadow:true});
 const p=new THREE.PointLight(0xffc98a,intensity,dist,1.9);p.position.set(x,h-0.25,z);scene.add(p);if(typeof levelLights!=='undefined')levelLights.push(p);
 addCollider(x,z,0.3,0.3,h,'lamp');return p;}
function wallRun(x1,z1,x2,z2,h=3.2,mat){const len=Math.hypot(x2-x1,z2-z1);
 const horiz=Math.abs(z2-z1)<0.01;
 return box(horiz?len:0.35,h,horiz?0.35:len,(x1+x2)/2,h/2,(z1+z2)/2,mat||MAT.wall);}
function fenceRun(x1,z1,x2,z2){const len=Math.hypot(x2-x1,z2-z1);const horiz=Math.abs(z2-z1)<0.01;
 const g=new THREE.Group();const n=Math.floor(len/3);
 for(let i=0;i<=n;i++){const t=i/n;const px=lerp(x1,x2,t),pz=lerp(z1,z2,t);
  const post=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.05,3.1,6),MAT.darkMetal);
  post.position.set(px,1.55,pz);g.add(post);}
 const mesh=new THREE.Mesh(new THREE.PlaneGeometry(len,2.9),
  new THREE.MeshStandardMaterial({color:0x9aa4ae,transparent:true,opacity:0.28,side:THREE.DoubleSide,
   roughness:.4,metalness:.7}));
 mesh.position.set((x1+x2)/2,1.55,(z1+z2)/2);if(!horiz)mesh.rotation.y=Math.PI/2;g.add(mesh);
 const top=new THREE.Mesh(new THREE.CylinderGeometry(0.035,0.035,len,6),MAT.darkMetal);
 top.position.set((x1+x2)/2,3.05,(z1+z2)/2);top.rotation.z=horiz?Math.PI/2:0;top.rotation.x=horiz?0:Math.PI/2;g.add(top);
 worldGroup.add(g);addCollider((x1+x2)/2,(z1+z2)/2,horiz?len:0.4,horiz?0.4:len,3.1,'fence');}
function crateStack(x,z,ry=0,n=2){for(let i=0;i<n;i++)
 box(1.1,1.1,1.1,x+(i%2)*0.15,0.55+i*1.08,z,MAT.crate,{ry:ry+i*0.12});}
function sandbags(x,z,ry=0){const g=new THREE.Group();
 for(let r=0;r<3;r++)for(let i=0;i<5-r;i++){const s=new THREE.Mesh(
   new THREE.SphereGeometry(0.34,8,6),MAT.sandbag);
  s.scale.set(1.25,0.55,0.8);s.position.set((i-(4-r)/2)*0.62,0.2+r*0.34,(r%2)*0.14);
  s.castShadow=true;s.receiveShadow=true;g.add(s);}
 g.position.set(x,0,z);g.rotation.y=ry;worldGroup.add(g);
 addCollider(x,z,Math.abs(Math.cos(ry))*3.2+0.7,Math.abs(Math.sin(ry))*3.2+0.7,1.15,'sandbags');}
function barrel(x,z,color){const b=cyl(0.32,0.92,x,0.46,z,
 new THREE.MeshStandardMaterial({color:color||0x4a5d3a,roughness:.6,metalness:.4}),12);
 addCollider(x,z,0.66,0.66,0.92,'barrel');return b;}

// ---------- model loading ----------
const KEY='MarkStone!game';
const modelCache={};
function modelURL(name){const b64=MODEL_DATA[name];if(!b64)return null;
 const bin=atob(b64);const bytes=new Uint8Array(bin.length);
 for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i)^KEY.charCodeAt(i%KEY.length);
 return URL.createObjectURL(new Blob([bytes],{type:'model/gltf-binary'}));}
const loader=new window.__GLTFLoader();
const KEY32=(()=>{const k=KEY+KEY+KEY;const v=new Uint32Array(7);
 for(let i=0;i<7;i++)v[i]=k.charCodeAt(i*4)|(k.charCodeAt(i*4+1)<<8)|(k.charCodeAt(i*4+2)<<16)|(k.charCodeAt(i*4+3)<<24);
 return v;})();
async function hdModelURL(name){try{const r=await fetch('hd/models/'+HD.models[name]);
 if(!r.ok)return null;const buf=await r.arrayBuffer();const bytes=new Uint8Array(buf);
 const words=new Uint32Array(buf,0,Math.floor(buf.byteLength/4));
 for(let i=0;i<words.length;i++)words[i]^=KEY32[i%7];
 for(let i=words.length*4;i<bytes.length;i++)bytes[i]^=KEY.charCodeAt(i%KEY.length);
 return URL.createObjectURL(new Blob([bytes],{type:'model/gltf-binary'}));}catch(e){return null;}}
function loadModel(name){const useHD=hdOn()&&HD.models[name];
 const key=name+'@'+(useHD?'hd':'low');
 if(modelCache[key])return modelCache[key];
 modelCache[key]=(async()=>{let url=useHD?await hdModelURL(name):null;
  if(!url)url=modelURL(name);if(!url)return null;
  return new Promise(res=>loader.load(url,g=>res(g),undefined,()=>res(null)));})();
 return modelCache[key];}
function bboxOf(o){return new THREE.Box3().setFromObject(o);}
function normalizeHeight(obj,targetH){obj.updateMatrixWorld(true);
 let headY=-1e9,footY=1e9,hasBones=false;const v=new THREE.Vector3();
 obj.traverse(o=>{if(o.isBone){hasBones=true;o.getWorldPosition(v);
  if(/head/i.test(o.name)&&!/top|end/i.test(o.name))headY=Math.max(headY,v.y);
  if(/foot|toe/i.test(o.name))footY=Math.min(footY,v.y);}});
 if(hasBones&&headY>footY){const h=(headY-footY)*1.09;obj.scale.multiplyScalar(targetH/h);
  obj.updateMatrixWorld(true);let f2=1e9;
  obj.traverse(o=>{if(o.isBone&&/foot|toe/i.test(o.name)){o.getWorldPosition(v);f2=Math.min(f2,v.y);}});
  obj.position.y-=f2;return;}
 const b=bboxOf(obj),h=(b.max.y-b.min.y)||1;obj.scale.multiplyScalar(targetH/h);
 const b2=bboxOf(obj);obj.position.y-=b2.min.y;}
function shadowify(o){o.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true;}});}
function cloneSkinned(src){ // SkeletonUtils-free clone for skinned meshes
 const clone=src.clone(true);clone.updateMatrixWorld(true);
 const srcBones={},cloneBones={};
 src.traverse(o=>{if(o.isBone)srcBones[o.name]=o;});
 clone.traverse(o=>{if(o.isBone)cloneBones[o.name]=o;});
 clone.traverse(o=>{if(o.isSkinnedMesh){const bones=o.skeleton.bones.map(b=>cloneBones[b.name]||b);
  o.bind(new THREE.Skeleton(bones,o.skeleton.boneInverses),o.matrixWorld);}});
 return clone;}
const mixers=[];
function makeMixer(o){const m=new THREE.AnimationMixer(o);mixers.push(m);return m;}
function playClip(mixer,clip,loop=true,fade=0.18){if(!mixer||!clip)return null;
 const a=mixer.clipAction(clip);a.setLoop(loop?THREE.LoopRepeat:THREE.LoopOnce);
 a.clampWhenFinished=!loop;a.reset();a.fadeIn(fade);a.play();return a;}
function crossTo(mixer,clip,loop=true,rate=1){if(!mixer||!clip)return;
 const a=mixer.clipAction(clip);
 for(const o of mixer._actions)if(o!==a&&o.isRunning())o.fadeOut(0.18);
 a.setLoop(loop?THREE.LoopRepeat:THREE.LoopOnce);a.clampWhenFinished=!loop;
 a.reset();a.fadeIn(0.18);a.play();a.timeScale=rate;return a;}

// character factory: returns {obj,mixer,clips,play(name)}
const charTemplates={};
async function loadCharTemplate(key){const ck=key+'@'+quality;
 if(charTemplates[ck])return charTemplates[ck];
 const g=await loadModel(key);if(!g)return null;
 const clips={};for(const a of g.animations)clips[a.name]=a;
 charTemplates[ck]={scene:g.scene,clips};return charTemplates[ck];}
function enhanceClothing(obj){obj.traverse(m=>{if(!m.isMesh||!m.material)return;
 (Array.isArray(m.material)?m.material:[m.material]).forEach(mat=>{
  if('envMapIntensity' in mat)mat.envMapIntensity=QUALITY[quality].env;
  if(mat.map){mat.map.anisotropy=Math.min(MAX_ANISO,quality===2?16:8);
   if(THREE.SRGBColorSpace!==undefined)mat.map.colorSpace=THREE.SRGBColorSpace;}
  // fabric/leather feel: jackets & uniforms less plastic, skin/gear keep definition
  if(mat.roughness!==undefined&&mat.metalness!==undefined&&mat.metalness<0.25)
   mat.roughness=Math.max(mat.roughness,0.72);});});}
function spawnChar(tpl,height=1.8){const obj=cloneSkinned(tpl.scene);
 obj.position.set(0,0,0);normalizeHeight(obj,height);shadowify(obj);enhanceClothing(obj);
 const mixer=makeMixer(obj);let cur='';
 return {obj,mixer,clips:tpl.clips,
  play(name,loop=true,rate=1){const c=tpl.clips[name];if(!c)return;
   if(cur===name){const a=mixer.clipAction(c);a.timeScale=rate;return;}
   cur=name;crossTo(mixer,c,loop,rate);},
  playOnce(name){cur=name;crossTo(mixer,tpl.clips[name],false);},
  current:()=>cur};}
// guard clip name helpers (security/naval rigs)
function guardClipNames(tpl){const n=Object.keys(tpl.clips);
 return {walk:n.find(x=>/walk/i.test(x)),run:n.find(x=>/run/i.test(x)),
  death:n.find(x=>/death|die|dead/i.test(x)),
  hold:n.find(x=>/hold|tac|aim|idle/i.test(x))||n[0]};}

// ---------- UAL retarget onto Mark (mixamorig) ----------
const BONE_MAP={pelvis:'mixamorig:Hips',spine_01:'mixamorig:Spine',spine_02:'mixamorig:Spine1',spine_03:'mixamorig:Spine2',
 neck_01:'mixamorig:Neck',Head:'mixamorig:Head',clavicle_l:'mixamorig:LeftShoulder',upperarm_l:'mixamorig:LeftArm',
 lowerarm_l:'mixamorig:LeftForeArm',hand_l:'mixamorig:LeftHand',clavicle_r:'mixamorig:RightShoulder',
 upperarm_r:'mixamorig:RightArm',lowerarm_r:'mixamorig:RightForeArm',hand_r:'mixamorig:RightHand',
 thigh_l:'mixamorig:LeftUpLeg',calf_l:'mixamorig:LeftLeg',foot_l:'mixamorig:LeftFoot',ball_l:'mixamorig:LeftToeBase',
 thigh_r:'mixamorig:RightUpLeg',calf_r:'mixamorig:RightLeg',foot_r:'mixamorig:RightFoot',ball_r:'mixamorig:RightToeBase'};
let ualScene=null,ualMixer=null,ualClips={},retargetPairs=[],ualHips=null,markHipsBone=null;
let ualHipsRestY=0,markHipsRestY=0,ualActive=false;
const cleanName=n=>n.replace(/[^A-Za-z0-9_]/g,'');
function setupRetarget(ualGltf,markObj){ualScene=ualGltf.scene;ualScene.visible=false;
 ualScene.scale.setScalar(0.001);ualScene.position.set(0,-60,0);scene.add(ualScene);
 ualMixer=makeMixer(ualScene);ualClips={};for(const a of ualGltf.animations)ualClips[a.name]=a;
 const src={},dst={};ualScene.traverse(o=>{if(o.name)src[cleanName(o.name)]=o;});
 markObj.traverse(o=>{if(o.isBone)dst[cleanName(o.name)]=o;});
 ualScene.updateMatrixWorld(true);markObj.updateMatrixWorld(true);
 const wq=o=>{const q=new THREE.Quaternion();o.getWorldQuaternion(q);return q;};
 retargetPairs=[];
 for(const [s,t] of Object.entries(BONE_MAP)){const cs=cleanName(s),ct=cleanName(t);
  if(src[cs]&&dst[ct])retargetPairs.push({s:src[cs],t:dst[ct],
   delta:wq(dst[ct]).multiply(wq(src[cs]).invert())});}
 ualHips=src['pelvis'];markHipsBone=dst['mixamorigHips'];
 if(ualHips)ualHipsRestY=ualHips.position.y;
 if(markHipsBone)markHipsRestY=markHipsBone.position.y;}
function playUAL(name,loop=true){const c=ualClips[name];if(!c)return false;
 ualActive=true;crossTo(ualMixer,c,loop);return true;}
function applyRetarget(){if(!ualActive)return;
 const q=new THREE.Quaternion(),pq=new THREE.Quaternion();
 for(const p of retargetPairs){p.s.getWorldQuaternion(q);q.premultiply(p.delta);
  if(p.t.parent){p.t.parent.updateWorldMatrix(true,false);p.t.parent.getWorldQuaternion(pq);
   q.premultiply(pq.invert());}
  p.t.quaternion.copy(q);p.t.updateMatrixWorld(true);}
 if(ualHips&&markHipsBone&&ualHipsRestY)
  markHipsBone.position.y=markHipsRestY*(ualHips.position.y/ualHipsRestY);}
function brighten(o,f=1.5){o.traverse(m=>{if(!m.isMesh||!m.material)return;
 (Array.isArray(m.material)?m.material:[m.material]).forEach(mat=>{
  if(mat.color)mat.color.multiplyScalar(f);});});}

// ---------- mission definitions (story V9, 20 missions) ----------
// objective types: reach | interact | eliminate | collect | destroy | defend | vehicle | boss | cell
const Z={A:[0,9],B:[-15,-3],C:[15,-5],D:[-9,-15],E:[10,-16],F:[0,-19],G:[-18,12],H:[18,13]};
const MISSIONS_DEF=[
{t:'The Secret Base Cell',theme:'base',tpl:'prison',guards:14,weapon:'none',
 intro:[['Damian Ross','Good morning, Mark... or should I say: traitor?'],['Mark Stone','You betrayed me, Damian. I know the truth.'],
 ['Damian Ross','The truth? Your file closes as the man who sold unit secrets. Nobody will believe you.'],
 ['Mark Stone','We\'ll see... when I get out of here.'],['Damian Ross','Get out? This cell is the last place you\'ll ever see.']],
 outro:[['Mark Stone','Weapons trucks... this base is part of a bigger network.'],
 ['Mark Stone','I swear I\'ll expose you, Damian, and clear my name.']],
 obj:[{type:'cell',text:'Escape the cell: take the metal wire from the bed, then pick the door lock'},
  {type:'interact',at:[-14,-21],text:'Take the guard\'s pistol from the desk in the cell corridor',item:'pistol'},
  {type:'interact',at:[0,-27],text:'Reach the control room and disable the cameras and alarm',item:'alarmOff'},
  {type:'interact',at:[18,-26],text:'Break into the armory and take an assault rifle',item:'rifle'},
  {type:'eliminate',n:6,text:'Fight through the gate guards — or slip out via the service tunnel (west wall)'},
  {type:'vehicle',at:'F',text:'Escape in the APC through the main gate'}]},
{t:'The Mountain Road',theme:'forest',tpl:'open',guards:5,weapon:'pistol',
 intro:[['Mark Stone','Patrols are hunting me everywhere. I must reach the comms station before dawn.'],
 ['Sarah Hale','(radio) Mark? I\'m Sarah Hale, a journalist. Part of your file reached me... I believe you.'],
 ['Mark Stone','Stay on the line, Sarah. We\'re going to need each other.']],
 outro:[['Sarah Hale','I intercepted a call: a shipment leaves the port tonight.'],['Mark Stone','Then I\'m heading to the port.']],
 obj:[{type:'reach',at:'A',text:'Cross the forest unseen'},
  {type:'eliminate',n:2,text:'Eliminate the road patrol'},
  {type:'interact',at:'D',text:'Activate the abandoned comms station'},
  {type:'reach',at:'F',text:'Descend to the coast road'}]},
{t:'Midnight Port',theme:'port',tpl:'containers',guards:7,weapon:'pistol',
 intro:[['Mark Stone','Weapons containers... and there\'s more than weapons inside.'],['Sarah Hale','Photograph the shipment and plant the tracker. Don\'t get spotted.']],
 outro:[['Mark Stone','The ship is moving. Tracker is live... destination: a coastal warehouse.']],
 obj:[{type:'reach',at:'B',text:'Slip between the containers'},
  {type:'interact',at:'C',text:'Photograph the shipment and plant the tracker'},
  {type:'collect',n:2,text:'Collect the shipping documents'},
  {type:'reach',at:'F',text:'Escape before the port closes'}]},
{t:'The Coastal Warehouse',theme:'warehouse',tpl:'warehouse',guards:7,weapon:'rifle',
 intro:[['Mark Stone','The shipment landed here. A local gang guards it for Damian.']],
 outro:[['Mark Stone','The ledger... first name: Ivan Kroll, arms dealer.']],
 obj:[{type:'eliminate',n:3,text:'Clear the warehouse entrance'},
  {type:'destroy',n:2,text:'Destroy the marked shipment crates'},
  {type:'interact',at:'E',text:'Search the office for the ledger'},
  {type:'reach',at:'F',text:'Leave through the back door'}]},
{t:'Ivan Kroll\'s House',theme:'villa',tpl:'villa',guards:8,weapon:'pistol',
 intro:[['Sarah Hale','Ivan is celebrating a new deal at the villa. Cameras everywhere.'],
 ['Mark Stone','Then first: the cameras.']],
 outro:[['Mark Stone','Ivan escaped in a small plane... but his files revealed a secret desert airfield.']],
 obj:[{type:'interact',at:'G',text:'Disable the villa cameras'},
  {type:'reach',at:'A',text:'Enter the villa garden unseen'},
  {type:'interact',at:'D',text:'Copy the deal files from the office'},
  {type:'reach',at:'F',text:'Escape before reinforcements arrive'}]},
{t:'Desert Airfield',theme:'desert',tpl:'airfield',guards:8,weapon:'rifle',
 intro:[['Mark Stone','A secret airfield in the heart of the desert. Small planes move weapons beyond oversight.']],
 outro:[['Captured Pilot','Damian is building a main base near the border... that\'s all I know!'],
 ['Mark Stone','Enough. That\'s the first thread.']],
 obj:[{type:'destroy',n:2,text:'Destroy the fuel tanks'},
  {type:'eliminate',n:3,text:'Secure the runway'},
  {type:'interact',at:'E',text:'Stop the third plane from taking off'},
  {type:'vehicle',at:'F',text:'Escape across the desert in the APC'}]},
{t:'The Truck Convoy',theme:'desert',tpl:'convoy',guards:9,weapon:'rifle',
 intro:[['Sarah Hale','The convoy crosses the valley in an hour.'],['Mark Stone','And I\'ll be waiting for it.']],
 outro:[['Mark Stone','Weapons with my old unit\'s serial numbers... new proof of Damian\'s betrayal.']],
 obj:[{type:'reach',at:'G',text:'Take position above the valley'},
  {type:'eliminate',n:4,text:'Stop the convoy and clear its escort'},
  {type:'collect',n:2,text:'Search the trucks and collect evidence'},
  {type:'reach',at:'F',text:'Withdraw before support arrives'}]},
{t:'Village Under Siege',theme:'village',tpl:'village',guards:8,weapon:'rifle',
 intro:[['Mark Stone','Damian\'s men occupy the village and hold its people hostage.'],['Sarah Hale','Quietly, Mark... hostages first.']],
 outro:[['Village Elder','There\'s a smuggling tunnel under the abandoned train station, son.'],['Mark Stone','Thank you. I\'ll free you from them.']],
 obj:[{type:'eliminate',n:3,text:'Clear the main street'},
  {type:'interact',at:'B',text:'Free the hostages in the west house'},
  {type:'interact',at:'C',text:'Free the hostages in the east house'},
  {type:'reach',at:'F',text:'Secure the village exit'}]},
{t:'The Smuggling Tunnel',theme:'tunnel',tpl:'tunnel',guards:7,weapon:'rifle',
 intro:[['Mark Stone','A dark tunnel under the station... Damian smuggles weapons through it.']],
 outro:[['Mark Stone','The tunnel is collapsing! I have to reach the station... now!']],
 obj:[{type:'reach',at:'A',text:'Descend into the tunnel'},
  {type:'eliminate',n:3,text:'Clear the main passage'},
  {type:'destroy',n:2,text:'Destroy the cargo carts'},
  {type:'reach',at:'F',text:'Escape to the train station'}]},
{t:'Damian\'s Train',theme:'train',tpl:'train',guards:9,weapon:'rifle',
 intro:[['Sarah Hale','The train leaves in minutes!'],['Mark Stone','Then I\'ll board it moving.']],
 outro:[['Mark Stone','A map of three main warehouses... and Damian is calling to threaten me.'],['Damian Ross','(phone) You\'ll regret this, Mark.']],
 obj:[{type:'reach',at:'A',text:'Board the train'},
  {type:'eliminate',n:4,text:'Fight on top of and inside the cars'},
  {type:'interact',at:'D',text:'Detach the weapons car'},
  {type:'reach',at:'F',text:'Jump at the curve'}]},
{t:'Hotel Trap',theme:'hotel',tpl:'hotel',guards:9,weapon:'pistol',
 intro:[['Mark Stone','The informant asked to meet here... something feels wrong.'],
 ['Sarah Hale','Mark, it\'s a hit squad! Run!']],
 outro:[['Informant','(dying) The key... bank vault... the truth is there...']],
 obj:[{type:'eliminate',n:3,text:'Repel the hit squad'},
  {type:'reach',at:'C',text:'Descend to the hotel lobby'},
  {type:'interact',at:'E',text:'Take the vault key from the informant'},
  {type:'vehicle',at:'F',text:'Escape from the garage in the APC'}]},
{t:'The Bank Vault',theme:'bank',tpl:'bank',guards:6,weapon:'pistol',
 intro:[['Sarah Hale','The bank is locked and cameras are live. Full stealth, Mark.']],
 outro:[['Mark Stone','Recordings... a senior official protects Damian. His name: \'The Guardian\'.']],
 obj:[{type:'interact',at:'G',text:'Disable the bank cameras'},
  {type:'reach',at:'A',text:'Cross the lobby unseen'},
  {type:'interact',at:'D',text:'Open the vault with the key'},
  {type:'reach',at:'F',text:'Leave before the police arrive'}]},
{t:'Comms Tower',theme:'tower',tpl:'tower',guards:9,weapon:'rifle',
 intro:[['Mark Stone','Damian cut communications so the recordings can\'t get out.'],['Sarah Hale','Restart the transmitter and I\'ll receive them.']],
 outro:[['Sarah Hale','Part of the recordings arrived! I\'ll start publishing.']],
 obj:[{type:'eliminate',n:3,text:'Clear the tower base'},
  {type:'interact',at:'D',text:'Restart the transmitter'},
  {type:'defend',sec:35,text:'Defend the transmitter until the upload completes'},
  {type:'reach',at:'F',text:'Withdraw from the area'}]},
{t:'Protect Sarah',theme:'office',tpl:'office',guards:10,weapon:'rifle',
 intro:[['Sarah Hale','Mark! Damian\'s men are attacking the newspaper building!'],['Mark Stone','I\'m coming, Sarah. Copy the files and don\'t move.']],
 outro:[['Sarah Hale','I published part of the truth. Damian is losing his protection.']],
 obj:[{type:'eliminate',n:4,text:'Repel the attack on the entrance'},
  {type:'defend',sec:30,text:'Protect Sarah while she copies the files'},
  {type:'interact',at:'E',text:'Escort Sarah to the exit'},
  {type:'vehicle',at:'F',text:'Escape together in the APC'}]},
{t:'Weapons Factory',theme:'factory',tpl:'factory',guards:10,weapon:'rifle',
 intro:[['Mark Stone','Damian moved production to this abandoned factory. It stops today.']],
 outro:[['Damian Ross','(camera) A final confrontation is near, Mark... be ready.']],
 obj:[{type:'reach',at:'B',text:'Infiltrate the production line'},
  {type:'destroy',n:3,text:'Plant explosives on the production lines and stores'},
  {type:'eliminate',n:3,text:'Clear the exit route'},
  {type:'reach',at:'F',text:'Escape before the explosion'}]},
{t:'Island Meeting',theme:'island',tpl:'island',guards:9,weapon:'rifle',
 intro:[['Sarah Hale','Top arms dealers are meeting on this private island.'],['Mark Stone','I\'ll watch them... and identify the network leaders.']],
 outro:[['Mark Stone','Damian will flee with his fortune through a military port. I must beat him there.']],
 obj:[{type:'reach',at:'G',text:'Infiltrate from the beach'},
  {type:'interact',at:'C',text:'Watch the meeting and photograph the leaders'},
  {type:'collect',n:2,text:'Collect the shipment lists'},
  {type:'reach',at:'F',text:'Escape by boat from the dock'}]},
{t:'Military Port',theme:'port',tpl:'containers',guards:11,weapon:'rifle',
 intro:[['Mark Stone','Damian\'s ship is preparing to sail with the final shipment. It won\'t move.']],
 outro:[['Mark Stone','The ship is disabled... and Damian fled by helicopter to his main base.']],
 obj:[{type:'destroy',n:2,text:'Disable the cranes and defenses'},
  {type:'eliminate',n:4,text:'Stop the final shipment being loaded'},
  {type:'interact',at:'E',text:'Disable the ship\'s engine'},
  {type:'reach',at:'F',text:'Chase the guard commander to the dock'}]},
{t:'The Main Base',theme:'base',tpl:'prison',guards:12,weapon:'rifle',
 intro:[['Mark Stone','Back to the base where I started as a prisoner... but this time I\'m armed and ready.']],
 outro:[['Mark Stone','The inner compound gate is open. The final alarm has begun.']],
 obj:[{type:'eliminate',n:4,text:'Storm the walls and towers'},
  {type:'interact',at:'B',text:'Free the prisoners in the cell block'},
  {type:'interact',at:'D',text:'Open the inner compound gate'},
  {type:'reach',at:'F',text:'Enter the heart of the compound'}]},
{t:'Heart of the Network',theme:'factory',tpl:'tunnel',guards:11,weapon:'rifle',
 intro:[['Sarah Hale','Damian locked the compound and is burning the evidence!'],['Mark Stone','We\'ll save the files before the fire takes them.']],
 outro:[['Mark Stone','The files are safe. Damian fled to the airfield... and I\'m right behind him.']],
 obj:[{type:'reach',at:'A',text:'Cross the underground labs'},
  {type:'destroy',n:2,text:'Stop the fire by closing the fuel valves'},
  {type:'collect',n:3,text:'Save the network files'},
  {type:'reach',at:'F',text:'Ascend to the airfield'}]},
{t:'The Final Confrontation',theme:'desert',tpl:'airfield',guards:8,weapon:'rifle',
 intro:[['Damian Ross','Take the money and your freedom, Mark, and leave the network alone.'],
 ['Mark Stone','I\'m not for sale, Damian. Today you answer for it.'],
 ['Damian Ross','Then die like you were supposed to from the start!']],
 outro:[['Mark Stone','It\'s over, Damian. The evidence will speak for me.'],
 ['Sarah Hale','I published the full file. Your name is cleared, Mark... and Hale has been arrested.'],
 ['Mark Stone','I\'m not going back to the organization. I\'ll walk alone... at dawn.']],
 obj:[{type:'eliminate',n:4,text:'Repel the elite guards at the airfield'},
  {type:'destroy',n:2,text:'Disable the armed helicopter'},
  {type:'boss',text:'Face Damian Ross before he takes off'},
  {type:'reach',at:'F',text:'Hand over the evidence and leave at dawn'}]}];

// ---------- level building (shared kit, per-mission dressing) ----------
const THEMES={
 base:{fog:0x0b1220,ground:0x3a3d42,hemi:0.55,moon:0.85},
 forest:{fog:0x0d1a12,ground:0x2e4030,hemi:0.6,moon:0.9},
 port:{fog:0x0a1622,ground:0x363b40,hemi:0.55,moon:0.8},
 warehouse:{fog:0x141210,ground:0x4a4640,hemi:0.65,moon:0.5},
 villa:{fog:0x10182a,ground:0x2c4632,hemi:0.6,moon:0.95},
 desert:{fog:0x2a2118,ground:0x8a7350,hemi:0.85,moon:1.15},
 village:{fog:0x161a20,ground:0x5c5648,hemi:0.6,moon:0.85},
 tunnel:{fog:0x070708,ground:0x333336,hemi:0.4,moon:0.25},
 train:{fog:0x0e141c,ground:0x3c3f3a,hemi:0.55,moon:0.85},
 hotel:{fog:0x181420,ground:0x4c4450,hemi:0.7,moon:0.6},
 bank:{fog:0x10161e,ground:0x565a5e,hemi:0.7,moon:0.6},
 tower:{fog:0x0b1220,ground:0x3a4038,hemi:0.55,moon:0.9},
 office:{fog:0x12161e,ground:0x484c52,hemi:0.65,moon:0.65},
 factory:{fog:0x16120e,ground:0x44403a,hemi:0.6,moon:0.55},
 island:{fog:0x0a1a24,ground:0x7a7a58,hemi:0.7,moon:1.0}};
let levelGroup=null,levelLights=[],dynamicProps=[],levelGen=0;
function clearLevel(){levelGen++;
 if(levelGroup){scene.remove(levelGroup);
  levelGroup.traverse(o=>{if(o.geometry)o.geometry.dispose();});}
 for(const l of levelLights)scene.remove(l);
 for(const d of dynamicProps)if(d.prop)scene.remove(d.obj);
 levelLights=[];dynamicProps=[];colliders.length=0;
 levelGroup=new THREE.Group();scene.add(levelGroup);
 // redirect builders into levelGroup
 worldGroup.clear();}
// builders add to worldGroup; we parent worldGroup content per level by clearing it
function building(x,z,w,d,h,mat,roof=true){box(w,h,d,x,h/2,z,mat||MAT.wall);
 box(w+0.24,0.5,d+0.24,x,0.25,z,MAT.wallDark,{collide:false}); // stone base trim
 box(w+0.3,0.28,d+0.3,x,h-0.1,z,MAT.roof,{collide:false}); // cornice
 if(roof)box(w+0.7,0.35,d+0.7,x,h+0.17,z,MAT.roof,{collide:false});
 // entrance door + step + canopy on south face
 box(1.15,2.25,0.1,x,1.12,z+d/2+0.06,MAT.darkMetal,{collide:false});
 box(1.7,0.14,0.8,x,0.07,z+d/2+0.42,MAT.wallDark,{collide:false});
 box(1.9,0.1,0.95,x,2.45,z+d/2+0.45,MAT.roof,{collide:false});
 // rooftop AC units / vents
 box(1.3,0.8,1.0,x-w/4,h+0.72,z-d/5,MAT.metal,{collide:false});
 box(0.9,0.6,0.9,x+w/4.5,h+0.62,z+d/6,MAT.darkMetal,{collide:false});
 cyl(0.16,1.1,x+w/3,h+0.85,z-d/4,MAT.metal,8);
 // lit windows
 const cols=Math.max(2,Math.floor(w/2.2)),rows=Math.max(1,Math.floor(h/2.4));
 for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){if(Math.random()<0.45)continue;
  const wx=x-w/2+(i+0.5)*w/cols,wy=1.5+j*2.3;
  if(Math.abs(wx-x)<0.95&&j===0)continue; // keep doorway clear
  const frame=new THREE.Mesh(new THREE.PlaneGeometry(1.02,1.32),MAT.darkMetal);
  frame.position.set(wx,wy,z+d/2+0.02);worldGroup.add(frame);
  const win=new THREE.Mesh(new THREE.PlaneGeometry(0.85,1.15),
   Math.random()<0.6?MAT.windowLit:MAT.glass);
  win.position.set(wx,wy,z+d/2+0.045);worldGroup.add(win);
  const sill=new THREE.Mesh(new THREE.BoxGeometry(1.1,0.09,0.16),MAT.wallDark);
  sill.position.set(wx,wy-0.7,z+d/2+0.08);worldGroup.add(sill);}
 // side windows + horizontal floor bands for depth
 for(const s of [-1,1])for(let j=0;j<rows;j++){if(Math.random()<0.4)continue;
  const win=new THREE.Mesh(new THREE.PlaneGeometry(0.85,1.15),
   Math.random()<0.5?MAT.windowLit:MAT.glass);
  win.position.set(x+s*(w/2+0.03),1.5+j*2.3,z);win.rotation.y=s*Math.PI/2;worldGroup.add(win);}
 for(let j=1;j<rows;j++)box(w+0.18,0.16,d+0.18,x,0.55+j*2.3,z,MAT.wallDark,{collide:false});}
function container(x,z,ry,color,y=1.3){const m=box(6,2.6,2.4,x,y,z,
 new THREE.MeshStandardMaterial({map:texMetal,color:color||0x7a4a34,roughness:.65,metalness:.4}),{ry});
 return m;}
function tree(x,z,s=1){cyl(0.16*s,2.2*s,x,1.1*s,z,new THREE.MeshStandardMaterial({color:0x4a3826,roughness:1}),7);
 const fol=new THREE.MeshStandardMaterial({color:0x2c4d2e,roughness:1});
 for(let i=0;i<3;i++){const c=new THREE.Mesh(new THREE.ConeGeometry((1.7-i*0.4)*s,2.1*s,8),fol);
  c.position.set(x,(2.6+i*1.15)*s,z);c.castShadow=true;worldGroup.add(c);}
 addCollider(x,z,0.5,0.5,3,'tree');}
function rock(x,z,s=1){const r=new THREE.Mesh(new THREE.DodecahedronGeometry(s,0),
 new THREE.MeshStandardMaterial({color:0x6a655c,roughness:1,flatShading:true}));
 r.position.set(x,s*0.55,z);r.rotation.set(Math.random(),Math.random()*3,0);
 r.castShadow=true;r.receiveShadow=true;worldGroup.add(r);
 addCollider(x,z,s*1.5,s*1.5,s*1.4,'rock');}
function house(x,z,w=7,d=6,h=3.6,color){building(x,z,w,d,h,
 new THREE.MeshStandardMaterial({map:texConcrete,color:color||0xcbb99a,roughness:.95}));
 // porch posts + chimney + shutters for a lived-in house look
 cyl(0.07,2.4,x-1.05,1.2,z+d/2+0.85,MAT.darkMetal,7);
 cyl(0.07,2.4,x+1.05,1.2,z+d/2+0.85,MAT.darkMetal,7);
 box(2.7,0.12,1.15,x,2.5,z+d/2+0.55,MAT.roof,{collide:false});
 box(0.55,1.5,0.55,x+w/3.2,h+1.5,z-d/5,new THREE.MeshStandardMaterial({map:texConcrete,color:0x9a6a58,roughness:1}),{collide:false});
 // gable roof: two sloped slabs + ridge + gable ends
 const roofMat=new THREE.MeshStandardMaterial({color:0x7a4632,roughness:.92,flatShading:true});
 for(const s of [-1,1]){const slab=new THREE.Mesh(new THREE.BoxGeometry(w+0.9,0.14,d/2+0.75),roofMat);
  slab.position.set(x,h+0.95,z+s*(d/4+0.12));slab.rotation.x=-s*0.62;
  slab.castShadow=true;slab.receiveShadow=true;worldGroup.add(slab);}
 box(w+0.95,0.16,0.3,x,h+1.72,z,roofMat,{collide:false});
 for(const s of [-1,1]){const tri=new THREE.Mesh(new THREE.ConeGeometry(d/2,1.75,3),MAT.wallDark);
  tri.position.set(x+s*(w/2-0.05),h+0.85,z);tri.rotation.y=s>0?-Math.PI/2:Math.PI/2;
  tri.scale.x=0.18;worldGroup.add(tri);}
 // front path, low garden fence and shrubs
 const path=new THREE.Mesh(new THREE.PlaneGeometry(1.7,4.6),
  new THREE.MeshStandardMaterial({color:0x8d8578,roughness:1}));
 path.rotation.x=-Math.PI/2;path.position.set(x,0.035,z+d/2+2.4);path.receiveShadow=true;worldGroup.add(path);
 for(const s of [-1,1]){box(2.6,0.55,0.1,x+s*2.2,0.28,z+d/2+4.4,MAT.crate,{collide:false});
  const bush=new THREE.Mesh(new THREE.SphereGeometry(0.55,9,7),
   new THREE.MeshStandardMaterial({color:0x2e5230,roughness:1}));
  bush.scale.y=0.75;bush.position.set(x+s*(w/2-0.7),0.42,z+d/2+0.7);
  bush.castShadow=true;worldGroup.add(bush);}}
function watchTower(x,z){for(const [dx,dz] of [[-1,-1],[1,-1],[-1,1],[1,1]])
  cyl(0.09,5.4,x+dx*1.05,2.7,z+dz*1.05,MAT.darkMetal,6);
 box(3,0.25,3,x,5.5,z,MAT.metal);box(3,1.1,0.15,x,6.15,z-1.45,MAT.metal);
 box(3,1.1,0.15,x,6.15,z+1.45,MAT.metal);box(0.15,1.1,3,x-1.45,6.15,z,MAT.metal);
 box(0.15,1.1,3,x+1.45,6.15,z,MAT.metal);
 const roof=new THREE.Mesh(new THREE.ConeGeometry(2.6,1.3,4),MAT.roof);
 roof.position.set(x,7.32,z);roof.rotation.y=Math.PI/4;roof.castShadow=true;worldGroup.add(roof);
 addCollider(x,z,2.6,2.6,5.4,'tower');}
function planeProp(x,z,ry){const g=new THREE.Group();
 const body=new THREE.Mesh(new THREE.CylinderGeometry(0.85,0.6,7.5,12),MAT.white);
 body.rotation.z=Math.PI/2;body.position.y=1.25;body.castShadow=true;g.add(body);
 const wing=new THREE.Mesh(new THREE.BoxGeometry(1.7,0.14,10.5),MAT.white);
 wing.position.set(-0.3,1.75,0);wing.castShadow=true;g.add(wing);
 const tail=new THREE.Mesh(new THREE.BoxGeometry(1.1,1.7,0.14),MAT.red);
 tail.position.set(-3.6,2.1,0);g.add(tail);
 for(const [gx,gz] of [[2.2,-0.8],[2.2,0.8],[-2.6,0]]){
  const leg=new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.07,0.85,6),MAT.darkMetal);
  leg.position.set(gx,0.42,gz);g.add(leg);
  const wh=new THREE.Mesh(new THREE.CylinderGeometry(0.3,0.3,0.18,10),MAT.darkMetal);
  wh.rotation.x=Math.PI/2;wh.position.set(gx,0.3,gz);g.add(wh);}
 const prop=new THREE.Mesh(new THREE.BoxGeometry(0.1,2.6,0.28),MAT.darkMetal);
 prop.position.set(3.85,1.25,0);g.add(prop);dynamicProps.push({obj:prop,spin:'x',speed:9});
 g.position.set(x,0,z);g.rotation.y=ry;worldGroup.add(g);
 addCollider(x,z,7.6,3.4,2.6,'plane');return g;}
function heliProp(x,z,ry){const g=new THREE.Group();
 const body=new THREE.Mesh(new THREE.SphereGeometry(1.5,14,10),
  new THREE.MeshStandardMaterial({color:0x3d4a3a,roughness:.5,metalness:.4}));
 body.scale.set(1.7,0.95,1);body.position.y=1.9;body.castShadow=true;g.add(body);
 const tail=new THREE.Mesh(new THREE.BoxGeometry(4.6,0.4,0.4),MAT.darkMetal);
 tail.position.set(-3.6,2.2,0);g.add(tail);
 const rotor=new THREE.Mesh(new THREE.BoxGeometry(9.5,0.07,0.4),MAT.darkMetal);
 rotor.position.y=3.55;g.add(rotor);dynamicProps.push({obj:rotor,spin:'y',speed:7});
 for(const sz of [-1.05,1.05]){const skid=new THREE.Mesh(
   new THREE.CylinderGeometry(0.06,0.06,3.6,6),MAT.darkMetal);
  skid.rotation.z=Math.PI/2;skid.position.set(0,0.12,sz);g.add(skid);
  for(const sx of [-1.1,1.1]){const leg=new THREE.Mesh(
    new THREE.CylinderGeometry(0.05,0.05,1.0,6),MAT.darkMetal);
   leg.position.set(sx,0.6,sz);g.add(leg);}}
 const glass=new THREE.Mesh(new THREE.SphereGeometry(1.05,12,9),MAT.glass);
 glass.scale.set(1,0.85,0.95);glass.position.set(1.5,2.05,0);g.add(glass);
 g.position.set(x,0,z);g.rotation.y=ry;worldGroup.add(g);
 addCollider(x,z,6.4,3,3,'heli');return g;}
function trainProp(x,z,ry){const g=new THREE.Group();
 const loco=new THREE.Mesh(new THREE.BoxGeometry(11,3.1,2.9),
  new THREE.MeshStandardMaterial({map:texMetal,color:0x5a6e7a,roughness:.55,metalness:.5}));
 loco.position.y=1.95;loco.castShadow=true;g.add(loco);
 const cab=new THREE.Mesh(new THREE.BoxGeometry(2.6,1.5,2.7),MAT.darkMetal);
 cab.position.set(-3.4,4.1,0);g.add(cab);
 for(let i=0;i<3;i++){const wag=new THREE.Mesh(new THREE.BoxGeometry(8.5,2.9,2.8),
   new THREE.MeshStandardMaterial({map:texMetal,color:[0x7a4a34,0x4a5d6e,0x5d6148][i],roughness:.7,metalness:.35}));
  wag.position.set(10.4+i*9.3,1.85,0);wag.castShadow=true;g.add(wag);}
 g.position.set(x,0,z);g.rotation.y=ry;worldGroup.add(g);
 addCollider(x,z,ry?3.4:38,ry?38:3.4,4,'train');return g;}
function commTower(x,z){for(let i=0;i<7;i++){const w=3.4-i*0.42,y=i*2.6;
  box(w,0.22,w,x,y+0.4,z,MAT.darkMetal,{collide:i===0});
  for(const [dx,dz] of [[-1,-1],[1,-1],[-1,1],[1,1]])
   cyl(0.07,2.7,x+dx*w/2,y+1.6,z+dz*w/2,MAT.darkMetal,5);}
 const dish=new THREE.Mesh(new THREE.SphereGeometry(1.5,12,8,0,Math.PI*2,0,Math.PI/2.6),MAT.white);
 dish.position.set(x+1.4,16.5,z);dish.rotation.z=-1.1;worldGroup.add(dish);
 const beacon=new THREE.Mesh(new THREE.SphereGeometry(0.22,8,8),
  new THREE.MeshStandardMaterial({color:0xff4444,emissive:0xff2222,emissiveIntensity:3}));
 beacon.position.set(x,19.2,z);worldGroup.add(beacon);
 dynamicProps.push({obj:beacon,pulse:true});
 addCollider(x,z,3.8,3.8,6,'commtower');}
function fuelTank(x,z){const t=cyl(1.5,4.6,x,1.6,z,
 new THREE.MeshStandardMaterial({map:texMetal,color:0xa8adb2,roughness:.45,metalness:.6}),16);
 t.rotation.z=Math.PI/2;box(0.4,1.1,2.4,x-1.6,0.55,z,MAT.darkMetal);
 box(0.4,1.1,2.4,x+1.6,0.55,z,MAT.darkMetal);
 addCollider(x,z,4.8,3.1,3,'fueltank');return t;}
function deskSet(x,z,ry=0){box(2.2,0.12,1,x,0.78,z,MAT.metal,{ry});
 box(0.12,0.78,0.9,x-1,0.39,z,MAT.darkMetal,{ry});box(0.12,0.78,0.9,x+1,0.39,z,MAT.darkMetal,{ry});
 for(let i=-1;i<=1;i++){const s=box(0.95,0.6,0.06,x+i*1.05,1.25,z-0.32,MAT.screen,{collide:false});
  s.rotation.x=-0.1;box(0.09,0.34,0.09,x+i*1.05,0.98,z-0.32,MAT.darkMetal,{collide:false});}}
function seededRand(seed){let s=seed*9973+17;return()=>{s=(s*1103515245+12345)%2147483648;return s/2147483648;};}

const BOUND={x:38,zMin:-44,zMax:40};
let gateMesh=null,gateCollider=null,gateOpen=false;
const texCache={};
async function hdTexture(file,rx=8,ry=8){if(texCache[file])return texCache[file];
 try{const r=await fetch('hd/textures/'+file);if(!r.ok)return null;
  const url=URL.createObjectURL(await r.blob());
  const t=await new Promise(res=>new THREE.TextureLoader().load(url,res,undefined,()=>res(null)));
  if(t){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry);
   t.anisotropy=Math.min(MAX_ANISO,quality===2?16:8);if(THREE.SRGBColorSpace!==undefined)t.colorSpace=THREE.SRGBColorSpace;
   texCache[file]=t;}return t;}catch(e){return null;}}
async function applyThemeHD(def,idx){ // Medium/High: real PBR-ish ground/wall + sky
 if(!hdOn()){MAT.wall.map=texConcrete;MAT.wallDark.map=texConcrete;MAT.floor.map=texFloor;
  MAT.wall.normalMap=null;MAT.wallDark.normalMap=null;
  MAT.wall.needsUpdate=MAT.wallDark.needsUpdate=true;scene.background=new THREE.Color((THEMES[def.theme]||THEMES.base).fog);return;}
 const th=def.theme;
 const g=HD.textures['tex_'+th+'_ground'],gn=HD.textures['tex_'+th+'_ground_n'];
 const w=HD.textures['tex_'+th+'_wall'],wn=HD.textures['tex_'+th+'_wall_n'];
 if(g){const t=await hdTexture(g,16,16);if(t){MAT.floor.map=t;
   MAT.floor.normalMap=gn?await hdTexture(gn,16,16):null;MAT.floor.needsUpdate=true;}}
 if(w){const t=await hdTexture(w,3,1.4);if(t){MAT.wall.map=t;MAT.wallDark.map=t;
   const n=wn?await hdTexture(wn,3,1.4):null;MAT.wall.normalMap=n;MAT.wallDark.normalMap=n;
   MAT.wall.needsUpdate=MAT.wallDark.needsUpdate=true;}}
 const sky=HD.textures['sky_ch'+(Math.floor(idx/5)+1)];
 if(sky){const t=await hdTexture(sky,1,1);if(t){t.mapping=THREE.EquirectangularReflectionMapping;
   scene.background=t;scene.environment=t;}}}

// ---------- interior building kit (prison complex + distinct mission interiors) ----------
const signCache={};
function makeSign(text,x,y,z,ry=0,w=3.4,h=0.72,bg='#16202c',fg='#ffd166'){
 const key=text+bg+fg;
 if(!signCache[key])signCache[key]=canvasTex(512,112,(g,cw,ch)=>{
  g.fillStyle=bg;g.fillRect(0,0,cw,ch);g.strokeStyle=fg;g.lineWidth=6;g.strokeRect(6,6,cw-12,ch-12);
  g.fillStyle=fg;g.font='700 44px system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';
  g.fillText(text,cw/2,ch/2+2);});
 const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),
  new THREE.MeshStandardMaterial({map:signCache[key],emissive:0xffffff,emissiveMap:signCache[key],emissiveIntensity:0.35,roughness:.7}));
 m.position.set(x,y,z);m.rotation.y=ry;worldGroup.add(m);
 if(y>1.4){const dx=Math.cos(ry),dz=-Math.sin(ry);
  for(const sgn of [-1,1]){const px=x+dx*sgn*(w/2-0.25)-Math.sin(ry)*0.09,
    pz=z+dz*sgn*(w/2-0.25)-Math.cos(ry)*0.09;
   const post=new THREE.Mesh(new THREE.CylinderGeometry(0.045,0.045,y,6),MAT.darkMetal);
   post.position.set(px,y/2,pz);worldGroup.add(post);}}
 return m;}
function floorSlab(x,z,w,d,color,y=0.03){
 const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),
  new THREE.MeshStandardMaterial({map:texFloor,color:color||0x9aa0a6,roughness:.92}));
 m.rotation.x=-Math.PI/2;m.position.set(x,y,z);m.receiveShadow=true;worldGroup.add(m);return m;}
function wallH(x1,x2,z,gaps=[],h=3.4,mat){ // horizontal wall with door gaps [[cx,width]]
 let segs=[[x1,x2]];
 for(const [cx,gw] of gaps){const out=[];
  for(const [a,b] of segs){if(cx-gw/2>a)out.push([a,Math.min(b,cx-gw/2)]);
   if(cx+gw/2<b)out.push([Math.max(a,cx+gw/2),b]);}
  segs=out;}
 for(const [a,b] of segs)if(b-a>0.05)wallRun(a,z,b,z,h,mat||MAT.wall);
 for(const [cx,gw] of gaps)box(gw,Math.max(0.3,h-2.35),0.35,cx,2.35+(h-2.35)/2,z,mat||MAT.wall,{collide:false});}
function wallV(z1,z2,x,gaps=[],h=3.4,mat){
 let segs=[[z1,z2]];
 for(const [cz,gw] of gaps){const out=[];
  for(const [a,b] of segs){if(cz-gw/2>a)out.push([a,Math.min(b,cz-gw/2)]);
   if(cz+gw/2<b)out.push([Math.max(a,cz+gw/2),b]);}
  segs=out;}
 for(const [a,b] of segs)if(b-a>0.05)wallRun(x,a,x,b,h,mat||MAT.wall);
 for(const [cz,gw] of gaps)box(0.35,Math.max(0.3,h-2.35),gw,x,2.35+(h-2.35)/2,cz,mat||MAT.wall,{collide:false});}
function ceilSlab(x,z,w,d,y=3.55){box(w,0.22,d,x,y,z,MAT.roof,{collide:false});
 for(let bx=x-w/2+2;bx<x+w/2;bx+=4)box(0.28,0.3,d,bx,y-0.22,z,MAT.darkMetal,{collide:false});}
function lightFix(x,y,z,intensity=14,dist=13){
 box(1.5,0.09,0.42,x,y,z,MAT.lamp,{collide:false,noShadow:true});
 cyl(0.03,1.6,x-0.55,y+0.8,z,MAT.darkMetal,5);
 cyl(0.03,1.6,x+0.55,y+0.8,z,MAT.darkMetal,5);
 if(intensity>0){const p=new THREE.PointLight(0xffe3b0,intensity*1.9,dist*1.25,1.55);
  p.position.set(x,y-0.35,z);scene.add(p);levelLights.push(p);}}
function barsPanel(x,z,w,ry=0,h=3.1){
 const tex=canvasTex(256,256,(g,cw,ch)=>{g.clearRect(0,0,cw,ch);
  g.fillStyle='#20262d';for(let i=0;i<=8;i++)g.fillRect(i*30+6,0,9,ch);
  g.fillRect(0,18,cw,12);g.fillRect(0,ch-30,cw,12);g.fillRect(0,ch/2-6,cw,12);},Math.max(1,Math.round(w/1.4)),1);
 tex.transparent=true;
 const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),
  new THREE.MeshStandardMaterial({map:tex,transparent:true,alphaTest:0.35,side:THREE.DoubleSide,roughness:.45,metalness:.7}));
 m.position.set(x,h/2,z);m.rotation.y=ry;worldGroup.add(m);
 addCollider(x,z,ry?0.3:w,ry?w:0.3,h,'bars');return m;}
function bunkBed(x,z,ry=0){const g=new THREE.Group();
 const frame=MAT.darkMetal,mat1=new THREE.MeshStandardMaterial({color:0x5a6e52,roughness:1});
 for(const [dx,dz] of [[-1,-0.42],[1,-0.42],[-1,0.42],[1,0.42]]){
  const post=new THREE.Mesh(new THREE.CylinderGeometry(0.045,0.045,1.75,6),frame);
  post.position.set(dx,0.88,dz);g.add(post);}
 for(const y of [0.45,1.45]){const bed=new THREE.Mesh(new THREE.BoxGeometry(2.1,0.16,0.95),mat1);
  bed.position.y=y;bed.castShadow=true;g.add(bed);
  const pil=new THREE.Mesh(new THREE.BoxGeometry(0.5,0.13,0.65),
   new THREE.MeshStandardMaterial({color:0xd8d2c4,roughness:1}));
  pil.position.set(-0.72,y+0.14,0);g.add(pil);}
 g.position.set(x,0,z);g.rotation.y=ry;worldGroup.add(g);
 addCollider(x,z,ry?1.05:2.2,ry?2.2:1.05,1.7,'bunk');return g;}
function toiletUnit(x,z,ry=0){box(0.55,0.72,0.62,x,0.36,z,MAT.white,{ry});
 box(0.55,0.55,0.18,x,0.95,z-0.3,MAT.white,{collide:false});
 box(0.7,0.1,0.5,x+0.75,0.92,z,MAT.metal,{collide:false});
 cyl(0.04,0.42,x+0.75,1.15,z-0.18,MAT.metal,6);
 addCollider(x,z,0.65,0.7,0.8,'toilet');}
function showerUnit(x,z){box(0.12,2.3,1.15,x,1.15,z,MAT.wallDark);
 cyl(0.035,0.75,x+0.35,2.25,z,MAT.metal,6);
 const head=new THREE.Mesh(new THREE.CylinderGeometry(0.17,0.1,0.14,10),MAT.metal);
 head.position.set(x+0.62,2.12,z);worldGroup.add(head);
 box(0.7,0.05,0.7,x+0.55,0.04,z,new THREE.MeshStandardMaterial({color:0x3d454d,roughness:.5,metalness:.6}),{collide:false});}
function lockerRow(x,z,n=4,ry=0){for(let i=0;i<n;i++){
  const lx=ry?x:x+(i-(n-1)/2)*0.62,lz=ry?z+(i-(n-1)/2)*0.62:z;
  box(ry?0.45:0.58,1.85,ry?0.58:0.45,lx,0.93,lz,
   new THREE.MeshStandardMaterial({map:texMetal,color:i%2?0x5d6e7a:0x4c5a66,roughness:.55,metalness:.5}));
  box(ry?0.05:0.4,0.5,ry?0.4:0.05,lx+(ry?0.24:0),1.35,lz+(ry?0:0.24),MAT.darkMetal,{collide:false});}}
function tableBench(x,z,ry=0,food=false){
 box(ry?1.05:2.5,0.1,ry?2.5:1.05,x,0.76,z,
  new THREE.MeshStandardMaterial({map:texMetal,color:0x8a929a,roughness:.5,metalness:.45}));
 for(const s of [-1,1])box(ry?0.4:2.5,0.09,ry?2.5:0.4,
  x+(ry?s*0.78:0),0.46,z+(ry?0:s*0.78),MAT.metal);
 for(const [dx,dz] of [[-1,-0.4],[1,-0.4],[-1,0.4],[1,0.4]])
  cyl(0.045,0.76,x+(ry?dz:dx*1.05),0.38,z+(ry?dx*1.05:dz),MAT.darkMetal,6);
 if(food)for(let i=-1;i<=1;i++){const tx=x+(ry?0:i*0.75),tz=z+(ry?i*0.75:0);
  box(0.48,0.035,0.34,tx,0.83,tz,MAT.white,{collide:false});
  cyl(0.11,0.05,tx-0.1,0.87,tz,new THREE.MeshStandardMaterial({color:0xc8a165,roughness:1}),10);
  cyl(0.055,0.13,tx+0.14,0.9,tz+0.05,new THREE.MeshStandardMaterial({color:0x7ec8e2,roughness:.25}),8);}
 addCollider(x,z,ry?1.9:2.6,ry?2.6:1.9,0.85,'table');}
function weaponRack(x,z,ry=0,n=5){
 box(ry?0.35:2.6,2.05,ry?2.6:0.35,x,1.03,z,MAT.darkMetal);
 for(let i=0;i<n;i++){const off=(i-(n-1)/2)*0.46;
  const gx=ry?x+0.28:x+off,gz=ry?z+off:z+0.28;
  const gun=box(0.09,1.05,0.16,gx,1.05,gz,
   new THREE.MeshStandardMaterial({color:0x1c2126,roughness:.35,metalness:.75}),{collide:false});
  gun.rotation.z=ry?0:0.1;gun.rotation.x=ry?0.1:0;
  box(0.07,0.3,0.09,gx,0.62,gz,MAT.darkMetal,{collide:false});}
 makeSign('WEAPONS',x+(ry?0.22:0),2.3,z+(ry?0:0.22),ry?Math.PI/2:0,1.7,0.42,'#2a1414','#ffb3a0');}
function shelfRow(x,z,ry=0,n=4){for(let lvl=0;lvl<3;lvl++)
  box(ry?0.7:3.2,0.09,ry?3.2:0.7,x,0.45+lvl*0.72,z,MAT.metal,{collide:lvl===0});
 for(let i=0;i<n;i++){const off=(i-(n-1)/2)*0.78;
  crateStack(x+(ry?0:off),z+(ry?off:0),ry,1+((i+lvlSeed(i))%2));}
 function lvlSeed(i){return i%2;}}
function serverRack(x,z,ry=0){box(ry?0.8:1.1,2.15,ry?1.1:0.8,x,1.08,z,MAT.darkMetal);
 for(let i=0;i<6;i++)box(ry?0.06:0.9,0.16,ry?0.9:0.06,
  x+(ry?0.43:0),0.35+i*0.32,z+(ry?0:0.43),
  i%2?MAT.screen:new THREE.MeshStandardMaterial({color:0x10202e,emissive:0x2266aa,emissiveIntensity:1.2}),
  {collide:false});}
function sofaUnit(x,z,ry=0,color=0x4a5d6e){
 const m=new THREE.MeshStandardMaterial({color,roughness:1});
 box(ry?0.95:2.3,0.55,ry?2.3:0.95,x,0.42,z,m);
 box(ry?0.28:2.3,0.85,ry?2.3:0.28,x+(ry?-0.38:0),0.85,z+(ry?0:-0.38),m,{collide:false});
 for(const s of [-1,1])box(ry?0.95:0.3,0.75,ry?0.3:0.95,
  x+(ry?0:s*1.05),0.62,z+(ry?s*1.05:0),m,{collide:false});}
function bedUnit(x,z,ry=0){box(ry?1.5:2.2,0.5,ry?2.2:1.5,x,0.35,z,MAT.white);
 box(ry?1.4:1.7,0.16,ry?1.7:1.4,x+(ry?0:0.18),0.66,z+(ry?0.18:0),
  new THREE.MeshStandardMaterial({color:0x7a8aa0,roughness:1}),{collide:false});
 box(ry?1.15:0.55,0.16,ry?0.55:1.15,x+(ry?0:-0.78),0.68,z+(ry?-0.78:0),
  new THREE.MeshStandardMaterial({color:0xe8e2d4,roughness:1}),{collide:false});}
function counterRow(x,z,w,ry=0){box(ry?0.9:w,1.08,ry?w:0.9,x,0.54,z,
  new THREE.MeshStandardMaterial({map:texMetal,color:0x9aa4ae,roughness:.45,metalness:.5}));
 box(ry?1.05:w+0.15,0.08,ry?w+0.15:1.05,x,1.12,z,MAT.white,{collide:false});}
function machineUnit(x,z,ry=0,color=0x5d6e5a){
 box(ry?1.4:2.6,1.7,ry?2.6:1.4,x,0.85,z,
  new THREE.MeshStandardMaterial({map:texMetal,color,roughness:.55,metalness:.55}));
 cyl(0.42,0.5,x,1.95,z,MAT.darkMetal,12);
 box(ry?0.08:1.2,0.7,ry?1.2:0.08,x+(ry?0.74:0),1.15,z+(ry?0:0.74),MAT.screen,{collide:false});}
function truckProp(x,z,ry=0,color=0x5d6148){
 const g=new THREE.Group();
 const cab=new THREE.Mesh(new THREE.BoxGeometry(2.1,1.9,2.2),
  new THREE.MeshStandardMaterial({map:texMetal,color,roughness:.5,metalness:.45}));
 cab.position.set(3.4,1.25,0);cab.castShadow=true;g.add(cab);
 const shield=new THREE.Mesh(new THREE.BoxGeometry(0.1,0.8,1.9),MAT.glass);
 shield.position.set(4.48,1.55,0);g.add(shield);
 const bed=new THREE.Mesh(new THREE.BoxGeometry(5.6,2.15,2.45),
  new THREE.MeshStandardMaterial({map:texMetal,color:0x6e7a68,roughness:.7,metalness:.35}));
 bed.position.set(-0.7,1.55,0);bed.castShadow=true;g.add(bed);
 for(const [wx,wz] of [[3.4,-1.15],[3.4,1.15],[-2.2,-1.2],[-2.2,1.2],[-0.6,-1.2],[-0.6,1.2]]){
  const wheel=new THREE.Mesh(new THREE.CylinderGeometry(0.52,0.52,0.32,14),MAT.darkMetal);
  wheel.rotation.x=Math.PI/2;wheel.position.set(wx,0.52,wz);g.add(wheel);}
 g.position.set(x,0,z);g.rotation.y=ry;worldGroup.add(g);
 addCollider(x,z,Math.abs(Math.cos(ry))*8.6+2.2,Math.abs(Math.sin(ry))*8.6+2.2,2.7,'truck');
 return g;}
function craneProp(x,z,ry=0){const g=new THREE.Group();
 for(const [dx,dz] of [[-1.6,-1.6],[1.6,-1.6],[-1.6,1.6],[1.6,1.6]]){
  const leg=new THREE.Mesh(new THREE.BoxGeometry(0.42,13,0.42),MAT.red);
  leg.position.set(dx,6.5,dz);leg.castShadow=true;g.add(leg);}
 const beam=new THREE.Mesh(new THREE.BoxGeometry(17,0.7,0.8),MAT.red);
 beam.position.set(2,13.2,0);beam.castShadow=true;g.add(beam);
 const cab=new THREE.Mesh(new THREE.BoxGeometry(1.8,1.7,1.8),MAT.white);
 cab.position.set(-1,11.8,0);g.add(cab);
 const cable=new THREE.Mesh(new THREE.CylinderGeometry(0.035,0.035,7.5,6),MAT.darkMetal);
 cable.position.set(7.5,9.4,0);g.add(cable);
 const hook=new THREE.Mesh(new THREE.BoxGeometry(1.4,0.5,1.4),MAT.darkMetal);
 hook.position.set(7.5,5.5,0);g.add(hook);
 g.position.set(x,0,z);g.rotation.y=ry;worldGroup.add(g);
 addCollider(x,z,4,4,8,'crane');return g;}
function shipProp(x,z,ry=0,military=false){
 const g=new THREE.Group();
 const hull=new THREE.Mesh(new THREE.BoxGeometry(30,4.6,7),
  new THREE.MeshStandardMaterial({map:texMetal,color:military?0x3d4a52:0x5a3a34,roughness:.6,metalness:.5}));
 hull.position.y=2.1;hull.castShadow=true;g.add(hull);
 const bow=new THREE.Mesh(new THREE.CylinderGeometry(3.5,3.5,4.6,3),hull.material);
 bow.position.set(16.5,2.1,0);bow.rotation.y=Math.PI;g.add(bow);
 const deck=new THREE.Mesh(new THREE.BoxGeometry(29,0.35,6.6),MAT.darkMetal);
 deck.position.y=4.55;g.add(deck);
 const bridge=new THREE.Mesh(new THREE.BoxGeometry(5,5.2,6),MAT.white);
 bridge.position.set(-11,7.2,0);bridge.castShadow=true;g.add(bridge);
 for(let i=0;i<4;i++){const c=new THREE.Mesh(new THREE.BoxGeometry(5.6,2.4,2.3),
   new THREE.MeshStandardMaterial({map:texMetal,color:[0x7a4a34,0x4a5d6e,0x5d6148,0x6e3a4a][i],roughness:.65,metalness:.4}));
  c.position.set(-4+i*5.9,5.95,(i%2?1.35:-1.35));c.castShadow=true;g.add(c);}
 const mast=new THREE.Mesh(new THREE.CylinderGeometry(0.09,0.09,7,8),MAT.darkMetal);
 mast.position.set(-11,12.5,0);g.add(mast);
 g.position.set(x,0,z);g.rotation.y=ry;worldGroup.add(g);
 addCollider(x,z,Math.abs(Math.cos(ry))*32+6,Math.abs(Math.sin(ry))*32+6,5,'ship');
 return g;}

// ---------- Mission 1 / 18: real prison compound ----------
const EXTRA_OBJ=[
 [{type:'collect',n:2,text:'Search the outer offices and collect the prison records'},
  {type:'reach',at:[29,15],text:'Cross the outer yard to the east workshop'}],
 [{type:'reach',at:[-29,-8],text:'Scout the ridge outpost on the west side'},
  {type:'collect',n:2,text:'Collect the patrol maps from the outpost buildings'},
  {type:'eliminate',n:3,text:'Clear the ridge patrol'}],
 [{type:'collect',n:3,text:'Collect the cargo manifests from the dock offices'},
  {type:'interact',at:[29,-8],text:'Disable the dock cameras from the equipment store'},
  {type:'eliminate',n:3,text:'Clear the east dock'}],
 [{type:'reach',at:[-29,15],text:'Search the west storage yard'},
  {type:'collect',n:2,text:'Collect the warehouse inventory files'},
  {type:'eliminate',n:3,text:'Clear the storage yard guards'}],
 [{type:'collect',n:2,text:'Search the guest wings for Ivan\'s payment records'},
  {type:'interact',at:[-29,-30],text:'Disable the guest wing cameras'},
  {type:'eliminate',n:3,text:'Clear the villa grounds patrol'}],
 [{type:'reach',at:[29,-8],text:'Search the service apron buildings'},
  {type:'collect',n:2,text:'Collect the flight logs from the service offices'},
  {type:'eliminate',n:3,text:'Secure the service apron'}],
 [{type:'reach',at:[-29,15],text:'Take the west valley post'},
  {type:'collect',n:2,text:'Collect the convoy route documents'},
  {type:'eliminate',n:3,text:'Clear the valley posts'}],
 [{type:'collect',n:2,text:'Search the outer houses for the hostage list'},
  {type:'interact',at:[29,15],text:'Free the prisoners in the east workshop'},
  {type:'eliminate',n:3,text:'Clear the outer houses'}],
 [{type:'reach',at:[-29,-8],text:'Explore the west side galleries'},
  {type:'collect',n:2,text:'Collect the tunnel cargo records'},
  {type:'eliminate',n:3,text:'Clear the side galleries'}],
 [{type:'reach',at:[29,15],text:'Search the freight yard workshop'},
  {type:'collect',n:2,text:'Collect the weapons shipment papers'},
  {type:'eliminate',n:3,text:'Clear the freight yard'}],
 [{type:'collect',n:2,text:'Search the service wings for the hit squad orders'},
  {type:'interact',at:[-29,-30],text:'Disable the service wing cameras'},
  {type:'eliminate',n:3,text:'Clear the service wings'}],
 [{type:'collect',n:2,text:'Search the office wings for the account files'},
  {type:'reach',at:[29,-30],text:'Check the security office on the east side'},
  {type:'eliminate',n:2,text:'Clear the office wing guards'}],
 [{type:'reach',at:[-29,15],text:'Secure the generator yard guard post'},
  {type:'collect',n:2,text:'Collect the transmitter codes'},
  {type:'eliminate',n:3,text:'Clear the generator yard'}],
 [{type:'collect',n:2,text:'Save the archive wing files before they burn'},
  {type:'interact',at:[29,-8],text:'Disable the archive wing cameras'},
  {type:'eliminate',n:3,text:'Clear the archive wings'}],
 [{type:'collect',n:3,text:'Collect the production orders from the store yards'},
  {type:'reach',at:[-29,-30],text:'Search the records office'},
  {type:'eliminate',n:3,text:'Clear the store yards'}],
 [{type:'reach',at:[-29,15],text:'Search the west beach huts'},
  {type:'collect',n:2,text:'Collect the meeting payment records'},
  {type:'eliminate',n:3,text:'Clear the beach patrol'}],
 [{type:'collect',n:3,text:'Collect the final shipment manifests'},
  {type:'interact',at:[-29,-30],text:'Disable the west dock cameras'},
  {type:'eliminate',n:3,text:'Clear the west dock'}],
 [{type:'collect',n:2,text:'Search the outer offices for the prisoner list'},
  {type:'reach',at:[29,15],text:'Take the east workshop'},
  {type:'eliminate',n:3,text:'Clear the outer yard patrol'}],
 [{type:'reach',at:[29,-8],text:'Search the equipment store for the server keys'},
  {type:'collect',n:2,text:'Save the backup network files'},
  {type:'eliminate',n:3,text:'Clear the side galleries'}],
 [{type:'collect',n:2,text:'Collect Damian\'s escape plan from the service offices'},
  {type:'eliminate',n:3,text:'Clear the service apron elite patrol'}]];
MISSIONS_DEF.forEach((def,i)=>{const extra=EXTRA_OBJ[i];if(!extra)return;
 const bossIdx=def.obj.findIndex(o=>o.type==='boss');
 const at=bossIdx>=0?bossIdx:def.obj.length-1;
 def.obj.splice(at,0,...extra);});
function buildPrisonComplex(mainBase=false){
 const H=5.3;
 floorSlab(0,-16,52,30,0x8f969e,0.025);          // interior concrete
 floorSlab(0,14.5,52,33,0x6d7278,0.02);          // courtyard asphalt
 floorSlab(-16,14,17,20,0x7a7f72,0.035);         // exercise yard
 floorSlab(16,15,19,24,0x565b61,0.035);          // parking
 // main building shell (north half), south facade with 3 doors
 wallH(-25,25,-31,[],H,MAT.wallDark);
 wallV(-31,-2,-25,[],H,MAT.wallDark);
 wallV(-31,-2,25,[],H,MAT.wallDark);
 wallH(-25,25,-2,[[-11,2.4],[0,2.6],[16,2.6]],H,MAT.wall);
 ceilSlab(-16,-21.5,18,19,5.45);ceilSlab(9.5,-16,31,29,5.45);
 for(let x=-22;x<=22;x+=4.4){ // facade windows, upper floor
  const frame=new THREE.Mesh(new THREE.PlaneGeometry(1.32,1.52),MAT.darkMetal);
  frame.position.set(x,3.95,-1.815);worldGroup.add(frame);
  const win=new THREE.Mesh(new THREE.PlaneGeometry(1.15,1.35),
   (x*7%3<1)?MAT.windowLit:MAT.glass);
  win.position.set(x,3.95,-1.8);worldGroup.add(win);
  box(0.07,1.35,0.04,x,3.95,-1.79,MAT.darkMetal,{collide:false});
  box(1.3,0.12,0.14,x,3.22,-1.78,MAT.darkMetal,{collide:false});}
 makeSign(mainBase?'MAIN BASE — CELL BLOCK':'SECRET BASE PRISON',0,4.85,-1.76,0,9,0.95);
 makeSign('CELL BLOCK A',-11,3.1,-1.76,0,4.2,0.65);
 makeSign('CAFETERIA',16,3.1,-1.76,0,4.2,0.65,'#14301e','#b8ffc8');
 // ---- cell block (west): two rows of cells, corridor, upper gallery ----
 wallV(-30,-13,-8,[[-21,2.2]],H,MAT.wall);
 wallH(-25,-8,-13,[[-12,2.2]],H,MAT.wall);
 for(const px of [-21,-17,-13,-9]){wallV(-30,-24,px,[],3.4,MAT.wallDark);
  wallV(-18,-13,px,[],3.4,MAT.wallDark);}
 // north cell fronts (Mark's cell door is interactive, built in setup)
 wallH(-25,-8,-24,[[-23,1.3],[-18.2,1.35],[-15,1.3],[-11,1.3]],3.4,MAT.wallDark);
 wallH(-25,-8,-18,[[-23,1.3],[-19,1.3],[-15,1.3],[-11,1.3]],3.4,MAT.wallDark);
 for(const dx of [-23,-15,-11])barsPanel(dx,-24,1.3);
 for(const dx of [-23,-19,-15,-11])barsPanel(dx,-18,1.3);
 const cellCenters=[-23,-19,-15,-11];
 cellCenters.forEach((cx,i)=>{
  bunkBed(cx-0.9,-28.9);toiletUnit(cx+1.25,-29.2);
  bunkBed(cx-0.9,-14.2);toiletUnit(cx+1.25,-16.9);
  makeSign('CELL '+(i+1),cx,2.85,-23.78,0,1.5,0.42,'#1a222c','#cfd8e2');
  makeSign('CELL '+(i+5),cx,2.85,-18.22,Math.PI,1.5,0.42,'#1a222c','#cfd8e2');});
 // upper gallery + railings + upper cell doors (visual second tier)
 box(16.6,0.18,1.15,-16.5,3.42,-23.35,MAT.metal,{collide:false});
 box(16.6,0.18,1.15,-16.5,3.42,-18.65,MAT.metal,{collide:false});
 for(let x=-24.4;x<-8.4;x+=1.7){cyl(0.03,0.95,x,3.95,-22.85,MAT.darkMetal,5);
  cyl(0.03,0.95,x,3.95,-19.15,MAT.darkMetal,5);}
 box(16.6,0.07,0.07,-16.5,4.42,-22.85,MAT.darkMetal,{collide:false});
 box(16.6,0.07,0.07,-16.5,4.42,-19.15,MAT.darkMetal,{collide:false});
 for(let gx=-24;gx<=-9;gx+=3.75){cyl(0.07,3.42,gx,1.71,-22.85,MAT.darkMetal,6);
  cyl(0.07,3.42,gx,1.71,-19.15,MAT.darkMetal,6);}
 for(const cx of cellCenters){
  const up1=barsPanel(cx,-24,1.3);up1.position.y=4.35;removeCollider(colliders[colliders.length-1]);
  const up=barsPanel(cx,-18,1.3);up.position.y=4.35;removeCollider(colliders[colliders.length-1]);}
 for(let i=0;i<7;i++)box(1.5,0.16,0.42,-9.3,0.25+i*0.48,-19.6+i*0.42,MAT.metal,{collide:i===0});
 makeSign('CELL BLOCK A — NO TALKING',-16.5,3.05,-23.8,0,6.4,0.62);
 lightFix(-21,3.3,-21,13,12);lightFix(-11,3.3,-21,13,12);
 // ---- control room (north center) ----
 wallV(-31,-20,-6,[],H,MAT.wall);wallV(-31,-20,7,[[-24,2]],H,MAT.wall);
 wallH(-6,7,-20,[[0,2.4]],H,MAT.wall);
 deskSet(-3.4,-28.6);deskSet(3.4,-28.6);deskSet(0,-23.5);
 box(7.5,2.5,0.18,0,2.5,-30.55,MAT.screen,{collide:false});
 for(let i=-2;i<=2;i++)box(1.3,0.95,0.06,i*1.5,2.5,-30.42,
  new THREE.MeshStandardMaterial({color:0x0d2436,emissive:i%2?0x1d6a8a:0x1d7a4a,emissiveIntensity:1.3}),{collide:false});
 lockerRow(-5.2,-24,3,1);makeSign('CONTROL ROOM',0,3.25,-19.78,0,4.6,0.66,'#10222e','#a8e2ff');
 makeSign('CAMERAS / ALARM',0,3.3,-30.4,0,4.4,0.6,'#2a1414','#ffb3a0');
 lightFix(0,3.4,-25.5,15,13);
 // ---- armory + archive (north east) ----
 wallH(7,25,-20,[[16,2.4]],H,MAT.wall);
 wallV(-31,-20,14,[[-25.5,2]],H,MAT.wallDark);
 weaponRack(17.5,-30.2,0,6);weaponRack(22.5,-30.2,0,5);
 weaponRack(24.4,-25,1,6);weaponRack(17.5,-20.9,0,5);
 crateStack(20.5,-27.5,0.2,3);crateStack(23,-22.5,-0.3,2);
 barrel(15.2,-29.2,0x5d6148);barrel(16,-29.2,0x6e3a2e);
 lockerRow(10.5,-30.2,5);shelfRow(10.5,-24,1,4);deskSet(11,-21.8);
 makeSign('ARMORY',19.5,3.3,-20.24,Math.PI,4.2,0.66,'#2a1414','#ffb3a0');
 makeSign('ARCHIVE',10.5,3.1,-20.24,Math.PI,3.4,0.6);
 lightFix(19.5,3.4,-25.5,15,13);lightFix(10.5,3.4,-25.5,11,11);
 // ---- cafeteria: food & water (east) ----
 wallV(-19,-2,7,[[-10,2.4]],H,MAT.wall);
 counterRow(16,-18.2,13);counterRow(23.8,-13,8,1);
 for(let i=0;i<6;i++){cyl(0.3,0.16,11+i*2,1.25,-18.2,
   new THREE.MeshStandardMaterial({color:[0xc8a165,0x9ab86a,0xb86a4a][i%3],roughness:1}),12);
  cyl(0.09,0.24,11.6+i*2,1.28,-17.85,new THREE.MeshStandardMaterial({color:0x7ec8e2,roughness:.2}),8);}
 for(const tx of [11,16,21])for(const tz of [-14.5,-10,-5.5])tableBench(tx,tz,0,true);
 // water station
 box(1.5,1.15,0.8,24,0.58,-4.2,MAT.metal);
 cyl(0.3,0.75,23.7,1.55,-4.2,new THREE.MeshStandardMaterial({color:0x7ec8e2,roughness:.2,transparent:true,opacity:.75}),12);
 cyl(0.3,0.75,24.35,1.55,-4.2,new THREE.MeshStandardMaterial({color:0x7ec8e2,roughness:.2,transparent:true,opacity:.75}),12);
 makeSign('CAFETERIA — FOOD & WATER',16,3.35,-19.75,0,7,0.72,'#14301e','#b8ffc8');
 makeSign('WATER',24,2.5,-3.72,0,1.8,0.5,'#102a3a','#a8e2ff');
 lightFix(12,3.4,-11,14,13);lightFix(20,3.4,-11,14,13);
 // ---- showers / toilets + guard room (west) ----
 wallH(-25,-8,-12,[[-12,2.2]],H,MAT.wall);
 wallV(-12,-2,-16,[[-7,2.2]],H,MAT.wallDark);
 wallV(-12,-2,-8,[[-7,2.2]],H,MAT.wall);
 for(let i=0;i<4;i++)showerUnit(-24.4,-10.5+i*2.2);
 for(let i=0;i<3;i++)toiletUnit(-22.5+i*2.4,-3.4);
 lockerRow(-19,-11.4,5);benchRow(-20.5,-7);
 makeSign('SHOWERS',-20.5,3.1,-11.78,0,3.6,0.6,'#102a3a','#a8e2ff');
 lockerRow(-14.8,-11.4,4);bunkBed(-13.5,-4.2);bunkBed(-10.5,-4.2);
 tableBench(-11.5,-8.5,0,true);deskSet(-9.5,-10.8);
 makeSign('GUARD ROOM',-12,3.1,-11.78,0,4.2,0.62);
 lightFix(-20.5,3.3,-7,12,11);lightFix(-12,3.3,-7,12,11);
 // ---- central hall ----
 for(const [px,pz] of [[-4,-16],[4,-16],[-4,-8],[4,-8]]){
  box(0.65,H,0.65,px,H/2,pz,MAT.wallDark);}
 makeSign('SECURITY CHECKPOINT',0,3.5,-19.75,0,6.4,0.7,'#241a08','#ffd166');
 sandbags(-3.4,-13.5,0);sandbags(3.4,-13.5,0);
 deskSet(0,-15.5);crateStack(-5.6,-4.5,0.3,2);crateStack(5.6,-4.5,-0.2,2);
 lightFix(0,3.6,-14,15,14);lightFix(0,3.6,-6,15,14);
 // ---- courtyard: exercise yard, parking, gate, towers ----
 fenceRun(-24,4,-8,4);fenceRun(-24,4,-24,24);fenceRun(-8,4,-8,24);
 fenceRun(-24,24,-17,24);fenceRun(-14,24,-8,24);
 // basketball hoop + pull-up bars + benches
 cyl(0.07,3.4,-16,1.7,6,MAT.darkMetal,8);
 box(1.5,1.05,0.08,-16,3.25,6.35,MAT.white,{collide:false});
 const hoop=new THREE.Mesh(new THREE.TorusGeometry(0.3,0.035,8,18),MAT.red);
 hoop.rotation.x=Math.PI/2;hoop.position.set(-16,2.85,6.75);worldGroup.add(hoop);
 for(const bx of [-21,-18.5]){cyl(0.05,2.3,bx-0.8,1.15,18,MAT.darkMetal,6);
  cyl(0.05,2.3,bx+0.8,1.15,18,MAT.darkMetal,6);
  const bar=cyl(0.04,1.7,bx,2.3,18,MAT.metal,6);bar.rotation.z=Math.PI/2;}
 benchRow(-16,11);benchRow(-20,21.5);tableBench(-11,17,0,false);
 makeSign('EXERCISE YARD',-16,2.6,3.78,0,4.6,0.62);
 // parking bays east
 for(let i=0;i<4;i++){const px=10.5+i*4.6;
  box(0.14,0.04,7,px,0.06,19,new THREE.MeshStandardMaterial({color:0xd8dde2,roughness:.8}),{collide:false});}
 makeSign('VEHICLE PARKING',16,2.7,3.2,0,5,0.62);
 crateStack(22,7,0.4,3);barrel(9,8);barrel(9.8,8.4,0x6e3a2e);sandbags(7.5,20,0.5);
 // main gate booths + barriers + sign (gate mesh itself is built by buildLevel)
 box(2.2,2.7,2.2,-5.6,1.35,28.6,MAT.wallDark);box(2.2,2.7,2.2,5.6,1.35,28.6,MAT.wallDark);
 box(2.5,0.25,2.5,-5.6,2.85,28.6,MAT.roof,{collide:false});
 box(2.5,0.25,2.5,5.6,2.85,28.6,MAT.roof,{collide:false});
 for(const bx of [-5.6,5.6]){const win=new THREE.Mesh(new THREE.PlaneGeometry(1.5,0.9),MAT.lamp);
  win.position.set(bx,1.8,27.45);win.rotation.y=Math.PI;worldGroup.add(win);}
 makeSign('MAIN GATE — AUTHORIZED VEHICLES ONLY',0,4.6,30.6,Math.PI,9.5,0.85,'#241a08','#ffd166');
 sandbags(-4.6,25.5,0.25);sandbags(4.6,25.5,-0.25);
 crateStack(-8.5,27.5,0.3,2);crateStack(8.5,27.5,-0.3,2);
 // service tunnel (smart alternative exit) in west wall
 box(0.5,2.9,2.6,-24.8,1.45,18,new THREE.MeshStandardMaterial({color:0x0a0d10,roughness:1}),{collide:false});
 box(0.35,3.3,3.1,-24.95,1.65,18,MAT.darkMetal,{collide:false});
 box(0.5,2.9,2.6,-24.75,1.45,18,new THREE.MeshStandardMaterial({color:0x05070a,roughness:1}),{collide:false});
 makeSign('SERVICE TUNNEL',-24.55,3.35,18,Math.PI/2,3.6,0.6,'#241a08','#ffd166');
 lampPost(-23,15,4.6,20,14);
 watchTower(-23.5,-0.5);watchTower(23.5,-0.5);watchTower(-23.5,27);watchTower(23.5,27);
 lampPost(-6,12);lampPost(6,12);lampPost(0,22);
 // barbed-wire hint along perimeter top
 for(let x=-26;x<=26;x+=4.4){const s=new THREE.Mesh(new THREE.TorusGeometry(0.42,0.035,6,14),MAT.darkMetal);
  s.position.set(x,4.55,-33);worldGroup.add(s);
  const s2=s.clone();s2.position.z=31;worldGroup.add(s2);}
}
function benchRow(x,z){box(3.2,0.12,0.55,x,0.52,z,MAT.metal);
 box(3.2,0.5,0.1,x,0.85,z-0.28,MAT.metal,{collide:false});
 for(const s of [-1,1])box(0.12,0.52,0.5,x+s*1.4,0.26,z,MAT.darkMetal,{collide:false});
 addCollider(x,z,3.3,0.75,0.65,'bench');}

// ---------- distinct interiors / landmarks for every mission ----------
function buildWarehouseInterior(){
 floorSlab(0,-16,52,32,0x7d838a,0.025);
 wallH(-25,25,-31,[],6,MAT.metal);wallV(-31,-1,-25,[],6,MAT.metal);
 wallV(-31,-1,25,[],6,MAT.metal);
 wallH(-25,25,-1,[[-14,4.5],[0,5],[14,4.5]],6,MAT.metal);
 ceilSlab(0,-16,50,30,6.15);
 makeSign('COASTAL WAREHOUSE — BAY 3',0,4.6,-0.78,0,9,0.9);
 for(const sx of [-19,-11,11,19]){shelfRow(sx,-22,1,5);shelfRow(sx,-12,1,5);}
 for(const sx of [-15,0,15])shelfRow(sx,-27,0,5);
 // office mezzanine east
 wallV(-31,-18,14,[[-24,2.2]],3.6,MAT.wall);
 deskSet(19,-27);deskSet(19,-22);lockerRow(23.8,-20,4,1);
 makeSign('OFFICE',19,3.1,-17.8,0,3.2,0.58);
 counterRow(-16,-4,8);crateStack(-6,-6,0.3,3);crateStack(6,-6,-0.2,3);
 lightFix(-14,4.2,-18,16,16);lightFix(0,4.2,-18,16,16);lightFix(14,4.2,-18,16,16);
 makeSign('LOADING DOCK',0,3.4,2.5,0,5.4,0.66,'#241a08','#ffd166');
}
function buildVillaInterior(){
 floorSlab(0,-20,34,22,0xb8a888,0.03);
 wallH(-15,15,-30,[],5.2,MAT.wall);wallV(-30,-10,-15,[],5.2,MAT.wall);
 wallV(-30,-10,15,[],5.2,MAT.wall);
 wallH(-15,15,-10,[[0,3]],5.2,MAT.wall);
 wallV(-30,-19,-5,[[-24,2.2]],3.6,MAT.wall);
 wallV(-30,-19,6,[[-24,2.2]],3.6,MAT.wall);
 wallH(-15,15,-19,[[-10,2.2],[0.5,2.6],[10.5,2.2]],3.6,MAT.wall);
 ceilSlab(0,-20,30,20,5.35);
 sofaUnit(-10,-24,0,0x6e4a3a);sofaUnit(10.5,-24,0,0x3a5d6e);
 tableBench(-10,-14.5,0,true);deskSet(0.5,-27);lockerRow(13.8,-27,3,1);
 bedUnit(-10,-27.5);bedUnit(10.5,-14.5);
 counterRow(-11,-11.5,6);makeSign("IVAN KROLL'S VILLA",0,4.3,-9.78,0,7.5,0.82,'#241a08','#ffd166');
 makeSign('OFFICE',0.5,3.1,-18.78,0,3,0.55);
 lightFix(-10,3.4,-20,14,13);lightFix(0,3.4,-20,14,13);lightFix(10,3.4,-20,14,13);
 for(let x=-12;x<=12;x+=4){const win=new THREE.Mesh(new THREE.PlaneGeometry(1.5,1.8),MAT.lamp);
  win.position.set(x,3.4,-9.8);worldGroup.add(win);}
}
function buildHotelInterior(){
 floorSlab(0,-18,44,26,0x9a8a7a,0.03);
 wallH(-21,21,-31,[],8,MAT.wall);wallV(-31,-6,-21,[],8,MAT.wall);
 wallV(-31,-6,21,[],8,MAT.wall);
 wallH(-21,21,-6,[[0,4]],8,MAT.wall);
 ceilSlab(0,-18.5,42,25,8.15);
 // lobby: reception, sofas, pillars, chandelier
 counterRow(0,-27,11);makeSign('HOTEL — RECEPTION',0,4.2,-30.7,0,7.5,0.85,'#241a08','#ffd166');
 makeSign('GRAND HOTEL',0,6.2,-5.78,0,8,0.95,'#241a08','#ffd166');
 sofaUnit(-9,-16,0,0x6e3a4a);sofaUnit(9,-16,0,0x3a4a6e);sofaUnit(0,-10,0,0x5d6148);
 for(const [px,pz] of [[-12,-22],[12,-22],[-12,-10],[12,-10]])
  cyl(0.45,8,px,4,pz,MAT.white,14),addCollider(px,pz,0.95,0.95,8,'pillar');
 const chand=new THREE.Mesh(new THREE.TorusGeometry(1.7,0.12,8,24),MAT.lamp);
 chand.rotation.x=Math.PI/2;chand.position.set(0,5.6,-17);worldGroup.add(chand);
 cyl(0.035,2.6,0,6.9,-17,MAT.darkMetal,6);
 lightFix(0,5.2,-17,20,18);lightFix(-12,3.6,-17,13,13);lightFix(12,3.6,-17,13,13);
 // guest-room corridor wings (visual doors)
 for(const s of [-1,1])for(let i=0;i<4;i++){
  box(0.12,2.4,1.15,s*20.7,1.2,-26+i*5,MAT.darkMetal,{collide:false});
  makeSign('ROOM '+(101+i+(s>0?10:0)),s*20.6,2.75,-26+i*5,s>0?-Math.PI/2:Math.PI/2,1.7,0.42);}
 makeSign('LOBBY',0,3.4,-5.78,0,3.4,0.62);
}
function buildBankInterior(){
 floorSlab(0,-18,44,26,0xaeb6bc,0.03);
 wallH(-21,21,-31,[],7,MAT.wall);wallV(-31,-6,-21,[],7,MAT.wall);
 wallV(-31,-6,21,[],7,MAT.wall);
 wallH(-21,21,-6,[[0,4.5]],7,MAT.wall);
 ceilSlab(0,-18.5,42,25,7.15);
 counterRow(-9,-19,12);counterRow(9,-19,12);
 makeSign('BANK — MAIN HALL',0,4.6,-30.7,0,8,0.9,'#10222e','#a8e2ff');
 makeSign('CENTRAL BANK',0,5.8,-5.78,0,8,0.95,'#10222e','#a8e2ff');
 deskSet(-12,-12);deskSet(12,-12);sofaUnit(-16,-9,0,0x33404e);sofaUnit(16,-9,0,0x33404e);
 // vault room north center with round steel door
 wallV(-31,-24,-6,[],4.2,MAT.wallDark);wallV(-31,-24,6,[],4.2,MAT.wallDark);
 wallH(-6,6,-24,[[0,2.6]],4.2,MAT.wallDark);
 const vault=new THREE.Mesh(new THREE.CylinderGeometry(1.65,1.65,0.45,24),MAT.metal);
 vault.rotation.x=Math.PI/2;vault.position.set(0,1.85,-29.6);worldGroup.add(vault);
 const wheel=new THREE.Mesh(new THREE.TorusGeometry(0.55,0.07,8,20),MAT.darkMetal);
 wheel.position.set(0,1.85,-29.3);worldGroup.add(wheel);
 for(const sx of [-4.4,4.4])shelfRow(sx,-27.5,1,3);
 makeSign('VAULT',0,3.7,-23.78,0,3.2,0.62,'#241a08','#ffd166');
 lightFix(0,4,-15,18,17);lightFix(-13,3.6,-15,13,13);lightFix(13,3.6,-15,13,13);
}
function buildOfficeInterior(){
 floorSlab(0,-18,44,26,0x8a97a5,0.03);
 wallH(-21,21,-31,[],7,MAT.wall);wallV(-31,-6,-21,[],7,MAT.wall);
 wallV(-31,-6,21,[],7,MAT.wall);
 wallH(-21,21,-6,[[0,4]],7,MAT.wall);
 ceilSlab(0,-18.5,42,25,7.15);
 makeSign('THE DAILY TRUTH — NEWSROOM',0,4.6,-30.7,0,10,0.9,'#10222e','#a8e2ff');
 makeSign('THE DAILY TRUTH',0,5.8,-5.78,0,9,0.95,'#10222e','#a8e2ff');
 for(const dx of [-14,-7,0,7,14])for(const dz of [-24,-17,-10])deskSet(dx,dz);
 for(const sx of [-18,18]){serverRack(sx,-27);serverRack(sx,-24.5);shelfRow(sx,-14,1,4);}
 wallV(-31,-22,9,[[-26,2.2]],3.6,MAT.wall);
 deskSet(15,-28);sofaUnit(15,-23.5,0,0x4a3a5e);
 makeSign("SARAH HALE — EDITOR",15,3.1,-21.8,0,5,0.6);
 lightFix(-10,3.8,-17,15,15);lightFix(5,3.8,-17,15,15);lightFix(15,3.4,-26,12,11);
}
function buildFactoryInterior(idx){
 const heart=idx===18;
 floorSlab(0,-16,52,32,0x6d6a62,0.025);
 wallH(-25,25,-31,[],7,MAT.metal);wallV(-31,-1,-25,[],7,MAT.metal);
 wallV(-31,-1,25,[],7,MAT.metal);
 wallH(-25,25,-1,[[-14,4.5],[0,5],[14,4.5]],7,MAT.metal);
 ceilSlab(0,-16,50,30,7.15);
 makeSign(heart?'NETWORK CORE — LABORATORIES':'WEAPONS FACTORY',0,5,-0.78,0,10,0.92,'#2a1414','#ffb3a0');
 // production line / lab benches down the middle
 for(let i=0;i<4;i++){machineUnit(-16+i*10.5,-20,0,i%2?0x6e5a3a:0x4c5a66);
  machineUnit(-16+i*10.5,-9,0,i%2?0x4c5a66:0x5d6e5a);}
 box(38,0.85,1.5,0,0.62,-14.5,MAT.darkMetal); // conveyor / lab spine
 for(let x=-17;x<=17;x+=3.4)box(1.5,0.35,1.1,x,1.22,-14.5,MAT.crate,{collide:false});
 if(heart){for(const sx of [-21,-18.5,18.5,21]){serverRack(sx,-27);serverRack(sx,-24);}
  makeSign('SERVER VAULT',0,4.2,-30.7,0,6,0.75,'#10222e','#a8e2ff');
  for(const fx of [-9,9]){fuelTank(fx,-27);makeSign('FUEL VALVE',fx,3.2,-24.6,0,3.4,0.55,'#2a1414','#ffb3a0');}}
 else{weaponRack(-21,-30.2,0,6);weaponRack(21,-30.2,0,6);
  crateStack(-6,-27,0.2,3);crateStack(6,-27,-0.2,3);}
 lightFix(-14,4.6,-16,17,17);lightFix(0,4.6,-16,17,17);lightFix(14,4.6,-16,17,17);
}
function buildMissionDressing(def,idx){
 const tpl=def.tpl;
 if(tpl==='prison')return; // complex built in buildPrisonComplex
 if(tpl==='open'){ // forest + comms station interior + stream/bridge
  floorSlab(0,2,7,58,0x5c5648,0.03);
  const stream=new THREE.Mesh(new THREE.PlaneGeometry(52,4.5),
   new THREE.MeshStandardMaterial({color:0x1d4a66,roughness:.15,metalness:.35}));
  stream.rotation.x=-Math.PI/2;stream.position.set(0,0.045,4);worldGroup.add(stream);
  box(4.6,0.35,6.5,0,0.32,4,new THREE.MeshStandardMaterial({map:texMetal,color:0x7a6a52,roughness:.9}));
  wallH(-21,-11,-28,[],3.8,MAT.wallDark);wallH(-21,-11,-20,[[ -16,2.2]],3.8,MAT.wallDark);
  wallV(-28,-20,-21,[],3.8,MAT.wallDark);wallV(-28,-20,-11,[],3.8,MAT.wallDark);
  ceilSlab(-16,-24,10,8,3.95);deskSet(-16,-26.5);serverRack(-20,-24);serverRack(-12,-24);
  makeSign('COMMS STATION',-16,3.2,-19.78,0,5,0.66,'#10222e','#a8e2ff');
  lightFix(-16,3.2,-24,13,12);
  makeSign('MOUNTAIN ROAD',7,2.6,16,-0.5,5,0.66);}
 else if(tpl==='containers'){ // port: ship, cranes, container aisles, dock office
  floorSlab(0,-2,52,62,0x565b61,0.025);
  const water=new THREE.Mesh(new THREE.PlaneGeometry(56,15),
   new THREE.MeshStandardMaterial({color:0x123a52,roughness:.12,metalness:.4}));
  water.rotation.x=-Math.PI/2;water.position.set(0,0.04,-29);worldGroup.add(water);
  shipProp(idx===16?2:-3,-27.5,0,idx===16);
  craneProp(-17,-19,0.15);craneProp(17,-19,-0.1);
  wallH(13,24,-14,[],3.8,MAT.wall);wallH(13,24,-6,[[18.5,2.2]],3.8,MAT.wall);
  wallV(-14,-6,13,[],3.8,MAT.wall);wallV(-14,-6,24,[],3.8,MAT.wall);
  ceilSlab(18.5,-10,11,8,3.95);deskSet(18.5,-12);lockerRow(23.2,-9,3,1);
  makeSign(idx===16?'MILITARY PORT':'MIDNIGHT PORT',0,4.4,-20.5,0,8,0.85);
  makeSign('DOCK OFFICE',18.5,3.2,-5.78,0,4.4,0.62);
  lightFix(18.5,3.2,-10,13,12);lampPost(-10,-16);lampPost(10,-16);
  if(idx===16){sandbags(-8,-13,0);sandbags(8,-13,0);watchTower(-23,-14);watchTower(23,-14);}}
 else if(tpl==='airfield'){ // runway, hangar interior, tower, fuel farm
  const runway=new THREE.Mesh(new THREE.PlaneGeometry(11,62),
   new THREE.MeshStandardMaterial({map:texAsphalt,color:0x8a9096,roughness:1}));
  runway.rotation.x=-Math.PI/2;runway.position.set(3,0.035,-1);runway.receiveShadow=true;worldGroup.add(runway);
  for(let z=-28;z<=28;z+=6)box(0.5,0.05,3,3,0.07,z,MAT.white,{collide:false});
  // hangar (hollow, open south face)
  wallH(-25,-7,-31,[],6.5,MAT.metal);wallV(-31,-16,-25,[],6.5,MAT.metal);
  wallV(-31,-16,-7,[],6.5,MAT.metal);
  wallH(-25,-19,-16,[],6.5,MAT.metal);wallH(-13,-7,-16,[],6.5,MAT.metal);
  ceilSlab(-16,-23.5,18,15,6.65);
  planeProp(-16,-24,0.12);crateStack(-22,-18,0.3,3);barrel(-10,-18);barrel(-9.2,-18.4,0x6e3a2e);
  makeSign(idx===19?'DAMIAN AIRFIELD':'DESERT AIRFIELD — HANGAR 1',-16,5.2,-15.78,0,9.5,0.9,'#241a08','#ffd166');
  lightFix(-16,4.6,-24,17,17);
  watchTower(21,-24);makeSign('CONTROL TOWER',21,3.2,-19.5,0,5,0.62);
  fuelTank(17,-6);fuelTank(21,-12);
  for(let i=0;i<6;i++)lampPost(-3.5,-24+i*10,3.6,10,10);
  if(idx===19){heliProp(14,8,2.4);sandbags(0,18,0);sandbags(8,18,0);
   makeSign('FINAL CONFRONTATION',3,3.4,24,Math.PI,8,0.8,'#2a1414','#ffb3a0');}}
 else if(tpl==='convoy'){ // valley road with real trucks
  const road2=new THREE.Mesh(new THREE.PlaneGeometry(9,64),
   new THREE.MeshStandardMaterial({map:texAsphalt,color:0x8a9096,roughness:1}));
  road2.rotation.x=-Math.PI/2;road2.position.set(0,0.035,-1);worldGroup.add(road2);
  truckProp(0,10,Math.PI/2+0.06,0x5d6148);truckProp(-1,-4,Math.PI/2-0.05,0x4a5d6e);
  truckProp(1,-18,Math.PI/2+0.03,0x7a4a34);
  makeSign('VALLEY ROAD — CONVOY ROUTE',10,2.8,20,-0.6,8,0.75,'#241a08','#ffd166');
  sandbags(-7,2,0.8);sandbags(7,-11,-0.8);crateStack(-8,-20,0.3,2);}
 else if(tpl==='village'){ // street, hollow houses, well, market
  floorSlab(0,0,9,58,0x7a7264,0.03);
  for(const [hx,hz] of [[-16,-20],[16,-21],[-18,-4],[18,-3],[-15,13],[16,14]]){
   wallH(hx-3.6,hx+3.6,hz-3,[],3.4,MAT.wall);
   wallH(hx-3.6,hx+3.6,hz+3,[[hx,1.9]],3.4,MAT.wall);
   wallV(hz-3,hz+3,hx-3.6,[],3.4,MAT.wall);wallV(hz-3,hz+3,hx+3.6,[],3.4,MAT.wall);
   ceilSlab(hx,hz,7.6,6.4,3.6);bedUnit(hx-1.6,hz-1.6);tableBench(hx+1.2,hz+0.8,0,true);
   lightFix(hx,2.9,hz,9,9);}
  cyl(1.05,1.05,0,0.53,-8,new THREE.MeshStandardMaterial({map:texConcrete,color:0x9a9284,roughness:1}),14);
  addCollider(0,-8,2.3,2.3,1.1,'well');
  for(const [mx,mz] of [[-7,6],[7,6],[-7,18],[7,18]]){
   counterRow(mx,mz,3.4);
   for(const [px,pz] of [[-1.7,-0.95],[1.7,-0.95],[-1.7,0.95],[1.7,0.95]])
    cyl(0.05,2.45,mx+px,1.22,mz+pz,MAT.darkMetal,6);
   box(3.8,0.1,2.2,mx,2.45,mz,
    new THREE.MeshStandardMaterial({color:0xa85a3a,roughness:1}),{collide:false});
   for(let i=0;i<3;i++)cyl(0.32,0.3,mx-1+i,1.3,mz,
    new THREE.MeshStandardMaterial({color:[0xc86a3a,0x9ab86a,0xd8b84a][i],roughness:1}),10);}
  makeSign('VILLAGE — MAIN STREET',0,3.4,24,Math.PI,8,0.8);}
 else if(tpl==='tunnel'){ // arched smuggling tunnel + rails + carts + side rooms
  floorSlab(0,-2,15,62,0x4a4d50,0.03);
  for(const rx of [-0.75,0.75])box(0.14,0.16,60,rx,0.1,-2,MAT.metal,{collide:false});
  for(let z=-30;z<=28;z+=2.2)box(2.3,0.09,0.42,0,0.05,z,MAT.darkMetal,{collide:false});
  for(let i=0;i<5;i++){const cz=14-i*11;
   box(2.6,1.5,3.4,i%2?3.4:-3.4,0.85,cz,MAT.crate);
   for(const [wx,wz] of [[-0.9,-1.2],[0.9,-1.2],[-0.9,1.2],[0.9,1.2]]){
    const wheel=new THREE.Mesh(new THREE.CylinderGeometry(0.42,0.42,0.2,12),MAT.darkMetal);
    wheel.rotation.z=Math.PI/2;wheel.position.set((i%2?3.4:-3.4)+wx,0.42,cz+wz);worldGroup.add(wheel);}}
  wallV(-20,-8,-13,[[-14,2.2]],3.8,MAT.wallDark);wallH(-20,-13,-20,[],3.8,MAT.wallDark);
  wallH(-20,-13,-8,[],3.8,MAT.wallDark);wallV(-20,-8,-20,[],3.8,MAT.wallDark);
  ceilSlab(-16.5,-14,7,12,3.95);crateStack(-17,-17,0.2,3);barrel(-15,-11);
  makeSign('SMUGGLING TUNNEL',0,4.6,24,Math.PI,7.5,0.85,'#14181e','#cfd8e2');
  makeSign('CARGO STORE',-16.5,3.2,-7.78,0,4.4,0.62);
  for(let z=20;z>=-26;z-=9)lightFix(0,4.4,z,11,13);}
 else if(tpl==='train'){ // station + train cars with interior corridor and seats
  floorSlab(-13,0,24,60,0x6d7278,0.03);
  for(const rx of [-1.75,-0.25])box(0.14,0.16,60,rx,0.1,0,MAT.metal,{collide:false});
  // three connected cars along z at x=6, interior walkable
  for(let c=0;c<3;c++){const cz=14-c*15;
   wallV(cz-7,cz+7,3.6,[],3.3,MAT.metal);wallV(cz-7,cz+7,8.4,[],3.3,MAT.metal);
   wallH(3.6,8.4,cz-7,c<2?[[6,1.9]]:[],3.3,MAT.metal);
   wallH(3.6,8.4,cz+7,c>0?[[6,1.9]]:[],3.3,MAT.metal);
   ceilSlab(6,cz,5.2,14.4,3.5);
   for(let i=0;i<4;i++){sofaUnit(4.7,cz-4.8+i*3.1,1,0x5e3a3a);
    sofaUnit(7.3,cz-4.8+i*3.1,1,0x3a4a5e);}
   lightFix(6,3,-0+cz,11,11);
   for(let i=0;i<4;i++){const win=new THREE.Mesh(new THREE.PlaneGeometry(1.25,0.95),MAT.lamp);
    win.position.set(3.42,1.95,cz-4.8+i*3.1);win.rotation.y=-Math.PI/2;worldGroup.add(win);}}
  makeSign("DAMIAN'S TRAIN",6,4.1,21.4,0,6.5,0.8,'#14181e','#ffd166');
  counterRow(-16,14,7);benchRow(-16,6);benchRow(-16,-4);
  makeSign('TRAIN STATION',-16,3.6,20,0,6.5,0.8);}
 else if(tpl==='tower'){ // comms building interior + generator yard
  wallH(-22,-10,-28,[],4,MAT.wallDark);wallH(-22,-10,-18,[[-16,2.4]],4,MAT.wallDark);
  wallV(-28,-18,-22,[],4,MAT.wallDark);wallV(-28,-18,-10,[],4,MAT.wallDark);
  ceilSlab(-16,-23,12,10,4.15);deskSet(-16,-26);serverRack(-21,-23);serverRack(-11,-23);
  makeSign('TRANSMITTER HALL',-16,3.4,-17.78,0,6,0.7,'#10222e','#a8e2ff');
  lightFix(-16,3.4,-23,14,13);
  machineUnit(15,-24,0,0x6e5a3a);machineUnit(20,-18,1,0x4c5a66);barrel(12,-18);barrel(12.8,-17.5,0x6e3a2e);
  makeSign('COMMS TOWER',0,3.6,-16,0,6,0.75);}
 else if(tpl==='island'){ // beach, dock, boat, meeting pavilion interior
  const water=new THREE.Mesh(new THREE.PlaneGeometry(56,17),
   new THREE.MeshStandardMaterial({color:0x155a7a,roughness:.12,metalness:.35}));
  water.rotation.x=-Math.PI/2;water.position.set(0,0.04,27);worldGroup.add(water);
  floorSlab(0,18,10,12,0x8a7a5c,0.05);
  shipProp(22,24,Math.PI/2,false);
  wallH(-9,9,-30,[],4.6,MAT.wall);wallV(-30,-17,-9,[],4.6,MAT.wall);
  wallV(-30,-17,9,[],4.6,MAT.wall);wallH(-9,9,-17,[[0,3.2]],4.6,MAT.wall);
  ceilSlab(0,-23.5,18,13,4.75);
  tableBench(0,-24,0,true);sofaUnit(-5.5,-27,0,0x6e5a3a);sofaUnit(5.5,-27,0,0x3a5d6e);
  deskSet(0,-29);makeSign('ISLAND MEETING HOUSE',0,3.9,-16.78,0,8,0.85,'#14301e','#b8ffc8');
  lightFix(0,3.8,-24,15,14);
  makeSign('PRIVATE DOCK',0,2.8,13,0,5,0.66);}
 else if(tpl==='warehouse'||tpl==='villa'||tpl==='hotel'||tpl==='bank'||tpl==='office'||tpl==='factory'){
  // interiors built in switch; add street dressing
  lampPost(-8,8);lampPost(8,8);crateStack(-16,14,0.3,2);crateStack(16,14,-0.3,2);}
}

function annexRoom(x,z,w,d,h,label,door){ // hollow detailed side building
 const mat=MAT.wall;
 wallH(x-w/2,x+w/2,z-d/2,door==='north'?[[x,2.2]]:[],h,mat);
 wallH(x-w/2,x+w/2,z+d/2,door==='south'?[[x,2.2]]:[],h,mat);
 wallV(z-d/2,z+d/2,x-w/2,door==='west'?[[z,2.2]]:[],h,mat);
 wallV(z-d/2,z+d/2,x+w/2,door==='east'?[[z,2.2]]:[],h,mat);
 ceilSlab(x,z,w+0.4,d+0.4,h+0.15);
 floorSlab(x,z,w,d,0x8f969e,0.04);
 deskSet(x-w/4,z-d/4);lockerRow(x+w/4,z-d/2+0.7,3,0);
 shelfRow(x-w/4,z+d/2-0.8,0,3);tableBench(x+w/5,z+d/5,0,true);
 crateStack(x-w/3,z+d/4,0.3,2);barrel(x+w/3,z-d/3);
 lightFix(x,h-0.7,z,12,12);
 const sy=door==='south'?z+d/2+0.22:door==='north'?z-d/2-0.22:z;
 const sx=door==='east'?x+w/2+0.22:door==='west'?x-w/2-0.22:x;
 makeSign(label,sx,h-0.75,sy,door==='east'?Math.PI/2:door==='west'?-Math.PI/2:door==='north'?Math.PI:0,
  Math.min(6,w-1),0.62);}
const DISTRICT={prison:'OUTER YARD',open:'RIDGE OUTPOST',containers:'WEST DOCK',warehouse:'STORAGE YARDS',
 villa:'GUEST WINGS',airfield:'SERVICE APRON',convoy:'VALLEY POSTS',village:'OUTER HOUSES',
 tunnel:'SIDE GALLERIES',train:'FREIGHT YARD',hotel:'SERVICE WINGS',bank:'OFFICE WINGS',
 tower:'GENERATOR YARD',office:'ARCHIVE WINGS',factory:'STORE YARDS',island:'BEACH HUTS'};
const ROUTES=[[[-29,34],[-29,-32]],[[29,34],[29,-32]],[[-29,34],[29,34]],
 [[-26,-32.7],[26,-32.7]],[[-26,10],[-29,10]],[[26,10],[29,10]]];
function clearOfRoutes(x,z,pad=2.1){
 for(const [[x1,z1],[x2,z2]] of ROUTES){
  const dx=x2-x1,dz=z2-z1,len2=dx*dx+dz*dz;
  let t=len2?((x-x1)*dx+(z-z1)*dz)/len2:0;t=clamp(t,0,1);
  if(Math.hypot(x-(x1+dx*t),z-(z1+dz*t))<pad)return false;}
 return true;}
function buildExpansion(def,idx){
 const rnd=seededRand(7000+idx*17);
 // ring streets
 floorSlab(-32,-2,10,86,0x5d6167,0.028);floorSlab(32,-2,10,86,0x5d6167,0.028);
 floorSlab(0,-38,76,9,0x5d6167,0.028);floorSlab(0,35.5,76,8,0x5d6167,0.028);
 const name=DISTRICT[def.tpl]||'OUTER DISTRICT';
 makeSign(name+' — WEST',-29,3.4,24,Math.PI,7,0.75);
 makeSign(name+' — EAST',29,3.4,24,Math.PI,7,0.75);
 // detailed annex buildings around the ring (doors face the streets)
 annexRoom(-32,-30,9,10,4.2,'RECORDS OFFICE','east');
 annexRoom(-32,-8,9,10,4.2,'STORE ROOM','east');
 annexRoom(-32,15,9,10,4.2,'GUARD POST','east');
 annexRoom(32,-30,9,10,4.2,'SECURITY OFFICE','west');
 annexRoom(32,-8,9,10,4.2,'EQUIPMENT STORE','west');
 annexRoom(32,15,9,10,4.2,'WORKSHOP','west');
 annexRoom(-18,-38.5,12,8,4.4,'ARCHIVE','south');
 annexRoom(18,-38.5,12,8,4.4,'CONTROL ANNEX','south');
 annexRoom(-20,35.5,12,7,4,'CHECKPOINT','north');
 annexRoom(20,35.5,12,7,4,'VEHICLE BAY','north');
 // street detail: cover, barriers, lamps, themed props
 for(let i=0;i<26;i++){const side=i%2?1:-1;
  const x=side*(27.8+rnd()*2.4),z=28-rnd()*20;
  if(Math.abs(z-15)<3.4)continue;
  if(colliders.some(c=>x>c.minX-1.5&&x<c.maxX+1.5&&z>c.minZ-1.5&&z<c.maxZ+1.5))continue;
  const k=rnd();
  if(k<0.3)crateStack(x,z,rnd()*3,1+Math.floor(rnd()*3));
  else if(k<0.5)sandbags(x,z,rnd()*3);
  else if(k<0.68){barrel(x,z);barrel(x+0.75,z+0.3,0x6e3a2e);}
  else if(k<0.84)box(2.6,1.05,0.55,x,0.53,z,MAT.metal,{ry:rnd()*3});
  else if(['open','village','island','villa'].includes(def.tpl))tree(x,z,0.9+rnd()*0.6);
  else rock(x,z,0.8+rnd()*0.9);}
 for(const [lx,lz] of [[-27,28],[27,28],[-27,2],[27,2],[-27,-24],[27,-24],
   [-12,-34],[12,-34],[-12,32],[12,32]])lampPost(lx,lz);
 container(-29,31,0.1,0x4a5d6e);container(29,31,-0.08,0x7a4a34);
 truckProp(-8,35.5,0,0x5d6148);truckProp(0,-36.5,Math.PI,0x4a5d6e);
 watchTower(-36,-41);watchTower(36,-41);
 for(const bx of [-24,-8,8,24]){sandbags(bx,-34.5,0);crateStack(bx+2,32.5,0.3,2);}
}
function buildLevel(def,idx){clearLevel();gateOpen=false;
 const th=THEMES[def.theme]||THEMES.base;
 if(scene.background&&scene.background.isColor)scene.background.set(th.fog);scene.fog.color.set(th.fog);
 scene.fog.near=def.theme==='tunnel'?10:26;scene.fog.far=def.theme==='tunnel'?60:QUALITY[quality].fogFar;
 hemi.intensity=th.hemi+1.25;moon.intensity=th.moon+1.35;
 const groundMat=MAT.floor.clone();
 if(!hdOn()){groundMat.map=def.theme==='desert'||def.theme==='island'?null:texAsphalt;
  groundMat.color=new THREE.Color(th.ground).multiplyScalar(1.9);}
 else groundMat.color=new THREE.Color(0xffffff);
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(120,130),groundMat);ground.userData.noCull=true;
 ground.rotation.x=-Math.PI/2;ground.position.set(0,0,-1);ground.receiveShadow=true;worldGroup.add(ground);
 // road strip south-north
 const road=idx===0||idx===17?null:new THREE.Mesh(new THREE.PlaneGeometry(7,92),
  new THREE.MeshStandardMaterial({map:texAsphalt,color:0x777c84,roughness:1}));
 if(road){road.rotation.x=-Math.PI/2;road.position.set(0,0.02,-2);road.userData.noCull=true;road.receiveShadow=true;worldGroup.add(road);}
 // perimeter with south gate gap (x -3.4..3.4 at z=31)
 const wallTpl=['prison','warehouse','hotel','bank','office','factory','tunnel'].includes(def.tpl);
 const per=(x1,z1,x2,z2)=>wallTpl?wallRun(x1,z1,x2,z2,4.2,MAT.wallDark):fenceRun(x1,z1,x2,z2);
 per(-BOUND.x,BOUND.zMin,BOUND.x,BOUND.zMin);
 per(-BOUND.x,BOUND.zMin,-BOUND.x,BOUND.zMax);
 per(BOUND.x,BOUND.zMin,BOUND.x,BOUND.zMax);
 per(-BOUND.x,BOUND.zMax,-3.4,BOUND.zMax);per(3.4,BOUND.zMax,BOUND.x,BOUND.zMax);
 // gate
 gateMesh=box(6.8,3.1,0.25,0,1.55,BOUND.zMax,MAT.metal,{id:'gate'});
 gateCollider=colliders[colliders.length-1];
 box(0.5,3.8,0.5,-3.6,1.9,BOUND.zMax,MAT.darkMetal);
 box(0.5,3.8,0.5,3.6,1.9,BOUND.zMax,MAT.darkMetal);
 lampPost(-6,27);lampPost(6,27);lampPost(-20,24);lampPost(20,24);
 // rotating alarm beacons on perimeter posts (flash while alarm is active)
 window.__beacons=[];
 for(const [bx,bz] of [[-24,24],[24,24],[-24,-4],[24,-4]]){
  cyl(0.06,3.6,bx,1.8,bz,MAT.darkMetal,7);
  const bc=new THREE.Mesh(new THREE.SphereGeometry(0.2,10,8),
   new THREE.MeshStandardMaterial({color:0x661111,emissive:0xff2222,emissiveIntensity:0.25}));
  bc.position.set(bx,3.75,bz);worldGroup.add(bc);window.__beacons.push(bc);
  const bl=new THREE.PointLight(0xff3333,0,16,2);bl.position.set(bx,3.8,bz);
  scene.add(bl);levelLights.push(bl);window.__beacons.push(bl);}
 const rnd=seededRand(idx+1);
 const cover=(n)=>{for(let i=0;i<n;i++){const x=(rnd()*2-1)*34,z=34-rnd()*72;
   if(Math.abs(x)<4.5)continue;
   if(colliders.some(c=>x>c.minX-1.8&&x<c.maxX+1.8&&z>c.minZ-1.8&&z<c.maxZ+1.8))continue;
   if(Object.values(Z).some(([zx,zz])=>Math.hypot(x-zx,z-zz)<4))continue;
   if(!clearOfRoutes(x,z))continue;
   const k=rnd();
   if(k<0.35)crateStack(x,z,rnd()*3,1+Math.floor(rnd()*2));
   else if(k<0.6)sandbags(x,z,rnd()*3);
   else if(k<0.8){barrel(x,z);barrel(x+0.75,z+0.3,0x6e3a2e);}
   else rock(x,z,0.8+rnd()*0.9);}};
 switch(def.tpl){
  case 'prison':{buildPrisonComplex(idx===17);break;}
  case 'open':{for(let i=0;i<26;i++){const x=(rnd()*2-1)*24,z=24-rnd()*54;
     if(Math.abs(x)<4)continue;tree(x,z,0.9+rnd()*0.7);}
   for(let i=0;i<8;i++)rock((rnd()*2-1)*23,20-rnd()*48,1+rnd()*1.6);
   watchTower(18,-20);cover(4);break;}
  case 'containers':{const cols=[0x7a4a34,0x4a5d6e,0x5d6148,0x6e3a4a,0x3a5d5a];
   for(let r=0;r<4;r++)for(let c=0;c<3;c++){if(rnd()<0.25)continue;
    const x=-18+c*17+(rnd()*2-1)*2,z=12-r*13;
    if(Math.abs(x)<5&&r<2)continue;container(x,z,(rnd()-0.5)*0.24,cols[(r+c)%5]);
    if(rnd()<0.4)container(x,z,0,cols[(r+c+2)%5],3.9);}
   lampPost(-14,-8);lampPost(14,-14);cover(6);break;}
  case 'warehouse':{buildWarehouseInterior();
   for(let i=0;i<6;i++){crateStack(-14+(i%3)*13,6-Math.floor(i/3)*14,rnd(),3);}
   deskSet(16,-13);cover(6);break;}
  case 'villa':{buildVillaInterior();
   building(-19,-10,8,9,4,MAT.wall);building(19,-10,8,9,4,MAT.wall);
   for(let i=0;i<14;i++){const x=(rnd()*2-1)*24,z=22-rnd()*40;if(Math.abs(x)<5)continue;tree(x,z,0.8+rnd()*0.5);}
   const pool=box(9,0.5,5.5,-15,0.25,10,new THREE.MeshStandardMaterial({color:0x1d5a7a,roughness:.2,metalness:.3}));
   cover(4);break;}
  case 'airfield':{if(!hdOn()){planeProp(-14,-16,0.35);planeProp(15,-22,-0.3);heliProp(17,6,2.6);}
   building(-19,-27,13,9,4.5,MAT.metal);fuelTank(-16,-4);fuelTank(19,-8);
   watchTower(-23,14);for(let i=0;i<7;i++)rock((rnd()*2-1)*24,22-rnd()*50,0.7+rnd());
   cover(7);break;}
  case 'convoy':{for(let i=0;i<9;i++){rock(-13-rnd()*9,24-i*7,1.6+rnd()*1.8);
    rock(13+rnd()*9,24-i*7,1.6+rnd()*1.8);}
   container(0,2,0.06,0x5d6148).scale.set(1.35,1.15,1.2);
   container(-2,-13,-0.05,0x4a5d6e).scale.set(1.35,1.15,1.2);
   container(1,-25,0.03,0x7a4a34).scale.set(1.35,1.15,1.2);cover(6);break;}
  case 'village':{
   for(let i=0;i<8;i++)tree((rnd()*2-1)*23,20-rnd()*46,0.8+rnd()*0.5);cover(6);break;}
  case 'tunnel':{for(let i=0;i<6;i++){box(3.2,6.5,2.2,-11,3.25,18-i*9.5,MAT.wallDark);
    box(3.2,6.5,2.2,11,3.25,18-i*9.5,MAT.wallDark);
    box(25,1.1,2.2,0,6.6,18-i*9.5,MAT.roof,{collide:false});}
   lampPost(-8,8,4.4,20,15);lampPost(8,-6,4.4,20,15);lampPost(-8,-18,4.4,20,15);
   cover(7);break;}
  case 'train':{
   building(-19,-27,12,9,5,MAT.wallDark);building(19,16,11,8,4.5,MAT.wall);
   for(let i=0;i<5;i++)crateStack(-16+i*8,20,rnd(),2);cover(6);break;}
  case 'hotel':{buildHotelInterior();
   building(-20,-6,9,14,7,MAT.wall);building(20,-6,9,14,7,MAT.wall);
   deskSet(0,-17);for(let i=0;i<5;i++)crateStack(-14+i*7,12,rnd(),2);cover(5);break;}
  case 'bank':{buildBankInterior();
   for(let i=0;i<5;i++)cyl(0.42,6.4,-11+i*5.5,3.2,-18.6,MAT.white,12),
    addCollider(-11+i*5.5,-18.6,0.9,0.9,6,'pillar');
   deskSet(-10,-12);deskSet(10,-12);cover(5);break;}
  case 'tower':{commTower(0,-24);
   building(18,-18,11,9,4.5,MAT.metal);watchTower(-21,8);cover(8);break;}
  case 'office':{buildOfficeInterior();
   building(-20,-4,9,13,6,MAT.wall);building(20,-4,9,13,6,MAT.wall);
   deskSet(-8,-15);deskSet(8,-15);cover(6);break;}
  case 'factory':{buildFactoryInterior(idx);
   cyl(1.1,13,-21,6.5,-29,MAT.red,12);addCollider(-21,-29,2.3,2.3,9,'chimney');
   cyl(1.1,11,21,5.5,-29,MAT.darkMetal,12);addCollider(21,-29,2.3,2.3,9,'chimney');
   fuelTank(-14,-6);fuelTank(15,-4);cover(8);break;}
  case 'island':{building(-19,-12,8,8,4,MAT.wall);
   building(19,-12,8,8,4,MAT.wall);
   for(let i=0;i<16;i++){const x=(rnd()*2-1)*24,z=24-rnd()*46;if(Math.abs(x)<5)continue;tree(x,z,0.9+rnd()*0.6);}
   box(10,0.5,4,0,0.25,27,MAT.metal);cover(5);break;}
  default:cover(8);
 }
 buildMissionDressing(def,idx);
 buildExpansion(def,idx);
 // stars
 const starGeo=new THREE.BufferGeometry();const sp=[];
 for(let i=0;i<500;i++)sp.push((rnd()*2-1)*160,42+rnd()*60,(rnd()*2-1)*160);
 starGeo.setAttribute('position',new THREE.Float32BufferAttribute(sp,3));
 const stars=new THREE.Points(starGeo,new THREE.PointsMaterial({color:0xcfe0f5,size:0.55,sizeAttenuation:true}));
 stars.userData.noCull=true;worldGroup.add(stars);
 const moonMesh=new THREE.Mesh(new THREE.SphereGeometry(3.2,16,12),
  new THREE.MeshBasicMaterial({color:0xe8eef7}));
 moonMesh.position.set(-58,52,-80);moonMesh.userData.noCull=true;worldGroup.add(moonMesh);
 mergeStaticWorld();
}

// ---------- static geometry merging ----------
// Hundreds of small boxes/cylinders per level = hundreds of draw calls.
// Merge static meshes by material + 18 m spatial cell (keeps distance
// culling useful) into one mesh each. Dynamic/referenced objects excluded.
function mergeStaticWorld(){
 const excluded=new Set([gateMesh,...(window.__beacons||[])]);
 const groups=new Map();const originals=[];
 worldGroup.updateMatrixWorld(true);
 worldGroup.traverse(o=>{
  if(!o.isMesh||excluded.has(o)||o.userData.noCull||o.userData.noMerge)return;
  if(Array.isArray(o.material)||!o.material||o.material.transparent)return;
  const g=o.geometry;if(!g||!g.attributes.position||!g.attributes.normal)return;
  const wp=new THREE.Vector3();o.getWorldPosition(wp);
  if(Math.abs(wp.x)>70||Math.abs(wp.z)>80)return; // sky/moon/stars dressing
  const cell=Math.floor(wp.x/18)+':'+Math.floor(wp.z/18);
  const key=o.material.uuid+'|'+cell+'|'+(o.castShadow?1:0)+(o.receiveShadow?1:0);
  if(!groups.has(key))groups.set(key,{mat:o.material,cast:o.castShadow,recv:o.receiveShadow,
   cx:(Math.floor(wp.x/18)+0.5)*18,cz:(Math.floor(wp.z/18)+0.5)*18,items:[]});
  groups.get(key).items.push(o);originals.push(o);});
 let mergedMeshes=0,removed=0;
 for(const grp of groups.values()){
  if(grp.items.length<3)continue;
  let vcount=0;const parts=[];
  for(const o of grp.items){
   let g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
   g.applyMatrix4(o.matrixWorld);
   parts.push(g);vcount+=g.attributes.position.count;}
  const pos=new Float32Array(vcount*3),nor=new Float32Array(vcount*3);
  const hasUV=parts.every(g=>g.attributes.uv);
  const uv=hasUV?new Float32Array(vcount*2):null;
  let off=0;
  for(const g of parts){const n=g.attributes.position.count;
   pos.set(g.attributes.position.array,off*3);
   nor.set(g.attributes.normal.array,off*3);
   if(uv)uv.set(g.attributes.uv.array,off*2);
   off+=n;g.dispose();}
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
  geo.setAttribute('normal',new THREE.BufferAttribute(nor,3));
  if(uv)geo.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  geo.translate(-grp.cx,0,-grp.cz);geo.computeBoundingSphere();
  const mesh=new THREE.Mesh(geo,grp.mat);
  mesh.position.set(grp.cx,0,grp.cz);
  mesh.castShadow=grp.cast;mesh.receiveShadow=grp.recv;
  mesh.userData.merged=true;worldGroup.add(mesh);mergedMeshes++;
  for(const o of grp.items){o.parent&&o.parent.remove(o);removed++;}}
 window.__mergeStats={mergedMeshes,removed};
 return window.__mergeStats;}

function openGate(){if(gateOpen)return;gateOpen=true;SFX.gate();
 if(gateCollider)removeCollider(gateCollider);}

// ---------- game state ----------
const G={mode:'loading',mission:0,objIdx:0,time:0,alarms:0,silentKills:0,kills:0,shots:0,hits:0,
 checkpoint:null,alarm:false,alarmOff:false,defendT:0,cutscene:null,paused:false,
 stats:{},startedAt:0};
const player={pos:new THREE.Vector3(0,0,24),vel:new THREE.Vector3(),yaw:Math.PI,pitch:0,
 hp:100,maxHp:100,eye:1.66,stance:'stand',onGround:true,vy:0,noise:0,stepAcc:0,
 weapons:{},current:null,reloadT:0,fireT:0,meleeT:0,inVehicle:false,dead:false};
const WEAPONS={
 pistol:{name:'Suppressed Pistol',dmg:34,mag:12,rate:0.24,reload:1.15,spread:0.012,noise:7,auto:false,sfx:'shootPistol'},
 rifle:{name:'Assault Rifle',dmg:26,mag:30,rate:0.105,reload:1.7,spread:0.02,noise:34,auto:true,sfx:'shootRifle'},
 sniper:{name:'Sniper Rifle',dmg:120,mag:5,rate:1.15,reload:2.4,spread:0.0015,noise:40,auto:false,sfx:'shootSniper'},
 shotgun:{name:'Shotgun',dmg:15,mag:6,rate:0.85,reload:2.2,spread:0.055,noise:36,auto:false,sfx:'shootShotgun',pellets:7}};
function switchWeapon(id){if(!player.weapons[id]||player.current===id)return;
 player.current=id;player.reloadT=0;player.reloadId=null;player.clickBuf=0;
 updateAmmoHUD();buildViewmodel();}
function giveWeapon(id,ammo){player.reloadT=0;player.reloadId=null;player.clickBuf=0;player.weapons[id]={ammo:ammo!==undefined?ammo:WEAPONS[id].mag*3,
 mag:WEAPONS[id].mag};player.current=id;updateAmmoHUD();buildViewmodel();}
let guards=[],pickups=[],interactables=[],markers=[],boss=null;
let markChar=null,damianChar=null,apcObj=null,apcCollider=null,apcPos=new THREE.Vector3(10,0,-18),apcYaw=0,apcSpeed=0,apcSteer=0;
let viewmodel=null,muzzleFlash=null,vmToken=0;
const keys={};let mouseDown=false,aiming=false;
addEventListener('keydown',e=>{keys[e.code]=true;onKeyDown(e);});
addEventListener('keyup',e=>{keys[e.code]=false;});
addEventListener('mousedown',e=>{if(G.mode!=='play'||G.paused)return;
 if(e.button===0){if(player.inVehicle)return;
  if(player.current&&player.meleeT<=0.25){mouseDown=true;
   // buffer the click so a fast follow-up shot is never eaten by fireT/reload
   player.clickBuf=0.45;}
  else tryMelee();}
 if(e.button===2&&player.current)aiming=true;});
addEventListener('mouseup',e=>{if(e.button===0)mouseDown=false;if(e.button===2)aiming=false;});
addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('mousemove',e=>{if(document.pointerLockElement!==renderer.domElement)return;
 if(G.mode!=='play'||G.paused||player.inVehicle)return;const s=0.0021*save.settings.sens;
 if(player.yawT===undefined){player.yawT=player.yaw;player.pitchT=player.pitch;}
 player.yawT-=e.movementX*s;player.pitchT=clamp(player.pitchT-e.movementY*s,-1.35,1.35);
 player.lookVX=clamp((player.lookVX||0)+e.movementX*0.00004,-0.05,0.05);
 player.lookVY=clamp((player.lookVY||0)+e.movementY*0.00003,-0.04,0.04);});
function lockPointer(){if(renderer.domElement.requestPointerLock)
 renderer.domElement.requestPointerLock();}
let wasLocked=false;
document.addEventListener('pointerlockchange',()=>{
 const locked=document.pointerLockElement===renderer.domElement;
 if(!locked&&wasLocked&&G.mode==='play'&&!G.paused&&!player.dead)showPause(true);
 wasLocked=locked;});
function onKeyDown(e){audioInit();
 if(G.mode==='cutscene'&&(e.code==='Enter'||e.code==='Space')){endCutscene();return;}
 if(e.code==='Escape'&&G.mode==='play')showPause(!G.paused);
 if(G.mode!=='play'||G.paused)return;
 if(e.repeat)return; // holding a key must not spam reload/switch/melee
 if(e.code==='KeyR')startReload();
 if(e.code==='Digit1'&&player.weapons.pistol)switchWeapon('pistol');
 if(e.code==='Digit2'&&player.weapons.rifle)switchWeapon('rifle');
 if(e.code==='Digit3'&&player.weapons.sniper)switchWeapon('sniper');
 if(e.code==='Digit4'&&player.weapons.shotgun)switchWeapon('shotgun');
 if(e.code==='KeyF')tryMelee();
 if(e.code==='KeyE')tryInteract();
 if(e.code==='Space'&&player.onGround&&!player.inVehicle){player.vy=4.6;player.onGround=false;}
}
// ---------- viewmodel weapons ----------
function proceduralGun(kind){const g=new THREE.Group();const m=MAT.darkMetal;
 const add=(w,h,d,x,y,z,mat)=>{const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat||m);
  b.position.set(x,y,z);g.add(b);return b;};
 if(kind==='pistol'){add(0.045,0.07,0.24,0,0,-0.08);add(0.04,0.13,0.06,0,-0.09,0.03).rotation.x=0.25;
  const sil=new THREE.Mesh(new THREE.CylinderGeometry(0.028,0.028,0.17,10),m);
  sil.rotation.x=Math.PI/2;sil.position.set(0,0.005,-0.28);g.add(sil);}
 else{add(0.055,0.09,0.62,0,0,-0.2);add(0.045,0.16,0.07,0,-0.13,-0.12).rotation.x=0.3;
  add(0.04,0.11,0.2,0,-0.02,0.22);add(0.03,0.07,0.16,0,0.085,-0.25);
  const bar=new THREE.Mesh(new THREE.CylinderGeometry(0.016,0.016,0.24,8),m);
  bar.rotation.x=Math.PI/2;bar.position.set(0,0.01,-0.62);g.add(bar);}
 return g;}
function gripHands(kind){ // gloved hands + sleeves so the weapon is visibly held
 const g=new THREE.Group();
 const glove=new THREE.MeshStandardMaterial({color:0x2e2a26,roughness:.8});
 const sleeve=new THREE.MeshStandardMaterial({color:0x2f4356,roughness:.95});
 const cuffM=new THREE.MeshStandardMaterial({color:0x1d2a38,roughness:.9});
 const hand=(x,y,z,rx,rz,s=1)=>{const h=new THREE.Group();
  const palm=new THREE.Mesh(new THREE.SphereGeometry(0.042*s,10,8),glove);
  palm.scale.set(0.9,1.15,1.25);h.add(palm);
  for(let i=0;i<4;i++){const f=new THREE.Mesh(new THREE.CylinderGeometry(0.011*s,0.012*s,0.055*s,6),glove);
   f.position.set(-0.03*s+i*0.02*s,-0.035*s,-0.028*s);f.rotation.x=1.15;h.add(f);}
  const th=new THREE.Mesh(new THREE.CylinderGeometry(0.012*s,0.013*s,0.05*s,6),glove);
  th.position.set(0.045*s,-0.01*s,-0.02*s);th.rotation.z=-0.8;th.rotation.x=0.5;h.add(th);
  const arm=new THREE.Mesh(new THREE.CylinderGeometry(0.045*s,0.058*s,0.34*s,9),sleeve);
  arm.position.set(0.03*s,-0.16*s,0.13*s);arm.rotation.x=1.05;arm.rotation.z=0.25;h.add(arm);
  const cuff=new THREE.Mesh(new THREE.CylinderGeometry(0.052*s,0.055*s,0.07*s,9),cuffM);
  cuff.position.set(0.018*s,-0.085*s,0.055*s);cuff.rotation.x=1.05;cuff.rotation.z=0.25;h.add(cuff);
  const watch=new THREE.Mesh(new THREE.BoxGeometry(0.045*s,0.02*s,0.05*s),
   new THREE.MeshStandardMaterial({color:0x10151c,roughness:.35,metalness:.4}));
  watch.position.set(0.03*s,-0.045*s,0.045*s);watch.rotation.x=0.6;h.add(watch);
  h.position.set(x,y,z);h.rotation.set(rx,0,rz);g.add(h);return h;};
 if(kind==='pistol'){hand(0.005,-0.105,0.1,0.35,-0.12,1.0);hand(-0.035,-0.12,0.085,0.5,0.5,0.92);}
 else if(kind==='fist'){hand(0.02,-0.06,-0.12,0.9,-0.2,1.05);}
 else{hand(0.0,-0.125,0.14,0.4,-0.1,1.05);hand(-0.005,-0.085,-0.28,0.15,0.25,0.98);}
 return g;}
async function buildViewmodel(){const my=++vmToken;
 if(viewmodel){camera.remove(viewmodel);viewmodel=null;}
 if(player.inVehicle)return;
 if(!player.current){ // bare fist so punching is visible and clearly not shooting
  viewmodel=new THREE.Group();viewmodel.add(gripHands('fist'));
  viewmodel.position.set(0.2,-0.2,-0.5);viewmodel.userData.switchT=0;
  camera.add(viewmodel);updateAmmoHUD();return;}
 const kind=player.current;let obj=null;
 const g=await loadModel(kind);
 if(my!==vmToken||kind!==player.current||player.inVehicle)return;
 if(g){obj=cloneSkinned(g.scene);obj.updateMatrixWorld(true);const b=bboxOf(obj);
  const sx=b.max.x-b.min.x,sy=b.max.y-b.min.y,sz=b.max.z-b.min.z;
  const len=Math.max(sx,sy,sz)||1;
  const sc=(kind==='pistol'?0.52:kind==='sniper'?0.92:0.74)/len;
  obj.scale.multiplyScalar(sc);
  // center model on grip origin, longest axis down -Z (muzzle away)
  const cx=(b.min.x+b.max.x)/2,cy=(b.min.y+b.max.y)/2,cz=(b.min.z+b.max.z)/2;
  const holder=new THREE.Group();obj.position.set(-cx*sc,-cy*sc,-cz*sc);holder.add(obj);obj=holder;
  if(sx>=sz&&sx>=sy)obj.rotation.y=Math.PI/2; // muzzle +X -> -Z
  else if(sz>=sy)obj.rotation.y=Math.PI;      // muzzle +Z -> -Z
  else obj.rotation.x=-Math.PI/2;
  obj.rotation.z=0.03;
  obj.traverse(m=>{if(m.isMesh){m.castShadow=false;m.receiveShadow=false;m.frustumCulled=false;
   if(m.material){m.material=m.material.clone();m.material.depthTest=false;}m.renderOrder=999;
   if(m.material&&m.material.roughness!==undefined)m.material.roughness=Math.max(m.material.roughness,0.38);}});
 }else obj=proceduralGun(kind);
 viewmodel=new THREE.Group();viewmodel.add(obj);viewmodel.add(gripHands(kind));
 {const attMat=new THREE.MeshStandardMaterial({color:0x14171c,roughness:.45,metalness:.55,depthTest:false});
  const addAtt=(geo,x,y,z,rx=0)=>{const a=new THREE.Mesh(geo,attMat);
   a.position.set(x,y,z);a.rotation.x=rx;a.frustumCulled=false;a.renderOrder=999;viewmodel.add(a);};
  if(kind==='pistol'){addAtt(new THREE.CylinderGeometry(0.021,0.021,0.13,12),0,0.035,-0.33,Math.PI/2);
   addAtt(new THREE.BoxGeometry(0.035,0.035,0.06),0,0.075,-0.1);
   addAtt(new THREE.CylinderGeometry(0.016,0.018,0.07,10),0,-0.015,-0.24,Math.PI/2);}
  else if(kind==='rifle'||kind==='sniper'){
   addAtt(new THREE.CylinderGeometry(0.02,0.02,0.12,12),0,0.03,-0.5,Math.PI/2);
   addAtt(new THREE.CylinderGeometry(0.026,0.026,0.13,12),0,0.095,-0.12,Math.PI/2);
   addAtt(new THREE.BoxGeometry(0.04,0.07,0.05),0,-0.09,-0.3);}
  else if(kind==='shotgun'){addAtt(new THREE.CylinderGeometry(0.024,0.024,0.1,12),0,0.03,-0.48,Math.PI/2);
   addAtt(new THREE.BoxGeometry(0.035,0.04,0.07),0,0.08,-0.14);}}
 viewmodel.position.set(0.17,-0.155,-0.58);viewmodel.rotation.y=0.02;viewmodel.rotation.z=-0.02;
 muzzleFlash=new THREE.PointLight(0xffb45e,0,8,2);
 muzzleFlash.position.set(0,0.03,kind==='pistol'?-0.3:-0.44);viewmodel.add(muzzleFlash);
 const flashMesh=new THREE.Mesh(new THREE.ConeGeometry(0.06,0.26,8),
  new THREE.MeshBasicMaterial({color:0xffcf7a,transparent:true,opacity:0,depthWrite:false}));
 flashMesh.rotation.x=Math.PI/2;flashMesh.renderOrder=1000;
 flashMesh.material.depthTest=false;
 flashMesh.position.set(0,0.03,kind==='pistol'?-0.36:-0.52);
 viewmodel.add(flashMesh);viewmodel.userData.flash=flashMesh;
 viewmodel.userData.switchT=1;
 camera.add(viewmodel);updateAmmoHUD();}
function updateAmmoHUD(){const w=player.weapons[player.current];
 const box=$('ammo');
 if(!player.current||!w){box.classList.add('hidden');}
 else{box.classList.remove('hidden');
  $('ammo-num').textContent=w.mag+' / '+w.ammo;
  $('weapon-name').textContent=WEAPONS[player.current].name+(player.reloadT>0?' — Reloading…':'');}
 const slots=$('weapon-slots');
 if(slots){const ids=['pistol','rifle','sniper','shotgun'];
  slots.innerHTML=ids.map((id,i)=>'<span class="slot'+(player.current===id?' active':'')
   +(player.weapons[id]?'':' empty')+'"><b>'+(i+1)+'</b> '
   +WEAPONS[id].name.replace('Suppressed ','').replace('Assault ','')
   +'</span>').join('');}}
function shoot(){const id=player.current;if(!id)return;const W=WEAPONS[id],w=player.weapons[id];
 if(player.fireT>0||player.reloadT>0)return;
 if(w.mag<=0){SFX.dry();player.fireT=0.25;player.clickBuf=0;startReload();return;}
 w.mag--;player.fireT=W.rate;G.shots++;SFX[W.sfx]();updateAmmoHUD();
 setTimeout(()=>{if(SFX.dry)SFX.dry();},110);
 if(muzzleFlash)muzzleFlash.intensity=14;
 player.recoil=Math.min(0.09,(player.recoil||0)+(W.dmg>60?0.075:W.pellets?0.07:0.035));
 player.pitch=clamp(player.pitch+(aiming?0.004:0.009),-1.35,1.35);
 player.pitchT=clamp((player.pitchT??player.pitch)+(aiming?0.004:0.009),-1.35,1.35);
 if(viewmodel&&viewmodel.userData.flash){viewmodel.userData.flash.material.opacity=0.95;
  viewmodel.userData.flash.rotation.y=Math.random()*6.28;}
 makeNoise(player.pos,W.noise);
 for(let pellet=0;pellet<(W.pellets||1);pellet++)shootPellet(W);return;}
function shootPellet(W){
 const dir=new THREE.Vector3();camera.getWorldDirection(dir);
 const sp=W.spread*(aiming?0.35:1)*(player.stance==='crouch'?0.7:1);
 dir.x+=(Math.random()-0.5)*2*sp;dir.y+=(Math.random()-0.5)*2*sp;dir.z+=(Math.random()-0.5)*2*sp;
 dir.normalize();
 // guard hit test (capsule approx)
 let best=null,bestD=1e9;
 const wallT=rayWallDist(camera.position,dir,90);
 for(const gd of guards){if(gd.hp<=0)continue;
  const to=new THREE.Vector3(gd.pos.x,1.25,gd.pos.z).sub(camera.position);
  const t=to.dot(dir);if(t<0||t>90)continue;
  const closest=camera.position.clone().add(dir.clone().multiplyScalar(t));
  const d=Math.hypot(closest.x-gd.pos.x,closest.z-gd.pos.z);
  const headshot=closest.y>1.5&&closest.y<1.98&&d<0.3;
  const bodyHit=d<0.42&&closest.y>0.05&&closest.y<1.98;
  if((headshot||bodyHit)&&t<bestD&&t<wallT){
   best=gd;bestD=t;best.headshot=headshot;}}
 const muzzleW=new THREE.Vector3();if(muzzleFlash)muzzleFlash.getWorldPosition(muzzleW);
 else muzzleW.copy(camera.position);
 if(best){G.hits++;damageGuard(best,W.dmg*(best.headshot?2.4:1),false);
  spawnTracer(muzzleW,new THREE.Vector3(best.pos.x,best.headshot?1.68:1.25,best.pos.z));
  const hm=$('hitmarker');hm.style.opacity=1;hm.style.color=best.headshot?'#ff5544':'#ffd166';
  hm.style.transform='translate(-50%,-50%) rotate(45deg) scale('+(best.headshot?1.5:1.15)+')';
  setTimeout(()=>hm.style.opacity=0,110);}
 else{ // impact dust/sparks where the bullet actually stops (wall/cover)
  let impact=null;
  if(isFinite(wallT))impact=camera.position.clone().add(dir.clone().multiplyScalar(wallT));
  else{raycaster.set(camera.position,dir);raycaster.far=90;
   const hits=raycaster.intersectObjects(worldGroup.children,true);
   if(hits.length)impact=hits[0].point;}
  if(impact){spawnPuff(impact,0xcfc8b8);spawnPuff(impact,0xffb45e);
   spawnTracer(muzzleW,impact);}}
 const ch=$('crosshair');if(ch)ch.style.transform='translate(-50%,-50%) scale('+(1+sp*22)+')';}
const raycaster=new THREE.Raycaster();
const puffs=[];const puffGeo=new THREE.SphereGeometry(0.09,6,5);
function spawnPuff(p,color){if(puffs.length>42)return;
 const m=new THREE.Mesh(puffGeo,new THREE.MeshBasicMaterial({color,transparent:true,opacity:0.75,depthWrite:false}));
 m.position.copy(p);scene.add(m);puffs.push({m,t:0});}
function startReload(){const id=player.current;if(!id||player.reloadT>0)return;
 const W=WEAPONS[id],w=player.weapons[id];
 if(!w||w.mag>=W.mag||w.ammo<=0)return;
 player.reloadT=W.reload;player.reloadId=id;SFX.reload();updateAmmoHUD();}
function finishReload(){const id=player.reloadId||player.current;player.reloadId=null;
 if(!id||!player.weapons[id])return;const W=WEAPONS[id],w=player.weapons[id];
 const need=W.mag-w.mag,take=Math.min(need,w.ammo);w.mag+=take;w.ammo-=take;
 if(player.current===id)updateAmmoHUD();}
function tryMelee(){if(player.meleeT>0||player.inVehicle)return;player.meleeT=0.55;
 mouseDown=false;player.fireT=Math.max(player.fireT,0.55); // a punch never fires the weapon
 let best=null,bd=2.3;
 const fx=-Math.sin(player.yaw),fz=-Math.cos(player.yaw);
 for(const gd of guards){if(gd.hp<=0)continue;const d=dist2D(player.pos,gd.pos);
  if(d<bd&&d>0.01&&((gd.pos.x-player.pos.x)*fx+(gd.pos.z-player.pos.z)*fz)/d>0.25){bd=d;best=gd;}}
 SFX.melee();
 if(best){const behind=Math.abs(angleDiff(best.yaw,Math.atan2(player.pos.x-best.pos.x,player.pos.z-best.pos.z)))>2.2;
  damageGuard(best,behind?999:45,behind);
  if(behind)toast('Silent takedown ✓');}}
function angleDiff(a,b){let d=a-b;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;return d;}
function makeNoise(pos,radius){for(const gd of guards){if(gd.hp<=0)continue;
 if(dist2D(pos,gd.pos)<radius&&gd.state!=='combat'){gd.state='suspicious';
  gd.target.copy(pos);gd.susT=4;}}}
function damagePlayer(dmg){if(player.dead||player.god||G.mode!=='play')return;
 player.hp-=dmg;SFX.hurt();$('dmg').style.opacity=0.9;
 setTimeout(()=>$('dmg').style.opacity=player.hp<35?0.45:0,160);
 updateVitals();
 if(player.hp<=0){player.hp=0;die('The guards got you...');}}
function updateCompass(){const el=document.getElementById('compass-strip');
 if(!el)return;const deg=((-player.yaw)*180/Math.PI%360+360)%360;
 el.style.transform='translateX('+(-deg*2)+'px)';
 const o=currentObj();const at=o?atCoord(o):null;const mk=document.getElementById('compass-obj');
 if(mk){if(at){const dx=at[0]-player.pos.x,dz=at[1]-player.pos.z;
   const bearing=((Math.atan2(dx,-dz)*180/Math.PI)+360)%360;
   let rel=((bearing-deg+540)%360)-180;
   mk.style.left='calc(50% + '+(rel*2)+'px)';mk.style.opacity='1';}
  else mk.style.opacity='0';}}
function updateVitals(){$('hp-num').textContent=Math.ceil(player.hp);
 $('hpbar').style.width=clamp(player.hp,0,100)+'%';}
function die(reason){player.dead=true;G.mode='dead';setAlarmSound(false);
 document.exitPointerLock&&document.exitPointerLock();
 $('dead-reason').textContent=reason;$('dead').classList.remove('hidden');
 $('hud').classList.add('hidden');}

function tintGuard(o){const cols={shirt:0x4b5563,pant:0x374151,vest:0x1f2937,head:0xd9a37e,boots:0x141414,gloves:0x1f2937,'cap hat':0x1f2937,hat:0x1f2937,glasses:0x111111,eye:0x111111,walkie:0x111111,small:0x374151};
 o.traverse(m=>{if(!m.isMesh||!m.material)return;
 (Array.isArray(m.material)?m.material:[m.material]).forEach(mat=>{
  const c=cols[(mat.name||'').toLowerCase()];
  if(c!==undefined){mat.map=null;mat.color=new THREE.Color(c);}
  if(mat.emissive)mat.emissive.setHex(0x000000);mat.needsUpdate=true;});});}
// ---------- guards AI ----------
let guardTpls=[],guardTplQuality=-1;
const tracers=[];
function spawnTracer(a,b){const d=a.distanceTo(b);if(d<0.5)return;
 const l=new THREE.Mesh(new THREE.CylinderGeometry(0.012,0.012,d,5),
  new THREE.MeshBasicMaterial({color:0xffd27a,transparent:true,opacity:0.85,depthWrite:false}));
 l.position.copy(a).lerp(b,0.5);
 l.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),
  b.clone().sub(a).normalize());
 scene.add(l);tracers.push({obj:l,t:0.09});}
function dressGuard(ch,idx,elite){
 const tints=[0xffffff,0xdfe8d8,0xe8dcc8,0xd8e2f0,0xf0d8d8,0xe2e2e2];
 const tint=new THREE.Color(elite?0x8a8f9a:tints[idx%tints.length]);
 ch.obj.traverse(m=>{if(m.isMesh&&m.material&&m.material.color&&!m.material.map){
  m.material=Array.isArray(m.material)?m.material.map(x=>x.clone()):m.material.clone();
  (Array.isArray(m.material)?m.material:[m.material]).forEach(x=>{if(x.color)x.color.multiply(tint);});}});
 const gear=new THREE.Group();ch.obj.add(gear);
 const vestMat=new THREE.MeshStandardMaterial({color:elite?0x22262e:0x2e3a2e,roughness:.85});
 const vest=new THREE.Mesh(new THREE.BoxGeometry(0.46,0.52,0.34),vestMat);
 vest.position.set(0,1.32,0.02);vest.castShadow=true;gear.add(vest);
 for(let i=-1;i<=1;i++){const pouch=new THREE.Mesh(new THREE.BoxGeometry(0.11,0.16,0.07),
  new THREE.MeshStandardMaterial({color:0x3a4438,roughness:.9}));
  pouch.position.set(i*0.14,1.18,-0.2);gear.add(pouch);}
 const pack=new THREE.Mesh(new THREE.BoxGeometry(0.38,0.46,0.2),
  new THREE.MeshStandardMaterial({color:0x35402f,roughness:.95}));
 pack.position.set(0,1.34,0.27);pack.castShadow=true;gear.add(pack);
 const helmet=new THREE.Mesh(new THREE.SphereGeometry(0.17,18,12,0,Math.PI*2,0,Math.PI*0.55),
  new THREE.MeshStandardMaterial({color:elite?0x1c2028:0x2c362c,roughness:.6,metalness:.15}));
 helmet.position.set(0,1.66,0);helmet.castShadow=true;gear.add(helmet);
 const brim=new THREE.Mesh(new THREE.CylinderGeometry(0.185,0.185,0.025,18),helmet.material);
 brim.position.set(0,1.66,0);gear.add(brim);
 const dark=new THREE.MeshStandardMaterial({color:0x171c22,roughness:.55,metalness:.2});
 const visor=new THREE.Mesh(new THREE.BoxGeometry(0.24,0.07,0.03),
  new THREE.MeshStandardMaterial({color:0x0b0f14,roughness:.25,metalness:.5}));
 visor.position.set(0,1.6,-0.16);gear.add(visor); // shades/visor, model faces -Z
 const mask=new THREE.Mesh(new THREE.BoxGeometry(0.2,0.12,0.03),dark);
 mask.position.set(0,1.47,-0.155);gear.add(mask);
 const radio=new THREE.Mesh(new THREE.BoxGeometry(0.09,0.16,0.05),dark);
 radio.position.set(-0.3,1.42,-0.12);gear.add(radio);
 const antenna=new THREE.Mesh(new THREE.CylinderGeometry(0.008,0.008,0.34,5),dark);
 antenna.position.set(-0.32,1.66,-0.12);antenna.rotation.z=0.12;gear.add(antenna);
 const belt=new THREE.Mesh(new THREE.BoxGeometry(0.44,0.09,0.32),dark);
 belt.position.set(0,1.02,0.01);gear.add(belt);
 for(const sx of[-1,1]){
  const pad=new THREE.Mesh(new THREE.SphereGeometry(0.11,10,8),vestMat);
  pad.scale.set(1,0.75,1);pad.position.set(sx*0.3,1.52,0);pad.castShadow=true;gear.add(pad);
  const knee=new THREE.Mesh(new THREE.BoxGeometry(0.15,0.2,0.06),dark);
  knee.position.set(sx*0.13,0.52,-0.14);gear.add(knee);
  const boot=new THREE.Mesh(new THREE.BoxGeometry(0.16,0.12,0.3),dark);
  boot.position.set(sx*0.13,0.06,-0.04);gear.add(boot);}
 const band=new THREE.Mesh(new THREE.CylinderGeometry(0.085,0.085,0.09,10),
  new THREE.MeshStandardMaterial({color:elite?0xb03030:0xc8a028,roughness:.8}));
 band.position.set(0.33,1.38,0);band.rotation.z=0.25;gear.add(band);
 const strap=new THREE.Mesh(new THREE.BoxGeometry(0.08,0.5,0.02),dark);
 strap.position.set(0.1,1.34,-0.19);strap.rotation.z=0.5;gear.add(strap);}
function attachGuardWeapon(ch,gd){loadModel('rifle').then(g=>{if(!g)return;
 const w=cloneSkinned(g.scene);w.updateMatrixWorld(true);const b=bboxOf(w);
 const sx=b.max.x-b.min.x,sy=b.max.y-b.min.y,sz=b.max.z-b.min.z;
 const len=Math.max(sx,sy,sz)||1,sc=0.88/len;
 w.scale.multiplyScalar(sc);shadowify(w);
 const cx=(b.min.x+b.max.x)/2,cy=(b.min.y+b.max.y)/2,cz=(b.min.z+b.max.z)/2;
 const holder=new THREE.Group();w.position.set(-cx*sc,-cy*sc,-cz*sc);holder.add(w);
 // guard model forward is local -Z; rifle muzzle is +X -> rotate +90deg about Y
 if(sx>=sz)holder.rotation.y=Math.PI/2;else holder.rotation.y=Math.PI;
 const mount=new THREE.Group();
 mount.position.set(0.16,1.34,-0.3);mount.rotation.set(0.04,0.1,0.03);
 mount.add(holder);ch.obj.add(mount);
 if(gd){gd.weaponObj=mount;gd.weaponBaseZ=-0.3;}
 }).catch(()=>{});}
async function spawnAmbient(def,idx){
 const named={villa:['ivan'],island:['ivan'],office:['sarah'],bank:['hale','sarah'],
  factory:['hale'],village:['nader'],tunnel:['nader'],hotel:['sarah']}[def.tpl]||[];
 const spots=[[-6,-16],[7,-15],[-9,6],[9,4]];
 let si=0;
 for(const key of named){const tpl=await loadCharTemplate(key);if(!tpl)continue;
  const ch=spawnChar(tpl,1.78);const [x,z]=spots[si++%spots.length];
  ch.obj.position.set(x,0,z);ch.obj.rotation.y=Math.PI;scene.add(ch.obj);
  const clips=Object.keys(tpl.clips);
  const idle=clips.find(c=>/idle|stand|talk/i.test(c))||clips[0];
  if(idle)ch.play(idle);dynamicProps.push({obj:ch.obj,prop:true});}
 if(['village','hotel','office','bank','island','villa'].includes(def.tpl)){
  const civs=Object.keys(HD.models).filter(k=>k.startsWith('civilian_')&&k.endsWith('_hd'));
  for(let i=0;i<Math.min(4,civs.length);i++){
   const tpl=await loadCharTemplate(civs[(idx+i)%civs.length].replace(/_hd$/,''));
   if(!tpl)continue;const ch=spawnChar(tpl,1.72);
   const [x,z]=spots[(si+i)%spots.length];
   ch.obj.position.set(x+2,0,z+3);scene.add(ch.obj);
   const clips=Object.keys(tpl.clips);
   const walk=clips.find(c=>/walk/i.test(c))||clips[0];
   if(walk)ch.play(walk);
   dynamicProps.push({obj:ch.obj,prop:true,wander:{cx:x+2,cz:z+3,t:Math.random()*6}});}}}
const GUARD_ROUTES={
 prison:[[[-22,-21],[-10,-21]],[[-10,-22],[-21,-20]],[[-4,-25],[4,-25]],
  [[10,-26],[22,-24]],[[10,-8],[22,-14]],[[22,-6],[11,-15]],
  [[-20,-7],[-10,-7]],[[-4,-6],[4,-15]],[[-18,8],[-18,21]],
  [[-6,14],[6,21]],[[14,8],[21,20]],[[-8,27],[8,27]],
  [[8,24],[-8,24]],[[0,3],[0,12]]],
 warehouse:[[[-16,-8],[-16,-24]],[[0,-8],[0,-24]],[[16,-8],[16,-24]],
  [[-8,-16],[8,-16]],[[-14,8],[14,8]],[[19,-21],[19,-27]]],
 villa:[[[-10,-14],[10,-14]],[[0,-24],[0,-12]],[[-18,4],[18,4]],
  [[-10,-24],[-10,-13]],[[10,-24],[10,-13]],[[-14,16],[14,16]]],
 hotel:[[[-12,-12],[12,-12]],[[0,-24],[0,-9]],[[-16,-20],[16,-20]],
  [[-8,4],[8,4]],[[0,-16],[-14,-16]],[[14,-16],[0,-16]]],
 bank:[[[-12,-12],[12,-12]],[[0,-16],[0,-9]],[[-16,-20],[16,-20]],
  [[-8,4],[8,4]],[[0,-21],[-10,-21]],[[10,-21],[0,-21]]],
 office:[[[-14,-14],[14,-14]],[[0,-24],[0,-10]],[[-16,-20],[16,-20]],
  [[-8,4],[8,4]],[[15,-24],[15,-28]],[[0,-17],[-12,-17]]],
 factory:[[[-18,-14],[18,-14]],[[0,-24],[0,-6]],[[-14,-20],[14,-20]],
  [[-14,6],[14,6]],[[0,-14],[-18,-14]],[[18,-14],[0,-14]]],
 containers:[[[-16,-6],[16,-6]],[[-8,-14],[8,-14]],[[-18,8],[18,8]],
  [[0,-16],[0,12]],[[-20,16],[20,16]],[[18,-10],[18,-12]]],
 airfield:[[[-16,-20],[-16,-27]],[[8,-20],[8,14]],[[-4,-8],[-4,16]],
  [[14,-14],[20,-20]],[[-14,8],[14,8]],[[3,-26],[3,20]]],
 convoy:[[[-6,16],[6,16]],[[-6,0],[6,0]],[[-6,-14],[6,-14]],
  [[0,20],[0,-22]],[[-8,8],[8,-8]],[[8,8],[-8,-8]]],
 village:[[[-8,-14],[8,-14]],[[-8,2],[8,2]],[[-8,16],[8,16]],
  [[0,20],[0,-18]],[[-12,-8],[12,-8]],[[12,10],[-12,10]]],
 tunnel:[[[-4,16],[4,16]],[[-4,2],[4,2]],[[-4,-12],[4,-12]],
  [[0,20],[0,-20]],[[-5,-6],[5,-18]],[[5,-6],[-5,-18]]],
 train:[[[6,16],[6,-16]],[[0,14],[0,-14]],[[-14,8],[-14,-12]],
  [[6,2],[6,18]],[[-8,18],[2,18]],[[12,10],[12,-10]]],
 tower:[[[-16,-23],[-16,-20]],[[0,-16],[0,10]],[[-12,6],[12,6]],
  [[14,-20],[20,-14]],[[-18,14],[18,14]],[[0,-8],[-10,-8]]],
 island:[[[-6,-20],[6,-20]],[[0,-24],[0,-12]],[[-14,4],[14,4]],
  [[0,10],[0,-8]],[[-16,14],[16,14]],[[10,-20],[-10,-20]]],
 open:[[[-8,10],[8,10]],[[-6,-6],[6,-6]],[[-16,-21],[-16,-26]],
  [[0,18],[0,-14]],[[-14,16],[14,16]],[[10,-14],[-10,-14]]]};
async function spawnGuards(count,elite=false){guards=[];boss=null;
 const def=currentDef();
 const routes=(GUARD_ROUTES[def.tpl]||GUARD_ROUTES.open).concat([
  [[-29,28],[-29,-24]],[[29,-24],[29,28]],[[-24,-34],[24,-34]],
  [[24,32],[-24,32]],[[-29,-8],[29,-8]],[[29,15],[-29,15]]]);
 const spots=[[-14,4],[14,2],[-8,-10],[9,-12],[0,-20],[-19,-18],[19,-19],[-5,14],[6,15],
  [-21,8],[21,10],[0,-6],[-12,-24],[13,-26]];
 for(let i=0;i<count;i++){const tpl=guardTpls[i%guardTpls.length];
  const ch=spawnChar(tpl,1.8);
  const route=routes[i%routes.length];
  const [x,z]=route[0];
  ch.obj.position.set(x,0,z);scene.add(ch.obj);
  const names=guardClipNames(tpl);
  tintGuard(ch.obj);const gd={char:ch,pos:new THREE.Vector3(x,0,z),yaw:Math.random()*6.28,
   hp:elite?150:100,maxHp:elite?150:100,state:'patrol',names,
   patrol:route,wp:1%route.length,waitT:Math.random()*2,
   target:new THREE.Vector3(),susT:0,seeT:0,lostT:0,shootT:1+Math.random(),
   burst:0,reloadT:0,speed:1.5+Math.random()*0.3,elite,deadT:0,flashT:0};
  guards.push(gd);ch.play(names.walk);dressGuard(ch,guards.length,elite);attachGuardWeapon(ch,gd);}
 return guards;}
function damageGuard(gd,dmg,silent){if(gd.hp<=0)return;gd.hp-=dmg;gd.flashT=0.12;gd.flinchT=0.35;
 spawnPuff(new THREE.Vector3(gd.pos.x,1.3,gd.pos.z),0xa83232);
 if(gd.hp<=0){gd.state='dead';gd.deadT=0;G.kills++;if(silent)G.silentKills++;
  toast(silent?'Silent takedown':'Guard down');SFX.bodyFall(gd.pos);
  dropPickup(gd.pos.x,gd.pos.z,Math.random()<0.55?'ammo':'health');
  checkObjectiveProgress();
 }else{gd.state='combat';gd.target.copy(player.pos);raiseAlarm();}}
function raiseAlarm(){if(G.alarmOff||G.alarm)return;G.alarm=true;G.alarms++;
 $('alarm').classList.remove('hidden');setAlarmSound(true);setMusicState('alarm');
 SFX.cameraAlert();toast('⚠ ALARM TRIGGERED!');
 for(const gd of guards)if(gd.hp>0&&gd.state==='patrol'){
  gd.state='search';gd.target.copy(player.pos);gd.susT=9;}}
function clearAlarm(){G.alarm=false;$('alarm').classList.add('hidden');setAlarmSound(false);setMusicState('stealth');}
function guardSeesPlayer(gd){const d=dist2D(gd.pos,player.pos);
 const range=player.stance==='crouch'?15:player.stance==='prone'?10:24;
 if(d>range)return false;
 const ang=Math.atan2(player.pos.x-gd.pos.x,player.pos.z-gd.pos.z);
 if(d>2.2&&Math.abs(angleDiff(ang,gd.yaw))>1.15)return false;
 const coverH=player.stance==='prone'?0.55:player.stance==='crouch'?1.0:1.2;
 return lineOfSight(gd.pos,player.pos,coverH);}
function moveGuard(gd,tx,tz,speed,dt){const dx=tx-gd.pos.x,dz=tz-gd.pos.z;
 const d=Math.hypot(dx,dz);if(d<0.35)return true;
 const want=Math.atan2(dx,dz);gd.yaw+=clamp(angleDiff(want,gd.yaw),-dt*4.6,dt*4.6);
 const ox=gd.pos.x,oz=gd.pos.z;
 const align=Math.max(0,Math.cos(angleDiff(want,gd.yaw)));
 moveCircle(gd.pos,Math.sin(gd.yaw)*speed*align,Math.cos(gd.yaw)*speed*align,dt,0.42);
 gd.pos.x=clamp(gd.pos.x,-BOUND.x+0.6,BOUND.x-0.6);
 gd.pos.z=clamp(gd.pos.z,BOUND.zMin+0.6,BOUND.zMax-0.6);collideCircle(gd.pos,0.42);
 gd.moveSpeed=dt>0?Math.hypot(gd.pos.x-ox,gd.pos.z-oz)/dt:0;
 if(gd.moveSpeed<speed*0.25&&d>1.2){gd.stuckT=(gd.stuckT||0)+dt;
  if(gd.stuckT>0.7){gd.stuckT=0;gd.yaw+=(gd.side||1)*1.1;gd.side=-(gd.side||1);}}
 else gd.stuckT=0;
 // separation from other guards + player, then re-collide so a push can
 // never shove a guard inside a wall/cover (no penetration, no stuck)
 for(let pass=0;pass<2;pass++){
  for(const o of guards){if(o===gd||o.hp<=0)continue;
   const dd=dist2D(gd.pos,o.pos);if(dd<0.85&&dd>0.001){
    gd.pos.x+=(gd.pos.x-o.pos.x)/dd*(0.85-dd)*0.5;
    gd.pos.z+=(gd.pos.z-o.pos.z)/dd*(0.85-dd)*0.5;}}
  const pd=dist2D(gd.pos,player.pos);
  if(pd<0.85&&pd>0.001&&!player.inVehicle){
   gd.pos.x+=(gd.pos.x-player.pos.x)/pd*(0.85-pd)*0.5;
   gd.pos.z+=(gd.pos.z-player.pos.z)/pd*(0.85-pd)*0.5;}
  gd.pos.x=clamp(gd.pos.x,-BOUND.x+0.6,BOUND.x-0.6);
  gd.pos.z=clamp(gd.pos.z,BOUND.zMin+0.6,BOUND.zMax-0.6);
  collideCircle(gd.pos,0.42);}
 return d<0.7;}
function updateGuard(gd,dt){const ch=gd.char;gd.moveSpeed=0;
 if(gd.weaponObj)gd.weaponObj.position.z=lerp(gd.weaponObj.position.z,gd.weaponBaseZ||-0.3,Math.min(1,dt*9));
 if(gd.hp<=0){gd.deadT+=dt;
  if(gd.names.death)ch.play(gd.names.death,false,1);
  else{ch.obj.rotation.x=Math.max(-Math.PI/2,ch.obj.rotation.x-dt*3.2);
   ch.obj.position.y=Math.max(-0.55,ch.obj.position.y-dt*0.5);}
  return;}
 if(gd.flashT>0)gd.flashT-=dt;
 gd._seeT=(gd._seeT||0)-dt;
 if(gd._seeT<=0){gd._seeT=0.12+((gd._phase=(gd._phase||Math.random()*0.12))%0.05);
  gd._sees=G.mode==='play'&&!player.dead&&guardSeesPlayer(gd);}
 const sees=!!gd._sees;
 if(sees){gd.seeT+=dt;gd.lostT=0;gd.target.copy(player.pos);
  if(gd.seeT>0.45&&gd.state!=='combat'){gd.state='combat';raiseAlarm();}}
 else{gd.seeT=Math.max(0,gd.seeT-dt*0.7);
  if(gd.state==='combat'){gd.lostT+=dt;if(gd.lostT>6){gd.state='search';gd.susT=7;}}}
 let moving=false,running=false;
 if(gd.state==='patrol'){const [tx,tz]=gd.patrol[gd.wp];
  if(gd.waitT>0){gd.waitT-=dt;ch.play(gd.names.hold);}
  else{moving=true;if(moveGuard(gd,tx,tz,gd.speed,dt)){gd.wp=(gd.wp+1)%gd.patrol.length;gd.waitT=1.4+Math.random()*1.6;}}}
 else if(gd.state==='suspicious'||gd.state==='search'){gd.susT-=dt;moving=true;running=gd.state==='search';
  if(moveGuard(gd,gd.target.x,gd.target.z,running?3.1:2.1,dt)||gd.susT<=0){
   gd.state='patrol';gd.waitT=0.8;}}
 else if(gd.state==='combat'){const d=dist2D(gd.pos,player.pos);
  const want=Math.atan2(player.pos.x-gd.pos.x,player.pos.z-gd.pos.z);
  gd.yaw+=clamp(angleDiff(want,gd.yaw),-dt*5,dt*5);
  if(!sees||d>15){moving=true;running=true;moveGuard(gd,gd.target.x,gd.target.z,3.4,dt);}
  else if(d<5){moving=true; // backpedal, keep facing (and shooting at) the player
   moveCircle(gd.pos,-Math.sin(gd.yaw)*1.7,-Math.cos(gd.yaw)*1.7,dt,0.42);
   collideCircle(gd.pos,0.42);gd.moveSpeed=1.7;}
  // shooting
  gd.shootT-=dt;if(gd.reloadT>0)gd.reloadT-=dt;
  if(sees&&gd.shootT<=0&&gd.reloadT<=0){if(gd.burst<=0){gd.burst=3;gd.reloadT=1.6;gd.shootT=1.6;}
   else{gd.burst--;gd.shootT=0.16;SFX.shootGuard(gd.pos);setMusicState('combat');
   if(gd.weaponObj)gd.weaponObj.position.z=(gd.weaponBaseZ||-0.3)+0.09;
   const muzzle=new THREE.Vector3(gd.pos.x+Math.sin(gd.yaw)*0.55,1.42,gd.pos.z+Math.cos(gd.yaw)*0.55);
   spawnPuff(muzzle,0xffc266);
   spawnTracer(muzzle,player.pos.clone().add(new THREE.Vector3((Math.random()-0.5)*0.7,1.25+Math.random()*0.5,(Math.random()-0.5)*0.7)));
   const hitP=clamp(0.62-d*0.016-(player.stance==='prone'?0.18:player.stance==='crouch'?0.1:0)
    -(keys.ShiftLeft?0.08:0),0.08,0.6);
   if(Math.random()<hitP)damagePlayer(gd.elite?13:9);
   else spawnPuff(player.pos.clone().add(new THREE.Vector3((Math.random()-0.5)*2,1+Math.random(),(Math.random()-0.5)*2)),0xcfc8b8);
   if(gd.burst<=0)gd.shootT=1.1+Math.random()*0.9;}}}
 const ms=gd.moveSpeed||0;
 ch.play(moving&&ms>0.25?(running?gd.names.run:gd.names.walk):gd.names.hold,true,
  clamp(ms/(running?3.3:1.5),0.55,1.3));
 if(gd.flinchT>0){gd.flinchT-=dt;ch.obj.rotation.z=Math.sin(gd.flinchT*20)*0.12*gd.flinchT*2.6;}
 else ch.obj.rotation.z=0;
 ch.obj.position.copy(gd.pos);
 ch.obj.rotation.y=gd.yaw+(gd.faceOffset!==undefined?gd.faceOffset:Math.PI); // guard model forward is -Z
 const flashOn=gd.flashT>0;
 if(flashOn!==gd._flashOn){gd._flashOn=flashOn;
  ch.obj.traverse(m=>{if(m.isMesh&&m.material&&m.material.emissive)
   m.material.emissive.setHex(flashOn?0x661111:0x000000);});}}
// ---------- pickups / interactables / markers ----------
function dropPickup(x,z,kind){const g=new THREE.Group();
 const m=new THREE.Mesh(new THREE.BoxGeometry(0.42,0.22,0.42),
  new THREE.MeshStandardMaterial({color:kind==='health'?0xd8dde2:0x5d6148,roughness:.6,
   emissive:kind==='health'?0x551111:0x223311,emissiveIntensity:.7}));
 m.position.y=0.25;g.add(m);
 if(kind==='health'){const c1=new THREE.Mesh(new THREE.BoxGeometry(0.3,0.1,0.12),MAT.red);
  c1.position.y=0.38;g.add(c1);const c2=new THREE.Mesh(new THREE.BoxGeometry(0.12,0.1,0.3),MAT.red);
  c2.position.y=0.38;g.add(c2);}
 g.position.set(x,0,z);scene.add(g);
 pickups.push({obj:g,kind,pos:new THREE.Vector3(x,0,z),t:Math.random()*6});}
function addMarker(x,z,color=0xffd166){const g=new THREE.Group();
 const beam=new THREE.Mesh(new THREE.CylinderGeometry(0.2,0.2,6,12,1,true),
  new THREE.MeshBasicMaterial({color,transparent:true,opacity:0.18,side:THREE.DoubleSide,depthWrite:false}));
 beam.position.y=3.5;g.add(beam);
 const ring=new THREE.Mesh(new THREE.TorusGeometry(0.85,0.05,8,28),
  new THREE.MeshBasicMaterial({color}));
 ring.rotation.x=Math.PI/2;ring.position.y=0.08;g.add(ring);
 g.position.set(x,0,z);scene.add(g);markers.push(g);return g;}
function clearMarkers(){for(const m of markers)scene.remove(m);markers=[];}
function toast(msg,ms=2600){const t=$('toast');t.textContent=msg;t.style.opacity=1;
 clearTimeout(t._h);t._h=setTimeout(()=>t.style.opacity=0,ms);}
function subtitle(who,text){const s=$('subtitle');
 s.innerHTML=(who?'<span class="who">'+who+':</span> ':'')+text;
 s.classList.remove('hidden');}
function hideSubtitle(){$('subtitle').classList.add('hidden');}

// ---------- mission flow ----------
let objState={};
function currentDef(){return MISSIONS_DEF[G.mission];}
function currentObj(){return currentDef().obj[G.objIdx];}
function atCoord(o){if(!o||!o.at)return null;return Array.isArray(o.at)?o.at:Z[o.at];}
async function startMission(idx,skipIntro=false){
 if(idx>=save.unlocked&&!window.__allowLocked){buildMissionList();showScreen('missions');
  toast('🔒 Mission locked — finish Mission '+idx+' first',3600);return;}
 G.mission=idx;const def=currentDef();
 G.objIdx=0;G.time=0;G.alarms=0;G.silentKills=0;G.kills=0;G.shots=0;G.hits=0;G.intel=0;
 G.alarm=false;G.alarmOff=false;G.paused=false;player.dead=false;player.god=false;player.hp=100;
 player.weapons={};player.current=null;player.inVehicle=false;apcSpeed=0;
 clearAlarm();await applyThemeHD(def,idx);buildLevel(def,idx);
 if(guardTplQuality!==quality||!guardTpls.length){
  guardTpls=[await loadCharTemplate('guard_security'),await loadCharTemplate('guard_naval')].filter(Boolean);
  guardTplQuality=quality;}
 chapterAudio(idx,def.theme);preloadVoice(idx);
 if(hdOn())spawnAmbient(def,idx);
 // clear old actors
 for(const gd of guards)scene.remove(gd.char.obj);
 for(const p of pickups)scene.remove(p.obj);
 pickups=[];interactables=[];clearMarkers();
 if(markChar)scene.remove(markChar.obj);if(damianChar)scene.remove(damianChar.obj);
 if(apcObj)scene.remove(apcObj);
 player.pos.set(0,0,24);player.yaw=0;player.pitch=0;player.vel.set(0,0,0);
 if(def.weapon!=='none')giveWeapon(def.weapon);
 if(def.weapon==='rifle')giveWeapon('pistol'),player.current='rifle',buildViewmodel();
 if([6,12,16,19].includes(idx))giveWeapon('sniper',20),player.current=def.weapon==='none'?'sniper':player.current;
 if([3,7,14,17].includes(idx))giveWeapon('shotgun',24),player.current=def.weapon==='none'?'shotgun':player.current;
 buildViewmodel();
 await spawnGuards(def.guards+5,idx>=17);
 setupObjectiveProps();
 saveCheckpoint(true);
 updateVitals();updateAmmoHUD();
 $('menu').classList.add('hidden');$('missions').classList.add('hidden');
 $('result').classList.add('hidden');$('dead').classList.add('hidden');
 $('pause').classList.add('hidden');$('hud').classList.remove('hidden');
 if(skipIntro){beginPlay();}
 else startCutscene(def.intro,()=>beginPlay(),true);
}
function beginPlay(){G.mode='play';G.startedAt=performance.now();
 if(G.mission===0&&G.objIdx===0&&!cellOpen){player.pos.set(-19,0,-26.8);player.yaw=Math.PI;player.pitch=0;
  toast('You are inside the cell — find a metal wire in the bed on your left (E)',5200);}
 setObjectiveUI();lockPointer();}
function setObjectiveUI(){const o=currentObj();if(!o)return;objState.killBase=G.kills;G.defendT=0;
 const hint={interact:' — go to the yellow marker, then press E',
  collect:' — hold E on each green-marked item',destroy:' — hold E on each marked crate',
  reach:' — go to the yellow marker',vehicle:' — press E at the APC, then drive out the gate',
  cell:hasWire?' — go to the cell door marker and hold E':' — go to the yellow marker at the bed and hold E',
  eliminate:' — follow the markers'}[o.type]||'';
 $('obj-text').textContent=o.text+hint;
 const oh=$('obj-head');if(oh)oh.textContent='Mission '+(G.mission+1)+' — '+MISSIONS[G.mission]
  +'  ·  Objective '+(G.objIdx+1)+' / '+currentDef().obj.length;
 clearMarkers();
 const at=atCoord(o);
 if(at)addMarker(at[0],at[1]);
 if(o.type==='collect'||o.type==='destroy')
  for(const it of objState.items||[])if(!it.done)addMarker(it.pos.x,it.pos.z,0x7ee2a8);
 if(o.type==='vehicle')addMarker(apcPos.x,apcPos.z,0x7ec8e2);
 if(o.type==='boss'&&boss)addMarker(boss.pos.x,boss.pos.z,0xff6b6b);
 if(o.type==='cell')addMarker(hasWire?-18.2:-20.2,hasWire?-24:-28.6,0xffd166);
 if(G.mission===0&&G.objIdx===4){addMarker(0,28,0xff6b6b);addMarker(-23.6,18,0x7ee2a8);spawnGateWave();}}

// ---------- HD dressing: real models per theme (Medium/High only) ----------
function findHD(...pats){const keys=Object.keys(HD.models);
 for(const pat of pats){const k=keys.find(x=>x.toLowerCase().includes(pat));if(k)return k;}
 return null;}
function placeHD(key,x,z,ry,targetH,targetLen,collide=true){
 if(!key||!HD.models[key])return;const gen=levelGen;
 loadModel(key).then(g=>{if(!g||gen!==levelGen)return;const o=g.scene.clone(true);
  if(targetLen){const b=bboxOf(o);const len=Math.max(b.max.x-b.min.x,b.max.z-b.min.z)||1;
   o.scale.multiplyScalar(targetLen/len);}
  else if(targetH)normalizeHeight(o,targetH);
  shadowify(o);o.position.x=x;o.position.z=z;o.rotation.y=ry||0;
  o.updateMatrixWorld(true);const gb=bboxOf(o);o.position.y-=gb.min.y; // sit on ground
  scene.add(o);dynamicProps.push({obj:o,prop:true});
  if(collide){o.updateMatrixWorld(true);const b=bboxOf(o);
   const w=Math.max(0.5,b.max.x-b.min.x),d=Math.max(0.5,b.max.z-b.min.z);
   if(b.max.y-b.min.y>0.55)addCollider((b.min.x+b.max.x)/2,(b.min.z+b.max.z)/2,
    w*0.92,d*0.92,b.max.y-b.min.y,'hdprop');}
 }).catch(()=>{});}
const HD_VEHICLES={
 prison:[['veh_pickup','pickup',-20,20,0.4,5.2],['veh_truck','truck',21,18,-0.3,8]],
 open:[['veh_pickup','pickup',19,18,0.8,5.2]],
 containers:[['veh_forklift','forklift',-13,-2,0.7,3.2],['veh_truck','truck',20,16,0,8],['veh_boat','boat',-21,-26,0.2,11]],
 warehouse:[['veh_forklift','forklift',-11,2,0.5,3.2],['veh_pickup','pickup',20,18,-0.4,5.2]],
 villa:[['veh_car','car',17,17,0.3,4.6],['veh_pickup','pickup',-20,19,1.2,5.2]],
 airfield:[['veh_plane','plane',-14,-16,0.35,11],['veh_plane','plane',15,-22,-0.3,11],
  ['veh_helicopter','helicopter',17,6,2.6,10],['veh_pickup','pickup',-20,16,0.5,5.2]],
 convoy:[['veh_truck','truck',0,2,0.06,9],['veh_truck','truck',-2,-13,-0.05,9],
  ['veh_pickup','pickup',1,-25,0.4,5.4]],
 village:[['veh_pickup','pickup',-19,20,0.9,5.2],['veh_car','car',20,8,-0.5,4.6]],
 tunnel:[['veh_locomotive','locomotive',0,-25,0,13],['veh_wagon','wagon',0,-13,0,10]],
 train:[['veh_locomotive','locomotive',-7,-14,Math.PI/2,13],['veh_wagon','wagon',9,-8,Math.PI/2,10],
  ['veh_wagon','wagon',9,4,Math.PI/2,10]],
 hotel:[['veh_car','car',-18,18,0.2,4.6],['veh_car','car',18,18,-0.2,4.6]],
 bank:[['veh_car','car',-19,17,0.1,4.6],['veh_pickup','pickup',20,15,0.7,5.2]],
 tower:[['veh_pickup','pickup',18,16,0.6,5.2]],
 office:[['veh_car','car',-18,18,0,4.6],['veh_car','car',18,18,0.15,4.6]],
 factory:[['veh_forklift','forklift',-12,-2,0.9,3.2],['veh_truck','truck',20,15,0,8]],
 island:[['veh_boat','boat',0,28,0,11],['veh_pickup','pickup',-20,16,1.1,5.2]]};
const HD_PROP_PATTERNS={
 prison:['bunk','bed','locker','desk','chair','shelf','toilet','sink','barrel','crate','fence','tower','monitor','console','cabinet','table'],
 open:['tree','rock','pine','bush','crate','barrel','tent','fence'],
 containers:['container','crate','barrel','pallet','forklift','crane','shelf','tank'],
 warehouse:['shelf','rack','crate','pallet','barrel','forklift','box','desk','locker'],
 villa:['sofa','chair','table','lamp','plant','tree','pool','bed','desk','shelf','statue'],
 airfield:['crate','barrel','tank','tower','fence','scaffold','ladder','cone'],
 convoy:['crate','barrel','rock','sandbag','tank','tire'],
 village:['tree','crate','barrel','fence','well','cart','bench','lamp'],
 tunnel:['crate','barrel','rail','pipe','lamp','scaffold','cart','tank'],
 train:['crate','barrel','bench','lamp','sign','pallet','cart'],
 hotel:['sofa','chair','table','lamp','bed','desk','plant','shelf','counter'],
 bank:['desk','chair','vault','safe','counter','plant','shelf','table','lamp'],
 tower:['antenna','dish','crate','barrel','fence','generator','console','tower'],
 office:['desk','chair','monitor','shelf','plant','sofa','table','cabinet','printer'],
 factory:['machine','tank','pipe','barrel','crate','shelf','console','generator','scaffold'],
 island:['tree','palm','rock','crate','barrel','bench','table','chair','boat']};
function placeHDDressing(def,idx){if(!hdOn()||idx===0||idx===17)return;
 const rnd=seededRand(500+idx*7);
 for(const [key,pat,x,z,ry,len] of (HD_VEHICLES[def.tpl]||[]))
  placeHD(HD.models[key]?key:findHD(pat),x,z,ry,0,len);
 const pats=HD_PROP_PATTERNS[def.tpl]||[];
 const WALL_ITEM=/wall|ceiling|hanging|poster|sign|board|clock|mirror|sconce|troffer|beacon|panel|dispenser|holder|extinguisher|house|building|roof|arch_|env_|doorway|window|vent|speaker|notice|clipboard|card_reader|detector|hairdryer|toiletroll|roomsign|logo|wayfinding|cellnumber|tier|searchlight|camera/;
 const allProps=Object.keys(HD.models).filter(k=>k.startsWith('prop_')&&k.endsWith('_hd')&&!WALL_ITEM.test(k));
 const themed=allProps.filter(k=>pats.some(pat=>k.toLowerCase().includes(pat)));
 const rest=allProps.filter(k=>!themed.includes(k));
 // deterministic shuffle of rest, rotate slice per mission for full coverage over 20 missions
 const sh=seededRand(9000+idx*131);
 const shuffled=rest.slice();for(let i=shuffled.length-1;i>0;i--){const j=(sh()*(i+1))|0;[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];}
 const count=quality===2?22:12;
 const chosen=[];const seen=new Set();
 for(const k of themed){if(chosen.length>=Math.ceil(count*0.55))break;if(!seen.has(k)){seen.add(k);chosen.push(k);}}
 for(const k of shuffled){if(chosen.length>=count)break;if(!seen.has(k)){seen.add(k);chosen.push(k);}}
 const slots=[];
 for(let i=0;i<count*2;i++){const side=i%2?1:-1;
  slots.push([side*(9+rnd()*25),['warehouse','villa','hotel','bank','office','factory','train','tunnel'].includes(def.tpl)?4+rnd()*30:32-rnd()*70]);}
 let placed=0;
 for(let i=0;i<slots.length&&placed<count;i++){
  const key=chosen[placed%chosen.length];const [x,z]=slots[i];
  if(Math.abs(x)<6.5)continue;
  if(Object.values(Z).some(([zx,zz])=>Math.hypot(x-zx,z-zz)<4.5))continue;
  if(Math.hypot(x,z-24)<5.5||Math.hypot(x-10,z+19)<5.5)continue;
  // never inside existing geometry, doorways or objective spots
  if(colliders.some(c=>x>c.minX-1.6&&x<c.maxX+1.6&&z>c.minZ-1.6&&z<c.maxZ+1.6))continue;
  if(interactables.some(it=>Math.hypot(x-it.pos.x,z-it.pos.z)<3.2))continue;
  if(!clearOfRoutes(x,z))continue;
  placeHD(key,x,z,rnd()*6.28,1.0+rnd()*1.3,0,
   !/grass|fern|shrub|placard/.test(key));
  placed++;}}

function interactAction(o){const t=(o.text||'').toLowerCase();
 if(o.item==='pistol')return{label:'Pick up the suppressed pistol',hold:0.4};
 if(o.item==='rifle')return{label:'Pick up the assault rifle',hold:0.4};
 if(o.item==='alarmOff'||/disable.*(camera|alarm)/.test(t))return{label:'Disable the cameras and alarm',hold:1.6};
 if(/hostage|prisoner/.test(t))return{label:'Free them (cut the ropes)',hold:1.6};
 if(/vault/.test(t)&&/open/.test(t))return{label:'Open the vault door',hold:1.8};
 if(/vault key/.test(t))return{label:'Take the vault key',hold:0.5};
 if(/transmitter|comms station/.test(t))return{label:'Use the transmitter console',hold:1.6};
 if(/photograph|tracker/.test(t))return{label:'Photograph it and plant the tracker',hold:1.4};
 if(/ledger|files|documents|lists/.test(t))return{label:'Take the documents',hold:0.9};
 if(/detach/.test(t))return{label:'Detach the weapons car coupling',hold:1.6};
 if(/plane/.test(t))return{label:'Disable the plane engine',hold:1.6};
 if(/ship/.test(t))return{label:'Disable the ship engine',hold:1.6};
 if(/escort/.test(t))return{label:'Talk to Sarah — follow me',hold:0.6};
 if(/gate/.test(t))return{label:'Open the inner gate',hold:1.4};
 if(o.type==='destroy'){
  if(/fuel tank|fuel valve/.test(t))return{label:'Plant a charge on the fuel tank',hold:1.4};
  if(/crate|shipment/.test(t))return{label:'Plant a charge on the shipment crate',hold:1.4};
  if(/cart/.test(t))return{label:'Plant a charge on the cargo cart',hold:1.4};
  if(/production|stores/.test(t))return{label:'Plant explosives on the production line',hold:1.4};
  if(/crane|defense/.test(t))return{label:'Plant a charge on the crane',hold:1.4};
  if(/helicopter/.test(t))return{label:'Disable the helicopter engine',hold:1.6};
  return{label:'Plant a charge and destroy it',hold:1.4};}
 if(o.type==='collect')return{label:'Collect the evidence',hold:0.9};
 return{label:o.text,hold:1.1};}
function setupObjectiveProps(){const def=currentDef();objState={items:[]};
 objState.gateWaveSpawned=false;placeHDDressing(def,G.mission);
 // APC always present (escape / set dressing)
 loadModel('apc').then(g=>{if(!g)return;apcObj=g.scene.clone(true);
  const b=bboxOf(apcObj),len=Math.max(b.max.x-b.min.x,b.max.z-b.min.z);
  apcObj.scale.setScalar(5.8/len);shadowify(apcObj);
  if(G.mission===0||G.mission===17){apcPos.set(17,0,19);apcYaw=0;}
  else{apcPos.set(10,0,-19);apcYaw=0;}apcObj.position.copy(apcPos);apcObj.rotation.y=apcYaw;
  apcObj.rotation.order='YXZ';
  const b2=bboxOf(apcObj);apcObj.position.y-=b2.min.y;apcObj.userData.groundY=apcObj.position.y;
  scene.add(apcObj);addApcCollider();});
 // prison compound interactables (mission 1); main base reuses the compound
 if(G.mission===0)setupPrisonInteractables();
 // interact / collect / destroy props
 def.obj.forEach((o,oi)=>{
  if(G.mission===0&&oi===1){const x=-14,z=-21;
   box(1.9,1.05,0.9,x,0.53,z,MAT.metal);
   const gun=box(0.42,0.09,0.14,x,1.12,z,new THREE.MeshStandardMaterial(
    {color:0x22262b,emissive:0x2a4a2a,emissiveIntensity:.9,metalness:.7,roughness:.35}),{collide:false});
   gun.rotation.y=0.5;dynamicProps.push({obj:gun,pulse:true});
   interactables.push({pos:new THREE.Vector3(x,0,z),objIdx:oi,
    label:'Press E — Pick up the suppressed pistol',hold:0.4,action:'Pick up the suppressed pistol'});return;}
  if(o.type==='interact'&&o.at){const [x,z]=atCoord(o);
   const desk=box(1.9,1.05,0.9,x,0.53,z,MAT.metal);
   const scr=box(1.1,0.65,0.07,x,1.45,z-0.25,MAT.screen,{collide:false});
   const act=interactAction(o);
   const glow=box(0.55,0.16,0.4,x,1.18,z,new THREE.MeshStandardMaterial(
    {color:0x223311,emissive:0xffd166,emissiveIntensity:1.6,roughness:.4}),{collide:false});
   dynamicProps.push({obj:glow,pulse:true});
   interactables.push({pos:new THREE.Vector3(x,0,z),objIdx:oi,
    label:(act.hold>0.9?'Hold E — ':'Press E — ')+act.label,hold:act.hold,
    action:act.label});}
  if(o.type==='collect'||o.type==='destroy'){
   const spots=[[-34.2,12.5],[29.8,12.5],[17,33.8],[-23,33.8],[29.8,-10.5],[-34.2,-32.5]];
   for(let i=0;i<(o.n||2);i++){const [x,z]=spots[i%spots.length];
    const isD=o.type==='destroy';
    const m=box(1.15,1.15,1.15,x,0.58,z,isD?new THREE.MeshStandardMaterial(
     {color:0x8e2f26,roughness:.6,emissive:0x441111,emissiveIntensity:.8}):MAT.crate);
    const act=interactAction(o);
    const it={pos:new THREE.Vector3(x,0,z),objIdx:oi,done:false,mesh:m,
     label:'Hold E — '+act.label+' ('+(i+1)+'/'+(o.n||2)+')',action:act.label,hold:1.1};
    objState.items.push(it);interactables.push(it);}}
  if(o.type==='boss'){spawnBoss();}
 });
 // ready-made props (commercial-safe GLBs)
 const gen=levelGen;
 const placeProp=(name,x,z,ry,h,yOff=0)=>loadModel(name).then(g=>{
  if(!g||gen!==levelGen)return;
  const o=g.scene.clone(true);if(h)normalizeHeight(o,h);shadowify(o);
  o.position.x=x;o.position.z=z;o.rotation.y=ry||0;
  o.updateMatrixWorld(true);const gb=bboxOf(o);o.position.y=yOff-gb.min.y;
  scene.add(o);dynamicProps.push({obj:o,prop:true});
  if(!/cctv|alarm_panel/.test(name)){o.updateMatrixWorld(true);
   const b=bboxOf(o);
   if(b.max.y-b.min.y>0.45)addCollider((b.min.x+b.max.x)/2,(b.min.z+b.max.z)/2,
    Math.max(0.5,(b.max.x-b.min.x)*0.92),Math.max(0.5,(b.max.z-b.min.z)*0.92),
    b.max.y-b.min.y,'prop');}});
 if(G.mission!==0&&G.mission!==17){
 placeProp('watchtower',-23,16,0.4,7.4);placeProp('watchtower',23,16,-0.4,7.4);
 placeProp('container',-19,8,0.15,2.6);placeProp('container',19,9,-0.1,2.6);
 placeProp('desk_console',15,-13.5,Math.PI,1.25);placeProp('locker',12.2,-15.5,0,1.9);
 placeProp('video_wall',15,-17.5,0,2.4);placeProp('alarm_panel',13.4,-16.8,0,0.55,1.35);
 placeProp('crate',-8,12,0.3,1.05);placeProp('crate',8,13,-0.2,1.05);
 placeProp('sandbags',-5,-2,0,1.05);placeProp('barrel',6,-8,0,0.92);placeProp('barrel',6.8,-7.4,0,0.92);}
 // optional intel files in the annex buildings (score bonus)
 for(const [ix,iz] of [[-34.2,12.5],[29.8,12.5],[17,33.8]]){
  const folder=box(0.5,0.09,0.38,ix,1.02,iz,new THREE.MeshStandardMaterial(
   {color:0xd8b84a,emissive:0x886611,emissiveIntensity:1.1,roughness:.6}),{collide:false});
  dynamicProps.push({obj:folder,pulse:true});
  interactables.push({pos:new THREE.Vector3(ix,0,iz),objIdx:-1,intel:true,mesh:folder,
   label:'Press E — Collect intel file (optional)',action:'Collect intel file',hold:0.4});}
 // cameras (visual + detection unless alarmOff)
 objState.cameras=[];
 for(const [x,z,ry] of (G.mission===0||G.mission===17)
   ?[[-16,-23.6,0],[0,-19.6,0],[16,-19.6,0],[0,3.5,0],[-16,3.5,0.5],[16,3.5,-0.5]]
   :[[-12,-14,0.6],[12,-14,-0.6],[0,-27,0],[-29,10,0.8],[29,-18,-0.8]]){
  const cam=new THREE.Group();
  const body=new THREE.Mesh(new THREE.BoxGeometry(0.22,0.22,0.55),MAT.white);cam.add(body);
  const eye=new THREE.Mesh(new THREE.SphereGeometry(0.07,8,8),
   new THREE.MeshStandardMaterial({color:0xff3333,emissive:0xff2222,emissiveIntensity:2.5}));
  eye.position.set(0,-0.05,0.3);cam.add(eye);
  cam.position.set(x,3.6,z);cam.rotation.y=ry;cam.rotation.x=0.42;worldGroup.add(cam);
  cyl(0.035,0.8,x,4.0,z,MAT.darkMetal,6);placeProp('cctv',x,z,ry+Math.PI,0.42,3.35);
  objState.cameras.push({pos:new THREE.Vector3(x,0,z),yaw:ry,eye,scan:Math.random()*6});}
}
let cellDoorMesh=null,cellDoorCollider=null,hasWire=false,cellOpen=false;
function setupPrisonInteractables(){
 hasWire=false;cellOpen=false;
 // Mark's cell door (bars + sliding door) at x=-18.2, z=-24
 cellDoorMesh=box(1.35,3.0,0.09,-18.2,1.5,-24,MAT.metal,{id:'celldoor'});
 cellDoorCollider=colliders[colliders.length-1];
 for(let i=0;i<4;i++)cyl(0.028,3.0,-18.75+i*0.37,1.5,-24.12,MAT.darkMetal,6);
 const wire=new THREE.Mesh(new THREE.TorusGeometry(0.16,0.025,8,20),
  new THREE.MeshStandardMaterial({color:0xffd166,emissive:0xffaa00,emissiveIntensity:2.4,metalness:.8,roughness:.3}));
 wire.position.set(-19.9,0.72,-28.9);wire.rotation.x=Math.PI/2.4;worldGroup.add(wire);
 dynamicProps.push({obj:wire,pulse:true});objState.wireMesh=wire;
 interactables.push({pos:new THREE.Vector3(-19.9,0,-28.9),objIdx:0,cellStep:'wire',
  label:'Hold E — Search the bed for a wire',action:'Search the bed for a wire',hold:1});
 interactables.push({pos:new THREE.Vector3(-18.2,0,-24),objIdx:0,cellStep:'lock',
  label:'Hold E — Pick the lock with the wire',hold:2.2});
 // smart alternative: service tunnel bypasses the gate fight
 interactables.push({pos:new THREE.Vector3(-23.6,0,18),objIdx:4,item:'tunnel',
  label:'Hold E — Slip out through the service tunnel',hold:1.6});
 player.pos.set(-19,0,-26.8);player.yaw=Math.PI;player.pitch=0;
}
function spawnExtraGuards(spots){
 for(const [x,z,patrol] of spots){
  const tpl=guardTpls[guards.length%guardTpls.length];if(!tpl)continue;
  const ch=spawnChar(tpl,1.8);ch.obj.position.set(x,0,z);scene.add(ch.obj);
  const names=guardClipNames(tpl);tintGuard(ch.obj);
  const gd={char:ch,pos:new THREE.Vector3(x,0,z),yaw:Math.PI,hp:100,maxHp:100,
   state:'patrol',names,patrol,wp:0,waitT:0,target:new THREE.Vector3(),
   susT:0,seeT:0,lostT:0,shootT:1,burst:0,reloadT:0,speed:1.7,
   elite:false,deadT:0,flashT:0};
  guards.push(gd);ch.play(names.walk);dressGuard(ch,guards.length,false);attachGuardWeapon(ch,gd);}}
function spawnGateWave(){
 if(objState.gateWaveSpawned||G.mission!==0)return;
 objState.gateWaveSpawned=true;
 spawnExtraGuards([
  [-7,26,[[-7,26],[7,26]]],[7,26,[[7,26],[-7,26]]],
  [-3,28.5,[[-3,28.5],[3,28.5]]],[3,28.5,[[3,28.5],[-3,28.5]]],
  [-9,22,[[-9,22],[-2,24]]],[9,22,[[9,22],[2,24]]],
  [0,24,[[0,24],[-6,27]]],[12,26,[[12,26],[5,27]]]]);
 toast('⚠ Gate guards are moving in — fight through, or use the service tunnel!',5200);
 raiseAlarm();}

function buildCellSet(){hasWire=false;cellOpen=false;
 // cell room NW corner inside yard: walls + bars + door
 const cx=-19,cz=-24,W=7,D=6,H=3.1;
 wallRun(cx-W/2,cz-D/2,cx+W/2,cz-D/2,H,MAT.wallDark);
 wallRun(cx-W/2,cz-D/2,cx-W/2,cz+D/2,H,MAT.wallDark);
 wallRun(cx+W/2,cz-D/2,cx+W/2,cz+D/2,H,MAT.wallDark);
 // front bars with door gap at x cx+1.6..cx+2.8
 const barMat=MAT.darkMetal;
 for(let x=cx-W/2+0.2;x<cx+W/2;x+=0.42){if(x>cx+1.4&&x<cx+3)continue;
  cyl(0.028,H,x,H/2,cz+D/2,barMat,6);}
 addCollider(cx-1.4,cz+D/2,W-2.6,0.3,H,'bars');
 addCollider(cx+3.15,cz+D/2,0.9,0.3,H,'bars');
 cellDoorMesh=box(1.35,H-0.15,0.09,cx+2.2,(H-0.15)/2,cz+D/2,MAT.metal,{id:'celldoor'});
 cellDoorCollider=colliders[colliders.length-1];
 box(W+0.5,0.25,D+0.5,cx,H+0.12,cz,MAT.roof,{collide:false});
 // bunk + toilet props (GLB if present, else boxes)
 const bunk=box(2.1,0.55,0.95,cx-1.9,0.42,cz-1.9,MAT.metal);
 box(2.1,0.18,0.95,cx-1.9,0.78,cz-1.9,new THREE.MeshStandardMaterial({color:0x5a6e52,roughness:1}));
 box(0.6,0.75,0.6,cx+2.6,0.38,cz-2.2,MAT.white); // toilet block
 box(0.85,0.12,0.5,cx+2.6,0.95,cz-2.55,MAT.metal,{collide:false}); // sink shelf
 cyl(0.05,0.5,cx+2.6,1.2,cz-2.6,MAT.metal,6); // faucet pipe
 box(2.1,0.14,0.95,cx-1.9,1.55,cz-1.9,MAT.metal,{collide:false}); // upper bunk
 box(0.55,0.16,0.7,cx-2.6,0.95,cz-1.9,new THREE.MeshStandardMaterial({color:0xd8d2c4,roughness:1}),{collide:false}); // pillow
 box(1.5,0.06,0.8,cx-1.55,0.9,cz-1.9,new THREE.MeshStandardMaterial({color:0x44586e,roughness:1}),{collide:false}); // blanket
 box(1.6,0.05,1.1,cx+0.6,0.03,cz+0.6,new THREE.MeshStandardMaterial({color:0x33383e,roughness:.6,metalness:.5}),{collide:false}); // drain grate
 const cellLamp=new THREE.PointLight(0xffd9a0,9,9,1.8);cellLamp.position.set(cx,2.7,cz);
 scene.add(cellLamp);levelLights.push(cellLamp);
 lampPost(cx,cz+4.6,4.2,18,13);
 const wire=new THREE.Mesh(new THREE.TorusGeometry(0.16,0.025,8,20),
  new THREE.MeshStandardMaterial({color:0xffd166,emissive:0xffaa00,emissiveIntensity:2.4,metalness:.8,roughness:.3}));
 wire.position.set(cx-1.9,1.02,cz-1.9);wire.rotation.x=Math.PI/2.4;worldGroup.add(wire);
 dynamicProps.push({obj:wire,pulse:true});objState.wireMesh=wire;
 interactables.push({pos:new THREE.Vector3(cx-1.9,0,cz-1.9),objIdx:0,cellStep:'wire',
  label:'Hold E — Search the bed for a wire',action:'Search the bed for a wire',hold:1});
 interactables.push({pos:new THREE.Vector3(cx+2.2,0,cz+D/2),objIdx:0,cellStep:'lock',
  label:'Hold E — Pick the lock with the wire',hold:2.2});
 if(G.mission===0){player.pos.set(cx,0,cz+0.4);player.yaw=Math.PI;player.pitch=0;}
}
async function spawnBoss(){const tpl=await loadCharTemplate('damian');if(!tpl)return;
 const ch=spawnChar(tpl,1.86);brighten(ch.obj,1.35);
 ch.obj.position.set(0,0,-21);scene.add(ch.obj);
 boss={char:ch,pos:new THREE.Vector3(0,0,-21),yaw:0,hp:420,maxHp:420,state:'patrol',
  names:{walk:Object.keys(tpl.clips)[0],run:Object.keys(tpl.clips)[0],hold:Object.keys(tpl.clips)[0]},
  patrol:[[0,-21],[-7,-16],[7,-16]],wp:0,waitT:0,target:new THREE.Vector3(),
  susT:0,seeT:0,lostT:0,shootT:1,burst:0,speed:2.6,elite:true,deadT:0,flashT:0,isBoss:true};
 boss.faceOffset=0; // Damian (Mixamo) model forward is +Z
 guards.push(boss);ch.play(boss.names.hold);dressGuard(ch,3,true);attachGuardWeapon(ch,boss);
 toast('Damian Ross is at the airfield!');}
function saveCheckpoint(silent){G.checkpoint={mission:G.mission,objIdx:G.objIdx,
 pos:player.pos.clone(),yaw:player.yaw,hp:Math.max(player.hp,60),
 weapons:JSON.parse(JSON.stringify(player.weapons)),current:player.current,
 alarmOff:G.alarmOff,kills:G.kills,silentKills:G.silentKills,alarms:G.alarms};
 if(!silent){toast('✓ Checkpoint');SFX.checkpoint();}}
function restoreCheckpoint(){const cp=G.checkpoint;if(!cp)return;
 startMission(cp.mission,true).then(()=>{G.objIdx=cp.objIdx;
  player.pos.copy(cp.pos);player.yaw=cp.yaw;player.hp=cp.hp;
  player.weapons=JSON.parse(JSON.stringify(cp.weapons));player.current=cp.current;
  G.alarmOff=cp.alarmOff;G.kills=cp.kills;G.silentKills=cp.silentKills;G.alarms=cp.alarms;
  if(G.alarmOff)clearAlarm();
  buildViewmodel();updateVitals();updateAmmoHUD();setObjectiveUI();beginPlay();});}
function completeObjective(){const o=currentObj();
 toast('✓ Objective complete');SFX.checkpoint();
 G.objIdx++;
 if(G.objIdx>=currentDef().obj.length){finishMission();return;}
 saveCheckpoint(true);setObjectiveUI();
 subtitle('Mark Stone','Next objective: '+currentObj().text);
 setTimeout(hideSubtitle,3400);}
function checkObjectiveProgress(){const o=currentObj();if(!o)return;
 if(o.type==='eliminate'){const alive=guards.filter(g=>g.hp>0&&!g.isBoss).length;
  const need=Math.max(0,(o.n||1));const doneCount=G.kills-(objState.killBase||0);
  $('obj-text').textContent=o.text+' ('+Math.min(doneCount,need)+'/'+need+')';
  if(doneCount>=need)completeObjective();}
 if(o.type==='boss'&&boss&&boss.hp<=0)completeObjective();}
function finishMission(){G.mode='cutscene-pending';clearAlarm();setAlarmSound(false);
 document.exitPointerLock&&document.exitPointerLock();
 const def=currentDef();
 startCutscene(def.outro,()=>{showResult();},false,true);}
function showResult(){G.mode='result';
 const mins=Math.floor(G.time/60),secs=Math.floor(G.time%60);
 const acc=G.shots?Math.round(G.hits/G.shots*100):100;
 const score=Math.max(0,1000-Math.floor(G.time)*2-G.alarms*120+G.silentKills*90+G.kills*25+(G.intel||0)*150);
 const grade=score>850?'S':score>650?'A':score>450?'B':'C';
 save.done[G.mission]={score,grade,time:Math.floor(G.time)};
 save.unlocked=Math.max(save.unlocked,Math.min(20,G.mission+2));persist();
 $('btn-result-next').style.display=G.mission<19?'block':'none';
 $('btn-result-next').textContent='Next Mission — '+(G.mission+2)+': '+MISSIONS[G.mission+1];
 $('result-title').innerHTML='Mission <span class="gold">'+(G.mission+1)+'</span>';
 $('result-sub').textContent=MISSIONS[G.mission]+' — '+MISSION_DESC[G.mission];
 const cell=(label,val)=>'<div class="stat"><span>'+label+'</span><b>'+val+'</b></div>';
 $('result-stats').innerHTML='<div class="stat-grid">'
  +cell('Time',mins+':'+String(secs).padStart(2,'0'))
  +cell('Score',score)+cell('Grade',grade)
  +cell('Alarms',G.alarms)+cell('Silent takedowns',G.silentKills)
  +cell('Enemies defeated',G.kills)+cell('Accuracy',acc+'%')
  +cell('Intel files',(G.intel||0)+' / 3')+'</div>'
  +'<div class="result-unlock">'+(G.mission<19
   ?'Unlocked Mission '+(G.mission+2)+': '+MISSIONS[G.mission+1]
   :'You completed the full game — Mark Stone is free at dawn.')+'</div>';
 $('hud').classList.add('hidden');$('result').classList.remove('hidden');}

// ---------- cutscenes ----------
async function startCutscene(lines,onDone,isIntro=false,isOutro=false){
 G.mode='cutscene';G.cutscene={lines,i:0,t:0,onDone,isIntro,isOutro};setMusicState('cutscene');
 $('letterbox-top').classList.remove('hidden');$('letterbox-bot').classList.remove('hidden');
 $('skip').classList.remove('hidden');$('hud').classList.remove('hidden');
 $('crosshair').style.display='none';
 // actors
 const markTpl=await loadCharTemplate('mark');
 if(markChar)scene.remove(markChar.obj);
 markChar=spawnChar(markTpl,1.82);brighten(markChar.obj,1.45);
 const cellScene=G.mission===0&&isIntro;
 const mx=cellScene?-19:0,mz=cellScene?-27:18;
 markChar.obj.position.set(mx,0,mz);markChar.obj.rotation.y=cellScene?Math.PI:0;
 scene.add(markChar.obj);
 const ualG=await loadModel('anim-ual1');
 if(ualG){setupRetarget(ualG,markChar.obj);playUAL('Idle_Loop',true);}
 const hasDamian=lines.some(l=>/Damian/.test(l[0]));
 if(hasDamian){const dTpl=await loadCharTemplate('damian');
  if(damianChar)scene.remove(damianChar.obj);
  damianChar=spawnChar(dTpl,1.86);brighten(damianChar.obj,1.35);
  damianChar.obj.position.set(mx+0.4,0,mz+(cellScene?4.6:-3.6));
  damianChar.obj.rotation.y=cellScene?0:Math.PI;scene.add(damianChar.obj);
  damianChar.play(Object.keys(dTpl.clips)[0]);}
 else if(damianChar){scene.remove(damianChar.obj);damianChar=null;}
 G.cutscene.focus=new THREE.Vector3(mx,1.45,mz);camera.position.set(mx+3.2,2.0,mz+4.2);camera.lookAt(mx,1.35,mz);
 showCutLine();}
function showCutLine(){const cs=G.cutscene;if(!cs)return;
 if(cs.i>=cs.lines.length){endCutscene();return;}
 const [who,text]=cs.lines[cs.i];subtitle(who,text);
 const vd=playVoice(G.mission,cs.isIntro?'intro':'outro',cs.i);
 cs.t=Math.max(2.6,text.length*0.075,vd?vd+0.45:0);}
function endCutscene(){const cs=G.cutscene;if(!cs)return;G.cutscene=null;
 if(voiceSrc)try{voiceSrc.stop()}catch(e){}
 $('letterbox-top').classList.add('hidden');$('letterbox-bot').classList.add('hidden');
 $('skip').classList.add('hidden');$('crosshair').style.display='';
 hideSubtitle();
 if(markChar){scene.remove(markChar.obj);markChar=null;}
 if(damianChar){scene.remove(damianChar.obj);damianChar=null;}
 ualActive=false;
 camera.fov=72;camera.updateProjectionMatrix();setMusicState(G.alarm?'alarm':'stealth');
 if(cs.onDone)cs.onDone();}
function updateCutscene(dt){const cs=G.cutscene;if(!cs)return;
 cs.t-=dt;if(cs.t<=0){cs.i++;showCutLine();}
 const f=cs.focus||new THREE.Vector3(0,1.45,18);
 const who=cs.lines[Math.min(cs.i,cs.lines.length-1)]?.[0]||'';
 const focusDamian=/Damian/.test(who)&&damianChar;
 const fp=focusDamian?damianChar.obj.position:(markChar?markChar.obj.position:f);
 const t=performance.now()*0.00011;
 const shot=cs.i%3,ang=t+shot*2.15+(focusDamian?2.6:0.6);
 const dist=shot===1?2.5:3.5;
 const target=new THREE.Vector3(fp.x+Math.sin(ang)*dist,1.72+shot*0.22,fp.z+Math.cos(ang)*dist);
 camera.position.lerp(target,Math.min(1,dt*1.7));
 camera.fov=lerp(camera.fov,46,Math.min(1,dt*3));camera.updateProjectionMatrix();
 camera.lookAt(fp.x,1.42,fp.z);}
// ---------- interaction ----------
let interactHold=0,activeInteract=null;
function nearestInteract(){let best=null,bd=3.6;
 const fx=-Math.sin(player.yaw),fz=-Math.cos(player.yaw);
 for(const it of interactables){if(it.done)continue;
  if(it.objIdx!==undefined&&it.objIdx>=0&&it.objIdx!==G.objIdx&&!it.cellStep)continue;
  if(it.cellStep==='lock'&&(!hasWire||cellOpen))continue;
  if(it.cellStep==='wire'&&hasWire)continue;
  const d=dist2D(player.pos,it.pos);if(d>=bd)continue;
  const isCurrent=it.objIdx===G.objIdx||it.cellStep;
  if(!isCurrent){ // optional intel still needs facing/LOS; objectives always prompt
   if(d>0.9&&((it.pos.x-player.pos.x)*fx+(it.pos.z-player.pos.z)*fz)/d<0.15)continue;
   if(d>2.2&&!lineOfSight(player.pos,it.pos,1.9))continue;}
  const score=d-(isCurrent?10:0); // objective item beats intel on the same desk
  if(score<bd){bd=score;best=it;}}
 if(player.inVehicle)return {apcExit:true,label:'Press E — Exit the APC',pos:player.pos};
 if(best)return best;
 if(apcObj&&dist2D(player.pos,apcPos)<3.4)
  return {apc:true,label:'Press E — Enter the APC',pos:apcPos};
 return null;}
function tryInteract(){const it=nearestInteract();if(!it)return;
 if(it.apc){enterVehicle();return;}
 if(it.apcExit){exitVehicle();return;}
 if((it.hold||1)<=0.6){completeInteract(it);return;}
 activeInteract=it;interactHold=0;}
function completeInteract(it){SFX.pickup();
 if(it.intel){it.done=true;G.intel=(G.intel||0)+1;
  if(it.mesh)it.mesh.visible=false;
  toast('Intel collected ('+G.intel+'/3) — +150 score');return;}
 if(it.cellStep==='wire'){hasWire=true;it.done=true;if(objState.wireMesh)objState.wireMesh.visible=false;
  setObjectiveUI();toast('Found the metal wire ✓ — go to the cell door and hold E to pick the lock',4600);return;}
 if(it.cellStep==='lock'){cellOpen=true;SFX.door();
  if(cellDoorMesh){cellDoorMesh.rotation.y=-1.9;
   cellDoorMesh.position.x-=0.6;}
  if(cellDoorCollider)removeCollider(cellDoorCollider);
  it.done=true;
  toast('Cell open! Take the guard\'s pistol from the corridor desk',4600);
  if(currentObj()&&currentObj().type==='cell')completeObjective();
  return;}
 const o=currentObj();
 if(it.done!==undefined&&objState.items.includes(it)){it.done=true;
  if(o.type==='destroy'){SFX.explosion(it.pos);spawnPuff(it.pos.clone().setY(1),0xff9a4d);spawnPuff(it.pos.clone().setY(1.4),0x333333);
   if(it.mesh)it.mesh.material=new THREE.MeshStandardMaterial({color:0x222222,roughness:1});}
  else if(it.mesh){it.mesh.visible=false;
   for(let i=colliders.length-1;i>=0;i--){const c=colliders[i];
    if(Math.abs((c.minX+c.maxX)/2-it.pos.x)<0.1&&Math.abs((c.minZ+c.maxZ)/2-it.pos.z)<0.1)
     colliders.splice(i,1);}}
  const left=objState.items.filter(x=>x.objIdx===G.objIdx&&!x.done).length;
  toast(o.type==='destroy'?'Destroyed ('+left+' remaining)':'Evidence collected ('+left+' remaining)');
  setObjectiveUI();
  if(left<=0)completeObjective();return;}
 if(it.item==='tunnel'){toast('You slipped out through the service tunnel ✓');
   if(currentObj()&&G.objIdx===4)completeObjective();return;}
 if(o&&o.type==='interact'){if(o.item==='pistol'){giveWeapon('pistol');
    toast('Suppressed pistol acquired');}
   if(o.item==='rifle'){giveWeapon('rifle');toast('Assault rifle acquired — now the gate');}
   if(o.item==='alarmOff'){G.alarmOff=true;clearAlarm();toast('Cameras and alarm disabled ✓');}
   completeObjective();}}
let engineSrc=null,engineGainNode=null;
async function startEngineLoop(){if(!AC||engineSrc)return;
 const buf=await loadHDAudio('sfx_apc_drive_loop')||await loadHDAudio('sfx_engine_idle_loop');
 if(!buf||!player.inVehicle)return;
 engineSrc=AC.createBufferSource();engineSrc.buffer=buf;engineSrc.loop=true;
 engineGainNode=AC.createGain();engineGainNode.gain.value=0.32;
 engineSrc.connect(engineGainNode);engineGainNode.connect(sfxGain||masterGain);engineSrc.start();}
function stopEngineLoop(){if(engineSrc){try{engineSrc.stop()}catch(e){} engineSrc=null;engineGainNode=null;}}
function addApcCollider(){if(apcCollider)removeCollider(apcCollider);
 const c=Math.abs(Math.cos(apcYaw)),sn=Math.abs(Math.sin(apcYaw));
 apcCollider=addCollider(apcPos.x,apcPos.z,sn*5.8+c*2.3,c*5.8+sn*2.3,2.6,'apc');}
function enterVehicle(){player.inVehicle=true;apcSpeed=0;apcSteer=0;
 if(apcCollider){removeCollider(apcCollider);apcCollider=null;}
 camera.position.set(apcPos.x-Math.sin(apcYaw)*8.5,4.2,apcPos.z-Math.cos(apcYaw)*8.5);
 SFX.engine();startEngineLoop();
 if(viewmodel)viewmodel.visible=false;updateAmmoHUD();
 toast('W/S drive — A/D steer — exit through the south gate');
 const o=currentObj();
 if(o&&o.type==='vehicle')addMarker(0,BOUND.zMax+4,0x7ec8e2);}
function exitVehicle(){player.inVehicle=false;apcSpeed=0;stopEngineLoop();player.pitch=0;
 const lx=Math.cos(apcYaw),lz=-Math.sin(apcYaw); // vehicle left side
 player.pos.set(apcPos.x+lx*2.7,0,apcPos.z+lz*2.7);collideCircle(player.pos,0.42);
 addApcCollider();
 if(viewmodel)viewmodel.visible=true;updateAmmoHUD();}

// ---------- player update ----------
function updatePlayer(dt){if(player.dead)return;
 if(player.inVehicle){updateVehicle(dt);return;}
 // smooth first-person look (no jitter, no laggy float): fast critically-damped follow
 if(player.yawT===undefined){player.yawT=player.yaw;player.pitchT=player.pitch;}
 if(Math.abs(player.yawT-player.yaw)>0.7||Math.abs(player.pitchT-player.pitch)>0.7){
  player.yaw=player.yawT;player.pitch=player.pitchT;}
 else{const lk=1-Math.exp(-dt*30);
  player.yaw+=(player.yawT-player.yaw)*lk;
  player.pitch+=(player.pitchT-player.pitch)*lk;}
 const crouch=keys.ControlLeft||keys.KeyC,prone=keys.KeyZ;
 player.stance=prone?'prone':crouch?'crouch':'stand';
 const targetEye=prone?0.55:crouch?1.08:1.66;
 player.eye=lerp(player.eye,targetEye,Math.min(1,dt*9));
 let ix=0,iz=0;
 if(keys.KeyW||keys.ArrowUp)iz-=1;if(keys.KeyS||keys.ArrowDown)iz+=1;
 if(keys.KeyA||keys.ArrowLeft)ix-=1;if(keys.KeyD||keys.ArrowRight)ix+=1;
 const run=(keys.ShiftLeft||keys.ShiftRight)&&player.stance==='stand'&&iz<0;
 const speed=prone?1.15:crouch?1.9:run?6.1:3.6;
 const sin=Math.sin(player.yaw),cos=Math.cos(player.yaw);
 // forward is -Z rotated by yaw: forward=(-sin? ) camera yaw convention below
 const fx=-Math.sin(player.yaw),fz=-Math.cos(player.yaw);
 const rx=Math.cos(player.yaw),rz=-Math.sin(player.yaw);
 let vx=fx*(-iz)+rx*ix,vz=fz*(-iz)+rz*ix;
 const vl=Math.hypot(vx,vz);
 if(vl>0){vx/=vl;vz/=vl;
  const acc=player.onGround?11:3.5;
  player.vel.x=lerp(player.vel.x,vx*speed,Math.min(1,dt*acc));
  player.vel.z=lerp(player.vel.z,vz*speed,Math.min(1,dt*acc));
  player.stepAcc+=speed*dt;
  const stepLen=run?3.4:2.5;
  if(player.stepAcc>stepLen){player.stepAcc=0;SFX.step(run);
   if(run)makeNoise(player.pos,11);else if(player.stance==='stand')makeNoise(player.pos,3.2);}
 }else{player.vel.x=lerp(player.vel.x,0,Math.min(1,dt*12));
  player.vel.z=lerp(player.vel.z,0,Math.min(1,dt*12));}
 moveCircle(player.pos,player.vel.x,player.vel.z,dt,0.42,player.pos.y);
 if(!player.onGround||player.pos.y>0){player.vy-=14.5*dt;player.pos.y+=player.vy*dt;
  if(player.pos.y<=0){player.pos.y=0;player.landDip=Math.min(1,Math.abs(player.vy)/7);player.vy=0;player.onGround=true;SFX.step(false);}}
 player.pos.x=clamp(player.pos.x,-BOUND.x-6,BOUND.x+6);
 player.pos.z=clamp(player.pos.z,BOUND.zMin-2,BOUND.zMax+14);
 collideCircle(player.pos,0.42,player.pos.y);
 for(const gd of guards){if(gd.hp<=0)continue;const d=dist2D(player.pos,gd.pos);
  if(d<0.85&&d>0.001){player.pos.x+=(player.pos.x-gd.pos.x)/d*(0.85-d);
   player.pos.z+=(player.pos.z-gd.pos.z)/d*(0.85-d);}}
 collideCircle(player.pos,0.42,player.pos.y);
 // head bob + camera
 const bobT=performance.now()*0.011;
 const groundSpeed=Math.hypot(player.vel.x,player.vel.z);
 player.bobPhase=(player.bobPhase||0)+(player.onGround?groundSpeed*dt*1.9:0);
 player.landDip=Math.max(0,(player.landDip||0)-dt*0.55);
 const bob=groundSpeed>0.4&&player.onGround
  ?Math.sin(player.bobPhase)*(run?0.04:0.024)*(player.stance==='stand'?1:0.55):0;
 camera.position.set(player.pos.x,
  player.pos.y+player.eye+bob-Math.sin(Math.min(1,player.landDip)*Math.PI)*0.09,
  player.pos.z);
 camera.rotation.order='YXZ';camera.rotation.y=player.yaw;camera.rotation.x=player.pitch;
 camera.rotation.z=lerp(camera.rotation.z,-ix*0.012,Math.min(1,dt*8));
 const targetFov=aiming?(player.current==='sniper'?20:50):run&&vl>0?78:74;
 camera.fov=lerp(camera.fov,targetFov,Math.min(1,dt*8));
 if(Math.abs(camera.fov-(camera._lastFov||0))>0.05){camera._lastFov=camera.fov;camera.updateProjectionMatrix();}
 player.recoil=Math.max(0,(player.recoil||0)-dt*0.55);
 player.lookVX=lerp(player.lookVX||0,0,Math.min(1,dt*7));
 player.lookVY=lerp(player.lookVY||0,0,Math.min(1,dt*7));
 if(viewmodel){viewmodel.visible=true;
  const bobAmp=aiming?0.002:vl>0?(run?0.02:0.013):0.003;
  const swayX=Math.sin(bobT*0.5)*bobAmp-(player.lookVX||0);
  const swayY=Math.abs(Math.cos(bobT*0.5))*bobAmp+(player.lookVY||0);
  const reloadDip=player.reloadT>0?Math.sin(clamp(1-player.reloadT/(WEAPONS[player.current]?.reload||1),0,1)*Math.PI):0;
  viewmodel.userData.switchT=Math.max(0,(viewmodel.userData.switchT||0)-dt*3.2);
  const switchDip=Math.sin((viewmodel.userData.switchT||0)*Math.PI)*0.16;
  const aimX=lerp(viewmodel.position.x,aiming?0:0.155,Math.min(1,dt*11));
  const punch=player.meleeT>0?Math.sin(clamp(1-player.meleeT/0.55,0,1)*Math.PI):0;
  const breathe=aiming?0:Math.sin(performance.now()*0.0016)*0.0035;
  viewmodel.position.set(aimX+swayX-punch*0.1,
   -0.168-swayY-reloadDip*0.09-switchDip+punch*0.06+breathe-(run&&vl>0&&!aiming?0.045:0),
   -0.62+(player.recoil||0)+reloadDip*0.05-punch*0.34);
  viewmodel.rotation.x=(player.recoil||0)*1.6-reloadDip*0.85-punch*0.5+(run&&vl>0&&!aiming?0.3:0);
  viewmodel.rotation.z=reloadDip*0.35+swayX*0.6;
  if(viewmodel.userData.flash)viewmodel.userData.flash.material.opacity=
   Math.max(0,viewmodel.userData.flash.material.opacity-dt*22);}
 // firing
 player.fireT-=(window.__timerDt||dt);player.meleeT-=(window.__timerDt||dt);
 if(player.reloadT>0){player.reloadT-=(window.__timerDt||dt);if(player.reloadT<=0)finishReload();}
 if(player.clickBuf>0)player.clickBuf-=dt;
 if(player.current&&player.meleeT<=0.25&&(mouseDown||player.clickBuf>0)){
  const W=WEAPONS[player.current];
  if(W.auto){if(mouseDown)shoot();}
  else if(player.fireT<=0&&player.reloadT<=0){shoot();player.clickBuf=0;mouseDown=false;}}
 if(muzzleFlash)muzzleFlash.intensity=Math.max(0,muzzleFlash.intensity-dt*160);
 // health regen slow after 6s no damage (forgiving)
 if(player.hp>0&&player.hp<100){player.regenT=(player.regenT||0)+dt;
  if(player.regenT>7){player.hp=Math.min(100,player.hp+dt*4);updateVitals();}}
 else player.regenT=0;
 // interact hold
 const near=nearestInteract();
 const prompt=$('prompt');
 if(near&&!player.inVehicle||near&&near.apcExit){
  if(prompt.textContent!==near.label)prompt.textContent=near.label;
  prompt.classList.remove('hidden');}else prompt.classList.add('hidden');
 if(activeInteract){if(!keys.KeyE||near!==activeInteract){activeInteract=null;interactHold=0;}
  else{interactHold+=(window.__timerDt||dt);
   prompt.textContent=(activeInteract.action||'Working')+' — keep holding E... '+
    Math.min(100,Math.round(interactHold/(activeInteract.hold||1)*100))+'%';
   if(interactHold>=(activeInteract.hold||1)){const it=activeInteract;
    activeInteract=null;interactHold=0;completeInteract(it);}}}
 // pickups
 for(const p of pickups){if(p.taken)continue;p.t+=dt;
  p.obj.position.y=Math.sin(p.t*3)*0.07;p.obj.rotation.y+=dt*1.6;
  if(dist2D(player.pos,p.pos)<1.15){p.taken=true;p.obj.visible=false;SFX.pickup();
   if(p.kind==='health'){player.hp=Math.min(100,player.hp+35);updateVitals();toast('+35 Health');}
   else{for(const id in player.weapons)player.weapons[id].ammo+=id==='rifle'?30:12;
    updateAmmoHUD();toast(player.current?'Extra ammo':'Ammo (no weapon yet)');}}}}
function updateVehicle(dt){const fwd=((keys.KeyW||keys.ArrowUp)?1:0)-((keys.KeyS||keys.ArrowDown)?1:0);
 const steer=((keys.KeyA||keys.ArrowLeft)?1:0)-((keys.KeyD||keys.ArrowRight)?1:0);
 const maxF=13.5,maxR=-5.5;
 if(fwd>0)apcSpeed=Math.min(maxF,apcSpeed+dt*5.2);
 else if(fwd<0)apcSpeed=Math.max(maxR,apcSpeed-dt*(apcSpeed>0?11:3.4));
 else apcSpeed=lerp(apcSpeed,0,Math.min(1,dt*0.55));
 if(keys.Space)apcSpeed=lerp(apcSpeed,0,Math.min(1,dt*3.2));
 apcSteer=lerp(apcSteer||0,steer,Math.min(1,dt*5));
 const steerAuthority=1.2/(1+Math.abs(apcSpeed)*0.06);
 if(Math.abs(apcSpeed)>0.25)apcYaw+=apcSteer*dt*steerAuthority*clamp(Math.abs(apcSpeed)/5,0.3,1.15)*(apcSpeed<0?-1:1);
 const handbrake=keys.Space&&Math.abs(apcSpeed)>4;
 if(handbrake)apcYaw+=apcSteer*dt*0.55*Math.sign(apcSpeed);
 const before=apcPos.clone();
 const hx=Math.sin(apcYaw),hz=Math.cos(apcYaw);
 moveCircle(apcPos,hx*apcSpeed,hz*apcSpeed,dt,1.12,0.55);
 for(let k=0;k<2;k++)for(const off of[-1.85,0,1.85]){
  const px=apcPos.x+hx*off,pz=apcPos.z+hz*off,pt={x:px,z:pz};
  collideCircle(pt,1.12,0.55);apcPos.x+=pt.x-px;apcPos.z+=pt.z-pz;}
 apcPos.x=clamp(apcPos.x,-BOUND.x-4,BOUND.x+4);
 apcPos.z=clamp(apcPos.z,BOUND.zMin+1,BOUND.zMax+16);
 if(Math.abs(apcSpeed)>4)for(const gd of guards)
  if(gd.hp>0&&dist2D(apcPos,gd.pos)<2.4)damageGuard(gd,999,false);
 const moved=before.distanceTo(apcPos),expected=Math.abs(apcSpeed)*dt;
 if(expected>0.01&&moved<expected*0.55){if(Math.abs(apcSpeed)>5){SFX.melee();
   camera.position.y+=0.14;}apcSpeed*=0.45;}
 if(engineSrc){engineSrc.playbackRate.value=0.72+Math.abs(apcSpeed)/13.5*0.85;
  if(engineGainNode)engineGainNode.gain.value=0.26+Math.abs(apcSpeed)/13.5*0.3;}
 if(apcObj){apcObj.position.set(apcPos.x,apcObj.position.y,apcPos.z);
  apcObj.rotation.y=apcYaw; // APC model nose is +Z = heading (sin,cos)
  apcObj.rotation.z=lerp(apcObj.rotation.z,apcSteer*clamp(Math.abs(apcSpeed)/14,0,1)*0.04,Math.min(1,dt*6));
  apcObj.rotation.x=lerp(apcObj.rotation.x,fwd>0?-0.018:fwd<0?0.014:0,Math.min(1,dt*4));}
 player.pos.copy(apcPos);player.yaw=apcYaw+Math.PI;
 let camDist=8.5+Math.abs(apcSpeed)*0.22;
 while(camDist>3.2&&segHitsCollider(apcPos.x,apcPos.z,
  apcPos.x-Math.sin(apcYaw)*camDist,apcPos.z-Math.cos(apcYaw)*camDist))camDist-=0.6;
 const camTarget=new THREE.Vector3(apcPos.x-Math.sin(apcYaw)*camDist,4.2+Math.abs(apcSpeed)*0.05,apcPos.z-Math.cos(apcYaw)*camDist);
 camera.position.lerp(camTarget,Math.min(1,dt*4.2));
 camera.fov=lerp(camera.fov,72+Math.abs(apcSpeed)*0.85,Math.min(1,dt*3));
 if(Math.abs(camera.fov-(camera._lastFov||0))>0.05){camera._lastFov=camera.fov;camera.updateProjectionMatrix();}
 camera.lookAt(apcPos.x+Math.sin(apcYaw)*3,1.5,apcPos.z+Math.cos(apcYaw)*3);
 const apcTxt='APC  '+Math.abs(Math.round(apcSpeed*3.6))+' km/h  —  W/S drive · A/D steer · Space brake · E exit';
 if($('prompt').textContent!==apcTxt)$('prompt').textContent=apcTxt;
 $('prompt').classList.remove('hidden');
 if(Math.abs(apcSpeed)>2&&Math.random()<dt*2)makeNoise(apcPos,20);
 // ram gate
 if(!gateOpen&&Math.abs(apcPos.x)<3.4&&apcPos.z>BOUND.zMax-2.4&&Math.abs(apcSpeed)>4){
  openGate();toast('You smashed the gate!');SFX.melee();}
 const o=currentObj();
 if(o&&o.type==='vehicle'&&apcPos.z>BOUND.zMax+5)completeObjective();}
// ---------- objectives / cameras ----------
function updateObjectives(dt){const o=currentObj();if(!o||G.mode!=='play')return;
 G.time+=dt;
 const at=atCoord(o);
 G._hudT=(G._hudT||0)-dt;
 if(G._hudT<=0){G._hudT=0.25;
  const distTxt=at?'Distance: '+Math.round(dist2D(player.pos,{x:at[0],z:at[1]}))+' m':'';
  if($('obj-dist').textContent!==distTxt)$('obj-dist').textContent=distTxt;}
 if(o.type==='reach'&&at&&dist2D(player.pos,{x:at[0],z:at[1]})<3.8)completeObjective();
 if(o.type==='defend'){if(G.defendT===0)G.defendT=o.sec||30;
  G.defendT-=dt;const dtTxt=o.text+' ('+Math.ceil(G.defendT)+'s)';
  if($('obj-text').textContent!==dtTxt)$('obj-text').textContent=dtTxt;
  if(G.defendT<=0){G.defendT=0;completeObjective();}}
 if(o.type==='eliminate'||o.type==='boss')checkObjectiveProgress();
 // cameras detection
 if(!G.alarmOff&&objState.cameras){for(const cam of objState.cameras){
  cam.scan+=dt;const yaw=cam.yaw+Math.sin(cam.scan*0.55)*0.85;
  cam.eye.material.emissiveIntensity=2.5;
  const d=dist2D(cam.pos,player.pos);
  if(d<17&&player.stance==='stand'){
   const ang=Math.atan2(player.pos.x-cam.pos.x,player.pos.z-cam.pos.z);
   if(Math.abs(angleDiff(ang,yaw+Math.PI))<0.62&&lineOfSight(cam.pos,player.pos)){
    cam.seeT=(cam.seeT||0)+dt;
    if(cam.seeT>0.25&&cam.seeT<1.1&&Math.random()<dt*3)SFX.cameraBeep();
    if(cam.seeT>1.1){raiseAlarm();cam.seeT=0;
     for(const gd of guards)if(gd.hp>0&&gd.state==='patrol'){
      gd.state='search';gd.target.copy(player.pos);gd.susT=8;}}
   }else cam.seeT=0;}}}
 // alarm auto-clear when no combat/search
 if(G.alarm&&!guards.some(g=>g.hp>0&&(g.state==='combat'||g.state==='search')))clearAlarm();
}
// ---------- menus ----------
function showScreen(id){for(const s of ['menu','missions','settings','controls','pause','dead','result','confirm-new'])
 $(s).classList.toggle('hidden',s!==id);
 if(!id)for(const s of ['menu','missions','settings','controls','pause','dead','result','confirm-new'])
  $(s).classList.add('hidden');}
function buildMissionList(){const list=$('mission-list');list.innerHTML='';
 MISSIONS.forEach((name,i)=>{const b=document.createElement('button');
  const unlocked=i<save.unlocked,done=save.done[i];
  b.className='mission'+(unlocked?'':' locked')+(done?' done':'');
  b.dataset.mission=i;b.dataset.locked=unlocked?'0':'1';
  const img=(typeof UI_DATA!=='undefined'&&UI_DATA['m'+String(i+1).padStart(2,'0')])||'';
  b.innerHTML=(img?'<img alt="" src="'+img+'">':'')+
   (unlocked?'':'<span class="lockbadge">🔒 Locked</span>')+
   '<span class="body" style="display:block"><span class="num">Mission '+(i+1)+' / 20</span>'+
   '<span class="name" style="display:block">'+name+'</span>'+
   '<span class="desc" style="display:block">'+MISSION_DESC[i]+'</span>'+
   '<span class="st">'+(done?'✓ Completed — Grade '+done.grade+' ('+done.score+')':
     unlocked?'▶ Play now':'Finish Mission '+i+' first to unlock it')+'</span></span>';
  if(unlocked)b.onclick=()=>{audioInit();startMission(i);};
  list.appendChild(b);});}
function refreshMenu(){const doneN=Object.keys(save.done).length;
 if(typeof UI_DATA!=='undefined'&&UI_DATA['menu-bg'])
  $('menu').style.backgroundImage='url('+UI_DATA['menu-bg']+')';
 $('btn-continue').textContent=doneN===0?'Start — Mission 1: '+MISSIONS[0]:
  'Continue — Mission '+Math.min(save.unlocked,20)+': '+MISSIONS[Math.min(save.unlocked,20)-1];
 const qb=$('menu-quality');if(qb)qb.textContent='Quality: '+QUALITY[quality].name
  +(isWeakGPU&&quality===0?' (auto — weak GPU detected)':'')
  +'  ·  WASD move · Mouse look · E interact';
 $('menu-progress').innerHTML='Your progress: <b style="color:#ffd166">'+doneN+' / 20</b> missions completed'+
  '<div class="bar"><div class="fill" style="width:'+(doneN*5)+'%"></div></div>';}
function newGame(){save.unlocked=1;save.done={};persist();buildMissionList();refreshMenu();}
function showPause(on){if(G.mode!=='play')return;G.paused=on;
 $('pause').classList.toggle('hidden',!on);
 if(on)document.exitPointerLock&&document.exitPointerLock();
 else lockPointer();}
function toMenu(){G.mode='menu';G.paused=false;clearAlarm();setAlarmSound(false);stopEngineLoop();setMusicState('cutscene');
 document.exitPointerLock&&document.exitPointerLock();
 $('hud').classList.add('hidden');buildMissionList();refreshMenu();showScreen('menu');}
function wireUI(){
 $('btn-continue').onclick=()=>{audioInit();startMission(Math.min(save.unlocked,20)-1);};
 $('btn-missions').onclick=()=>{buildMissionList();showScreen('missions');};
 $('btn-newgame').onclick=()=>$('confirm-new').classList.remove('hidden');
 $('btn-cancel-new').onclick=()=>$('confirm-new').classList.add('hidden');
 $('btn-confirm-new').onclick=()=>{$('confirm-new').classList.add('hidden');newGame();
  audioInit();startMission(0);};
 $('btn-result-next').onclick=()=>{if(G.mission<19&&save.unlocked>G.mission+1){
  audioInit();startMission(G.mission+1);}};
 $('btn-settings').onclick=()=>showScreen('settings');
 $('btn-controls').onclick=()=>showScreen('controls');
 document.querySelectorAll('[data-back]').forEach(b=>b.onclick=()=>toMenu());
 $('btn-resume').onclick=()=>showPause(false);
 $('btn-restart-cp').onclick=()=>{G.paused=false;$('pause').classList.add('hidden');restoreCheckpoint();};
 $('btn-quit-menu').onclick=toMenu;
 $('btn-retry').onclick=()=>{$('dead').classList.add('hidden');restoreCheckpoint();};
 $('btn-dead-menu').onclick=toMenu;
 $('btn-result-menu').onclick=toMenu;
 $('set-quality').onchange=e=>setQuality(parseInt(e.target.value));
 $('set-sens').value=save.settings.sens;
 $('set-sens').oninput=e=>{save.settings.sens=parseFloat(e.target.value);persist();};
 $('set-vol').value=save.settings.vol;
 $('set-vol').oninput=e=>{save.settings.vol=parseFloat(e.target.value);persist();
  if(masterGain)masterGain.gain.value=save.settings.vol;};
 $('set-fps').checked=save.settings.showFps;
 $('set-fps').onchange=e=>{save.settings.showFps=e.target.checked;persist();
  $('fps').classList.toggle('hidden',!save.settings.showFps);};
 $('fps').classList.toggle('hidden',!save.settings.showFps);
 renderer.domElement.addEventListener('click',()=>{audioInit();
  if(G.mode==='play'&&!G.paused)lockPointer();});}
// ---------- main loop ----------
const clock=new THREE.Clock();let fpsAcc=0,fpsN=0,fpsT=0;
function tick(){requestAnimationFrame(tick);
 const rawDt=clock.getDelta();const dt=Math.min(rawDt,0.04)*(window.__timeScale||1);
 window.__timerDt=Math.min(rawDt,0.1)*(window.__timeScale||1); // real-time timers: lag must not stretch reload/holds
 if(!G.paused){
  if(G.mode==='play'){updatePlayer(dt);updateObjectives(dt);
   for(const gd of guards)updateGuard(gd,dt);}
  else if(G.mode==='cutscene'){updateCutscene(dt);
   for(const gd of guards)if(gd.hp>0)gd.char.play(gd.names.hold);}
  else if(G.mode==='menu'||G.mode==='result'){
   const t=performance.now()*0.00007;
   camera.position.set(Math.sin(t)*24,9,24+Math.cos(t)*6);
   camera.lookAt(0,2,-12);}
  if((window.__mixTick=(window.__mixTick||0)+1)%180===0)
   for(let i=mixers.length-1;i>=0;i--){let o=mixers[i]._root,alive=false;
    while(o){if(o===scene){alive=true;break;}o=o.parent;}
    if(!alive)mixers.splice(i,1);}
  for(const m of mixers)m.update(dt);
  applyRetarget();
  for(const p of puffs){p.t+=dt;p.m.scale.multiplyScalar(1+dt*7);
   p.m.material.opacity=0.75*(1-p.t*2.4);if(p.t>0.42){scene.remove(p.m);p.dead=true;}}
  for(let i=puffs.length-1;i>=0;i--)if(puffs[i].dead)puffs.splice(i,1);
  for(let i=tracers.length-1;i>=0;i--){tracers[i].t-=dt;
   tracers[i].obj.material.opacity=Math.max(0,tracers[i].t/0.09)*0.85;
   if(tracers[i].t<=0){scene.remove(tracers[i].obj);tracers.splice(i,1);}}
  for(const d of dynamicProps){if(d.wander){d.wander.t+=dt*0.25;
    const wx=d.wander.cx+Math.sin(d.wander.t)*3.2,wz=d.wander.cz+Math.cos(d.wander.t*0.8)*2.4;
    const vx=wx-d.obj.position.x,vz=wz-d.obj.position.z;
    if(Math.hypot(vx,vz)>0.001)
     d.obj.rotation.y=Math.atan2(vx,vz)+Math.PI; // model forward -Z
    d.obj.position.x=wx;d.obj.position.z=wz;}
   if(d.spin)d.obj.rotation[d.spin]+=dt*d.speed;
   if(d.pulse)d.obj.material.emissiveIntensity=1.6+Math.sin(performance.now()*0.006)*1.4;}
  for(const mk of markers){mk.rotation.y+=dt*1.4;
   mk.position.y=Math.sin(performance.now()*0.003)*0.12;}
  if(gateOpen&&gateMesh&&gateMesh.position.y<4.6)gateMesh.position.y+=dt*2.2;
 }
 // distance culling: hide far level pieces to cut draw calls / lag
 if((window.__cullTick=(window.__cullTick||0)+1)%6===0){
  const lim=quality===0?36:quality===1?60:120;
  for(const ch of worldGroup.children){
   if(!ch.position||ch.userData.noCull)continue;
   const d=Math.hypot(ch.position.x-player.pos.x,ch.position.z-player.pos.z);
   ch.visible=d<lim;}
  for(const gd of guards){const gdDist=Math.hypot(gd.pos.x-player.pos.x,gd.pos.z-player.pos.z);
   gd.char.obj.visible=gdDist<(quality===0?52:quality===1?75:130);}
  for(const l of levelLights){if(l.userData.baseI===undefined)l.userData.baseI=l.intensity;
   const ld=Math.hypot(l.position.x-player.pos.x,l.position.z-player.pos.z);
   l.intensity=ld<(quality===0?30:48)?l.userData.baseI:0;}
  for(const d of dynamicProps)if(d.prop&&d.obj.position){
   const dist=Math.hypot(d.obj.position.x-player.pos.x,d.obj.position.z-player.pos.z);
   d.obj.visible=dist<lim;}}
 // alarm beacons flash
 if(window.__beacons){const on=G.alarm&&(performance.now()%900)<460;
  for(const b of window.__beacons){if(b.isPointLight)b.intensity=on?22:0;
   else if(b.material)b.material.emissiveIntensity=on?3.4:0.25;}}
 if(G.mode==='play'||G.mode==='cutscene'){
  if((window.__compassTick=(window.__compassTick||0)+1)%3===0)updateCompass();}
 renderer.render(scene,camera);
 fpsAcc+=rawDt;fpsN++;fpsT+=rawDt;
 if(fpsT>0.5){const fps=Math.round(fpsN/fpsAcc);const frameMs=fpsAcc/fpsN*1000;
  window.__frameMs=frameMs;
  // adaptive resolution: step down before lag becomes a hang, recover slowly
  const q=QUALITY[quality];
  if(frameMs>26&&dynPR>0.62){dynPR=Math.max(0.62,dynPR-0.14);
   renderer.setPixelRatio(Math.min(devicePixelRatio||1,q.pr)*dynPR);resize();}
  else if(frameMs<13&&dynPR<1){dynPR=Math.min(1,dynPR+0.08);
   renderer.setPixelRatio(Math.min(devicePixelRatio||1,q.pr)*dynPR);resize();}
  fpsAcc=0;fpsN=0;fpsT=0;
  $('fps').textContent=fps+' FPS ('+frameMs.toFixed(1)+' ms) | draw '+renderer.info.render.calls+
   ' | tri '+(renderer.info.render.triangles/1000).toFixed(0)+'k';}}
// ---------- init ----------
async function init(){wireUI();setQuality(quality);resize();
 const steps=[['guard_security','Loading guards'],['guard_naval','Loading guards'],
  ['mark','Loading Mark Stone'],['damian','Loading Damian Ross'],['apc','Loading APC'],
  ['anim-idle','Loading animation'],['anim-ual1','Loading movement library']];
 let done=0;
 for(const [name,label] of steps){$('loadtext').textContent=label+'…';
  if(name.startsWith('guard_')||name==='mark'||name==='damian')
   await loadCharTemplate(name);else await loadModel(name);
  done++;const pct=Math.round(done/steps.length*100);
  $('loadbar').style.width=pct+'%';$('loadpct').textContent=pct+'%';}
 guardTpls=[charTemplates['guard_security@'+quality],charTemplates['guard_naval@'+quality]].filter(Boolean);guardTplQuality=quality;
 // menu backdrop level
 buildLevel(MISSIONS_DEF[0],0);
 await spawnGuards(4);
 $('loading').classList.add('hidden');
 toMenu();tick();
 window.__game.ready=true;}
window.__game={ready:false,
 state:()=>({mode:G.mode,mission:G.mission,objIdx:G.objIdx,obj:currentObj()?currentObj().text:null,
  hp:player.hp,pos:player.pos.toArray(),weapon:player.current,alarm:G.alarm,
  guardsAlive:guards.filter(g=>g.hp>0).length,kills:G.kills,unlocked:save.unlocked,
  drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,
  merge:window.__mergeStats||null,lights:levelLights.length,
  quality:QUALITY[quality].name,inVehicle:player.inVehicle,paused:G.paused,
  musicState,frameMs:window.__frameMs||0,audioReady:!!AC,
  hdSfxLoaded:HD_SFX.filter(n=>audioBuffers[n]).length}),
 startMission:(i,skip)=>startMission(i,skip!==false),
 teleport:(x,z,yaw)=>{player.pos.set(x,0,z);player.vel.set(0,0,0);if(yaw!==undefined)player.yaw=yaw;},
 give:(id)=>giveWeapon(id),
 killGuards:(n)=>{let c=0;for(const gd of guards){if(gd.hp>0&&c<(n||99)){damageGuard(gd,9999,false);c++;}}},
 interact:()=>{const it=nearestInteract();if(it&&!it.apc&&!it.apcExit)completeInteract(it);
  else if(it&&it.apc)enterVehicle();},
 setObj:(i)=>{G.objIdx=i;objState.killBase=G.kills;setObjectiveUI();},
 completeObj:()=>completeObjective(),
 damage:(d)=>damagePlayer(d),god:()=>{player.god=true;},heal:()=>{player.hp=100;updateVitals();$('dmg').style.opacity=0;G.paused=false;$('pause').classList.add('hidden');},
 retry:()=>restoreCheckpoint(),
 endCutscene:()=>endCutscene(),
 setQuality,save:()=>save,newGame,
 unlockAllForTest:()=>{window.__allowLocked=true;},
 setTimeScale:(s)=>{window.__timeScale=s;},
 missionCards:()=>[...document.querySelectorAll('#mission-list .mission')].map(b=>({
  mission:+b.dataset.mission,locked:b.dataset.locked==='1',
  hasImg:!!b.querySelector('img'),imgOk:!!(b.querySelector('img')&&b.querySelector('img').src.length>100)})),
 drive:(speed,yaw)=>{apcSpeed=speed;if(yaw!==undefined)apcYaw=yaw;},
 setApc:(x,z,yaw,speed)=>{apcPos.set(x,0,z);if(yaw!==undefined)apcYaw=yaw;if(speed!==undefined)apcSpeed=speed;},
 skipDefend:()=>{G.defendT=0.01;},
 shoot:()=>{player.fireT=0;shoot();},
 objType:()=>currentObj()?currentObj().type:null,
 items:()=> (objState.items||[]).filter(i=>i.objIdx===G.objIdx&&!i.done).map(i=>[i.pos.x,i.pos.z]),
 objAt:()=>atCoord(currentObj()),
 apcAt:()=>[apcPos.x,apcPos.z],
 guardPos:()=>guards.filter(g=>g.hp>0).map(g=>[g.pos.x,g.pos.z,g.state,g.yaw,g.moveSpeed||0]),
 colliders:()=>colliders.map(c=>({...c})),
 zones:()=>JSON.parse(JSON.stringify(Z)),
 simulateMove:(x,z,vx,vz,seconds,r)=>{const p=new THREE.Vector3(x,0,z);
  const steps=Math.ceil(seconds/0.016);
  for(let i=0;i<steps;i++)moveCircle(p,vx,vz,0.016,r||0.42,0);
  const inside=colliders.some(c=>p.x>c.minX&&p.x<c.maxX&&p.z>c.minZ&&p.z<c.maxZ&&c.h>0.5);
  return {x:p.x,z:p.z,inside};},
 guardYaw:()=>guards.filter(g=>g.hp>0).map(g=>({yaw:g.yaw,rotY:g.char.obj.rotation.y,
  x:g.pos.x,z:g.pos.z,state:g.state,speed:g.moveSpeed||0,clip:g.char.current(),
  weapon:!!g.weaponObj})),
 prompt:()=>{const e=document.getElementById('prompt');return e.classList.contains('hidden')?'':e.textContent;},
 nearest:()=>{const it=nearestInteract();return it?it.label:null;},
 objectives:()=>currentDef().obj.map(o=>({type:o.type,n:o.n||0,at:atCoord(o),text:o.text})),
 itemsAll:()=>interactables.map(i=>({label:i.label,x:i.pos.x,z:i.pos.z,objIdx:i.objIdx,done:!!i.done,cell:i.cellStep||null})),
 playerYaw:()=>player.yaw,
 melee:()=>tryMelee(),pressE:()=>tryInteract(),cell:()=>({hasWire,cellOpen}),unpause:()=>{G.paused=false;$('pause').classList.add('hidden');},
 ammo:()=>player.current?{...player.weapons[player.current]}:null,
 reloadState:()=>({reloadT:player.reloadT,reloadId:player.reloadId||null,
  fireT:player.fireT,clickBuf:player.clickBuf||0,current:player.current}),
 click:()=>{mouseDown=true;player.clickBuf=0.45;},releaseClick:()=>{mouseDown=false;},cam:()=>camera.position.toArray(),
 startReload:()=>startReload(),
 guardHp:()=>guards.map(g=>({hp:g.hp,x:g.pos.x,z:g.pos.z})),
 rayWall:(x,y,z,dx,dy,dz)=>rayWallDist(new THREE.Vector3(x,y,z),
  new THREE.Vector3(dx,dy,dz).normalize(),90),
 setPitch:(p)=>{player.pitch=p;player.pitchT=p;},
 setYaw:(y)=>{player.yaw=y;player.yawT=y;},
 placeGuard:(i,x,z)=>{const g=guards[i];if(g){g.pos.set(x,0,z);g.state='patrol';g.waitT=999;}},
 setKey:(code,on)=>{keys[code]=!!on;},
 apc:()=>({x:apcPos.x,z:apcPos.z,yaw:apcYaw,speed:apcSpeed,
  rotY:apcObj?apcObj.rotation.y:null,inVehicle:player.inVehicle}),
 enterApc:()=>enterVehicle(),exitApc:()=>exitVehicle(),
 vm:()=>viewmodel?{visible:viewmodel.visible,
  pos:viewmodel.position.toArray()}:null};
init().catch(e=>{$('loadtext').textContent='Loading error: '+e.message;console.error(e);});
