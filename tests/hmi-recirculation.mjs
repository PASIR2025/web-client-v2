import assert from 'node:assert/strict';
globalThis.window=globalThis;
globalThis.HmiProcesses={vertical:t=>t.type==='tank'};
await import('../assets/js/hmi-liquid-v467.js');
await import('../assets/js/hmi-network-v440.js');
const tank={type:'tank',id:'t',capacityL:1000,analogMode:'process',analogMin:0,analogMax:100,
  fillSpeed:10,drainSpeed:10,liquidPorts:{supply:'p',discharge:'p'}};
const pump={type:'analog-pump',id:'p',flowLpm:600};
const valve={type:'valve',id:'v'};
const items=[tank,pump,valve];
const run=(hz,open=1)=>{
  const plan=HmiLiquid.plan(items,1,e=>e===pump?hz/60:open,()=>0);
  HmiLiquid.apply(plan);
  return plan.rates.get(pump);
};
assert.deepEqual(HmiNetwork.routes(tank,items).map(r=>r.chain[0]),[pump,pump]);
for(const level of [0,50,100]){
  tank.analogValue=level;
  assert.equal(run(15),level ? .25 : 0);
  assert.equal(tank.level,level);
}
tank.liquidPorts.inlet='v';
assert.equal(run(60,0),0);
tank.liquidPorts={supply:'p'};
tank.analogValue=0;
assert.equal(run(15),.25);
assert.equal(tank.level,.25);
assert.equal(run(60),1);
assert.equal(tank.level,1.25);
console.log('OK · bomba variable, recirculación, válvula cerrada y nivel digital');
