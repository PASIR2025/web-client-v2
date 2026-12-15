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
