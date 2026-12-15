import assert from 'node:assert/strict';
globalThis.window=globalThis;
const input={},select={add(){}};
input.ownerDocument={getElementById:()=>select};
globalThis.document={getElementById:()=>input};
globalThis.Option=class {};
let played=[];
globalThis.AudioContext=class{
  currentTime=0;sampleRate=16000;
  createGain(){return {gain:{setTargetAtTime(){},setValueAtTime(){},exponentialRampToValueAtTime(){}},connect:n=>n};}
  createBiquadFilter(){return {frequency:{},Q:{},connect:n=>n};}
  createBufferSource(){return {connect(n){played.push(n.frequency.value);return n;},start(){},stop(){}};}
  createBuffer(){return {getChannelData:()=>new Float32Array(1)};}
  createDynamicsCompressor(){return {connect:n=>n};}
};
await import('../assets/js/machine-audio.js');
const piston={};
MachineAudio.stroke(piston,99,100);
assert.deepEqual(played,[]);
input.checked=true;input.onchange();
select.value='taps';select.onchange();played=[];
MachineAudio.click('selector');
MachineAudio.change({},'coil',true);
for(const [from,to] of [[0,20],[20,20],[20,90],[90,100],[100,100],[100,70],[70,0],[0,0]])MachineAudio.stroke(piston,from,to);
assert.deepEqual(played,[460,395]);
select.value='industrial';select.onchange();played=[];
MachineAudio.stroke(piston,0,10);
MachineAudio.stroke(piston,10,20);
MachineAudio.stroke(piston,20,100);
assert.deepEqual(played,[610,2250,460]);
console.log('OK · silencio, recorrido, parada intermedia y ambos topes');
const requests=[],loops=[];
globalThis.fetch=async url=>{requests.push(url);return {ok:true,arrayBuffer:async()=>new ArrayBuffer(1)};};
Object.assign(AudioContext.prototype,{
  state:'running',
  createGain(){return {gain:{events:[],setTargetAtTime(value,t){this.events.push([value,t]);}},connect:n=>n};},
  decodeAudioData:async()=>({getChannelData:()=>new Float32Array(80000),sampleRate:16000}),
  createBufferSource(){return {connect(n){this.output=n;return n;},playbackRate:{setTargetAtTime(){}},start(){if(this.loop)loops.push(this);},stop(when){this.stopped=true;this.until=when;}};}
});
select.value='global';select.onchange();
MachineAudio.motor('control',{id:'main',tag:'M1'},.6,true);
MachineAudio.motor('hmi',{id:'alias',tag:'M1'},.6,true);
MachineAudio.motor('hmi',{id:'pump'},1,false,'pump');
await new Promise(done=>setTimeout(done,10));
assert.equal(loops.length,2);
assert.deepEqual(requests,['./docs/audio/motor-agudo.mp3','./docs/audio/motor-suave.mp3']);
const previous=loops[0].output.gain.events;
const incoming=loops[1].output.gain.events;
assert.ok(previous.at(-2)[0]<incoming.at(-2)[0]);
assert.equal(previous.at(-1)[0],incoming.at(-1)[0]);
assert.ok(previous.at(-1)[1]>previous.at(-2)[1]);
MachineAudio.motor('hmi',{id:'alias',tag:'M1'},1,true);
assert.ok(previous.at(-2)[0]>incoming.at(-2)[0]);
MachineAudio.motor('control',{id:'main',tag:'M1'},0,true);
MachineAudio.motor('hmi',{id:'alias',tag:'M1'},.16,true);
const half=previous.at(-1)[0];
MachineAudio.motor('hmi',{id:'alias',tag:'M1'},.04,true);
assert(previous.at(-1)[0]<half);
MachineAudio.motor('hmi',{id:'alias',tag:'M1'},0,true);
assert.equal(previous.at(-1)[0],0);
assert(loops[0].until>=1);
select.value='taps';select.onchange();
assert(loops.every(n=>n.stopped));
console.log('OK · fuente única por motor, variador automático y silencio por perfil');
