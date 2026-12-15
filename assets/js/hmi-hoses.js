// Canvas units and element IDs only. A crossing never joins two independent edges.
window.HmiHoses=(()=>{
  const key=(e,p)=>e.id+':'+p;
  const cyl=e=>['cylinder','cylinder-v'].includes(e.type);
  const valve=e=>e.type==='solenoid';
  const ports=e=>cyl(e)?(e.single?['A']:['A','B']):valve(e)?(e.ways==='32'?['P','A','R']:['P','A','B','R','S']):
    ({'air-tank':['OUT'],'air-frl':['P','OUT'],'air-gauge':['P']})[e.type]||[];
  function initial(elements){
    const edges=[];
    for(const dst of elements){
      const src=elements.find(s=>s.id===dst.airFrom);
      if(!src)continue;
      if(cyl(dst)&&valve(src)&&!!dst.single===(src.ways==='32')){
        for(const p of ports(dst))edges.push({a:key(src,p),b:key(dst,p)});
      }else if(ports(src).includes('OUT')&&ports(dst).includes('P')){
        edges.push({a:key(src,'OUT'),b:key(dst,'P')});
      }
    }
    return edges;
  }
  function network(project){
    if(!project.airNet)return {edges:initial(project.elements),tees:[]};
    const net=project.airNet;
    const valid=new Set(project.elements.flatMap(e=>ports(e).map(p=>key(e,p))));
    for(const t of net.tees)valid.add(t.id);
    net.edges=net.edges.filter(e=>valid.has(e.a)&&valid.has(e.b));
    net.tees=net.tees.filter(t=>net.edges.some(e=>e.a===t.id||e.b===t.id));
    return net;
  }
  function connect(net,src,dst){
    if(src===dst||net.edges.some(e=>[e.a,e.b].includes(src)&&[e.a,e.b].includes(dst)))return false;
    net.edges.push({a:src,b:dst});
    return true;
  }
  // Join the two open paths of each spool. Regulators propagate downstream only.
  function solve(elements,net,result,running){
    const parent=new Map(),adj=new Map(),supply=new Map(),exhaust=new Set(),fault=new Set();
    function root(a){
      let u=a;
      while(parent.has(u))u=parent.get(u);
      if(a!==u)parent.set(a,u);
      return u;
    }
    function arc(a,b,edge){
      if(!adj.has(a))adj.set(a,[]);
      adj.get(a).push({b,edge});
    }
    function join(a,b,edge){
      const x=root(a),y=root(b);
      if(x!==y)parent.set(x,y);
      arc(a,b,edge);arc(b,a,edge);
    }
    for(const edge of net.edges)join(edge.a,edge.b,edge);
    const regulators=[],sources=[];
    for(const e of result.keys()){
      const r=result.get(e);
      if(e.type==='air-tank')sources.push(key(e,'OUT'));
      if(e.type==='air-frl')regulators.push(e);
      if(!valve(e))continue;
      if(r.fault)continue;
      if(e.ways==='32')join(key(e,'A'),key(e,r.forward?'P':'R'));
      else{
        join(key(e,'P'),key(e,r.forward?'A':'B'));
        join(key(e,r.forward?'B':'A'),key(e,r.forward?'S':'R'));
      }
    }
    for(const e of result.keys()){
      if(valve(e)){
        const r=result.get(e);
        if(r.fault)for(const p of ['A','B'])fault.add(root(key(e,p)));
        for(const p of ports(e).filter(p=>p==='R'||p==='S'))exhaust.add(root(key(e,p)));
      }
    }
    function feed(k,v){
      const id=root(k);
      if(v>0&&exhaust.has(id))fault.add(id);
      if(v>0&&supply.has(id)&&supply.get(id)!==v)fault.add(id);
      if(v>0)supply.set(id,v);
    }
    const bar=k=>fault.has(root(k))?0:supply.get(root(k))||0;
    for(const e of result.keys())if(e.type==='air-tank')feed(key(e,'OUT'),result.get(e).bar);
    for(let n=0;n<regulators.length;n++){
      const next=new Map();
      for(const e of regulators)next.set(e,Math.min(bar(key(e,'P')),Math.max(0,Math.min(10,Number(e.bar??6)))));
      let changed=false;
      for(const [e,v] of next){
        const id=root(key(e,'OUT'));
        if(v>0&&!supply.has(id)){feed(id,v);changed=true;}
      }
      if(!changed)break;
    }
    for(const e of regulators)if(bar(key(e,'OUT')))arc(key(e,'P'),key(e,'OUT'));
    const moving=[];
    for(const [e,r] of result){
      if(e.type==='air-tank')continue;
      if(e.type==='air-frl')r.bar=bar(key(e,'OUT'));
      else if(!cyl(e))r.bar=bar(key(e,'P'));
      if(valve(e)){
        r.status=r.fault?'CONFLICTO A + B':!r.bar?'SIN AIRE':(r.forward?'P → A':e.ways==='32'?'A → R':'P → B')+' · '+r.bar+' bar';
      }
      if(cyl(e)&&e.airFrom&&e.airFrom!=='@direct-spring'){
        const a=key(e,'A'),b=key(e,'B'),pa=bar(a),pb=e.single?0:bar(b);
        r.bar=Math.max(pa,pb);
        r.fault=fault.has(root(a))||fault.has(root(b))||!!(pa&&pb);
        const open=k=>!adj.has(k)||exhaust.has(root(k));
        r.status=r.fault?'CONFLICTO':!pa&&!pb&&!e.single?'SIN AIRE':'';
        r.extend=!!(running&&!r.fault&&pa&&(e.single||open(b)));
        r.retract=!!(running&&!r.fault&&!pa&&open(a)&&(e.single||pb));
        if(r.extend&&e.position<100)moving.push(a);
        if(r.retract&&pb&&e.position>0)moving.push(b);
      }
    }
    const prev=new Map(),queue=sources.filter(bar);
    for(const k of queue)prev.set(k,null);
    for(const k of queue)for(const {b,edge} of adj.get(k)||[]){
      if(!prev.has(b)&&bar(b)){prev.set(b,{k,edge});queue.push(b);}
    }
    const states=new Map();
    for(const e of net.edges)states.set(e,{pressure:bar(e.a),vent:exhaust.has(root(e.a)),fault:fault.has(root(e.a))});
    for(let k of moving)while(prev.get(k)){
      const step=prev.get(k);
      if(step.edge)states.get(step.edge).flow=step.edge.b===k?1:-1;
      k=step.k;
    }
    result.hoses=states;
  }
  return {key,cyl,ports,initial,network,connect,solve};
})();
