import assert from 'node:assert/strict';
globalThis.window=globalThis;
await import('../assets/js/hmi-hoses.js');
await import('../assets/js/hmi-air.js');
const tank={type:'air-tank',id:'t',bar:6};
const valve={type:'solenoid',id:'v',airFrom:'t',spring:true,tag:'Q1'};
const cylinder={type:'cylinder',id:'c',airFrom:'v',position:40};
const m={type:'air-muffler',id:'m'};
const items=[tank,valve,cylinder,m];
function check(out,on,swap=false){
  const net=HmiHoses.network({elements:items});
  if(swap)for(const e of net.edges)if(e.b.startsWith('c:'))e.b=e.b==='c:A'?'c:B':'c:A';
  if(out)HmiHoses.connect(net,'m:P','v:'+out);
  const result=HmiAir.solve(items,()=>on,true);
  HmiHoses.solve(items,net,result,true);
  const r=result.get(cylinder);
  assert.equal(r.extend,swap?!on:on);
  assert.equal(r.retract,!r.extend);
  assert.equal(r.bar,6);
  assert.equal(result.get(m).connected,!!out);
  return r.ventGain;
}
for(const swap of [false,true]){
  for(const on of [false,true]){
    assert.equal(check(null,on,swap),1);
    assert.equal(check('R',on,swap),on?1:.15);
    assert.equal(check('S',on,swap),on ? .15 : 1);
  }
}
console.log('OK · R y S independientes con A/B directos e invertidos');
valve.ways='42';
assert.deepEqual(HmiHoses.ports(valve),['P','A','B','R']);
for(const on of [false,true]){
  assert.equal(check(null,on),1);
  assert.equal(check('R',on),.15);
  assert.equal(check('R',on,true),.15);
}
console.log('OK · 4/2 con escape común en ambas posiciones');
