// Educational pressure model. Sources supply constant pressure, regulators limit it.
window.HmiAir=(()=>{
  const devices={
    'air-tank':{label:'DEPÓSITO DE AIRE',w:240,h:160,bar:8,tag:''},
    'air-frl':{label:'MANTENIMIENTO',w:206,h:180,bar:6,tag:''},
    'air-gauge':{label:'MANÓMETRO',w:142,h:157,tag:''}
  };
  const cylinder=e=>e.type==='cylinder'||e.type==='cylinder-v';
  const valve=e=>e.type==='solenoid';
  const kind=e=>Object.hasOwn(devices,e.type)||valve(e)||cylinder(e);
  const three=e=>e?.ways==='32';
  const single=e=>e.single===true;
  // The direct spring drive uses the same motion and limit-switch path as a piped valve.
  const directSpring='@direct-spring';
  const memory=new WeakMap();
  const pressure=e=>Math.min(10,Math.max(0,Number(e.bar??devices[e.type]?.bar)||0));
  function accepts(e,src){
    if(!src||e===src)return false;
    if(cylinder(e))return valve(src)&&single(e)===three(src);
    if(e.type==='air-frl')return src.type==='air-tank';
    return (valve(e)||e.type==='air-gauge')&&['air-tank','air-frl'].includes(src.type);
  }
  function solve(elements,read,running){
    const map=new Map(elements.filter(kind).map(e=>[e.id,e])),result=new Map();
    function get(e){
      if(result.has(e))return result.get(e);
      const src=map.get(e.airFrom);
      const feed=accepts(e,src)?get(src):null;
      const r={bar:feed?.bar||0,extend:false,retract:false};
      if(e.type==='air-tank')r.bar=pressure(e);
      if(e.type==='air-frl')r.bar=Math.min(pressure(e),r.bar);
      if(valve(e)){
        const mono=e.spring===true;
        r.a=!!(running&&e.tag&&read(e.tag));
        r.b=!!(!mono&&running&&e.tag2&&read(e.tag2));
        r.fault=r.a&&r.b;
        if(!running)memory.delete(e);
        if(running&&!r.fault&&(mono||r.a||r.b))memory.set(e,r.a);
        const energized=memory.get(e)===true;
        r.forward=three(e)&&e.normallyOpen?!energized:energized;
        r.status=r.fault?'CONFLICTO A + B':!r.bar?'SIN AIRE':(r.forward?'P → A':three(e)?'A → R':'P → B')+' · '+r.bar+' bar';
      }
      if(cylinder(e)&&e.airFrom){
        if(single(e)&&e.airFrom===directSpring){
          r.extend=!!(running&&e.tag&&read(e.tag));
          r.retract=running&&!r.extend;
          result.set(e,r);
          return r;
        }
        r.fault=!!feed?.fault;
        r.status=!feed?(src?'TIPO INCOMPATIBLE':'SIN VÁLVULA'):r.fault?'CONFLICTO A + B':!r.bar?'SIN AIRE':'';
        r.extend=!!(running&&!r.status&&feed.forward);
        r.retract=!!(running&&feed&&!r.fault&&((r.bar&&!feed.forward)||(single(e)&&!r.bar)));
        if(single(e)&&feed&&!r.bar&&!r.fault)r.status='RETORNO POR MUELLE';
      }
      result.set(e,r);
      return r;
    }
    for(const e of map.values())get(e);
    return result;
  }
  let uid=0;
  function markup(e,label,tags){
    const id='airMetal'+(++uid);
    const metal='url(#'+id+')';
    const gauge=`<circle r="43" fill="${metal}" stroke="#071622" stroke-width="3"/><circle r="36" fill="#f6fbff" stroke="#384958" stroke-width="3"/>
    <path d="M-22 19 A29 29 0 1 1 22 19" fill="none" stroke="#243e54" stroke-width="5" stroke-dasharray="2 4.5"/>
    <path d="M15 -24 A28 28 0 0 1 28 0" fill="none" stroke="#da4539" stroke-width="4"/>
    <g font-size="10" font-weight="bold" fill="#1e394c"><text x="-18" y="16">0</text><text x="11" y="16">10</text><text x="-8" y="25">bar</text></g>
    <path data-needle d="M-2 6L0 -28 2 6Z" fill="#e83826"/><circle r="4" fill="#203447"/>`;
    const shapes={
      'air-tank':`<path d="M40 85v24h22V85M131 85v24h22V85" fill="${metal}"/>
      <rect x="8" y="22" width="177" height="74" rx="36" fill="url(#${id}blue)" stroke="#071829" stroke-width="3"/>
      <path d="M39 23Q28 61 39 95M154 23Q165 61 154 95" fill="none" stroke="#a3dfff" stroke-width="3"/>
      <path d="M42 35H150" stroke="#fff" opacity=".35" stroke-width="5"/>
      <rect x="178" y="50" width="22" height="18" fill="${metal}"/>
      <text x="54" y="67" fill="#edfaff" font-weight="900" font-size="19">AIR</text>
      <g transform="translate(124 59) scale(.45 .62)">${gauge}</g>`,
      'air-frl':`<rect y="40" width="200" height="19" fill="${metal}"/>
      ${[21,137].map(x=>`<g transform="translate(${x} 0)"><rect y="24" width="42" height="43" rx="5" fill="${metal}"/><rect x="4" y="65" width="34" height="48" rx="11" fill="#85d5ff" stroke="#425c6b" stroke-width="3"/><rect x="9" y="69" width="24" height="33" rx="6" fill="${x===21?'#38769d':'#e89b29'}"/><path d="M13 71v26" stroke="white" opacity=".6" stroke-width="5"/></g>`).join('')}
      <rect x="77" y="2" width="46" height="30" rx="6" fill="#172632" stroke="#7692aa" stroke-width="3"/><path d="M83 10H117" stroke="#1ea6f2" stroke-width="6"/><g transform="translate(100 62) scale(.84)">${gauge}</g>`,
      'air-gauge':`<rect x="90" y="94" width="20" height="26" fill="${metal}"/><g transform="translate(100 54) scale(1.46 1.22)">${gauge}</g>`,
      solenoid:`<g fill="${metal}"><rect x="38" y="21" width="124" height="72" rx="8"/>
      <path d="M57 24V0H73V24M127 24V0H143V24M90 91V120H110V91"/>
      <rect x="53" y="91" width="16" height="15"/><rect x="131" y="91" width="16" height="15"/></g>
      <rect x="47" y="33" width="106" height="47" rx="4" fill="#132638"/>
      <path d="M100 33V80" stroke="#c1d9e9"/>
      ${[0,1].map(i=>`<g data-coil="${i}" transform="translate(${i*161} 0)"><rect y="28" width="39" height="57" rx="4" fill="#243442" stroke="#617683" stroke-width="2"/>
      <rect x="9" y="35" width="21" height="6" rx="2" fill="#637582"/><text x="19" y="67" font-size="17" text-anchor="middle" fill="white">${i?(e.spring?'≋':'B'):'A'}</text></g>`).join('')}
      <g stroke="#eef9ff" fill="none" stroke-width="3"><path data-route="A" d="M63 73V41m-6 7 6-7 6 7M85 41V73m-6-7 6 7 6-7"/><path data-route="B" d="M111 73l31-32m-10 1 10-1-1 10M142 73l-31-32m1 10-1-10 10 1"/></g>`
    };
    if(valve(e)&&three(e)){
      shapes.solenoid=shapes.solenoid
        .replace('M127 24V0H143V24','')
        .replace('<rect x="131" y="91" width="16" height="15"/>','')
        .replace('M85 41V73m-6-7 6 7 6-7','M85 73V58m-7 0h14')
        .replace('M111 73l31-32m-10 1 10-1-1 10M142 73l-31-32m1 10-1-10 10 1','M115 41V73m-6-7 6 7 6-7M140 73V58m-7 0h14');
    }
    return `<svg class="air-shape" viewBox="0 0 200 120" preserveAspectRatio="none"><defs>
    <linearGradient id="${id}" x2="0" y2="1"><stop stop-color="#708799"/><stop offset=".24" stop-color="white"/><stop offset=".58" stop-color="#a7bdcb"/><stop offset=".86" stop-color="#415565"/><stop offset="1" stop-color="#9fb7c9"/></linearGradient>
    <linearGradient id="${id}blue" x2="0" y2="1"><stop stop-color="#134773"/><stop offset=".25" stop-color="#44b5fc"/><stop offset=".68" stop-color="#1664ab"/><stop offset="1" stop-color="#07253b"/></linearGradient></defs>${shapes[e.type]}</svg>
    <div class="air-caption"><div class="hmi-object-label">${label}</div><strong data-air-reading></strong>${tags}</div>`;
  }
  let canvas,save,editable,items,current,notice,lines=[],pins=[],pending;
  const field=id=>document.getElementById(id);
  function bind(dom,get,selected,allowed,commit){
    canvas=dom.canvas;items=get;current=selected;editable=allowed;save=commit;
    notice=document.createElement('button');
    notice.className='air-hint';notice.hidden=true;notice.onclick=clear;
    dom.host.append(notice);
    const panel=field('airPanel');
    const style=document.createElement('style');
    style.textContent=`
      #hmiHost #hmiPlanBadge::after{content:' · 4.7.1'}
      #hmiHost #hmiCanvas .air-single .retract-cmd{display:none!important}
      #hmiHost #hmiCanvas .air-single .hmi-cylinder-barrel i:before{
        content:"";position:absolute;right:0;top:20%;height:60%;
        width:calc(90% - var(--cyl-progress) * .9%);
        background:repeating-linear-gradient(62deg,transparent 0 4px,#e1edf6 4px 6px,transparent 6px 8px)}
    `;
    document.head.append(style);
    const version=field('hmiTools')?.querySelector('strong');
    if(version)version.textContent=version.textContent.replace('4.7.0','4.7.1');
    const name=dom.host.querySelector('[data-hmi-add="solenoid"] span');
    if(name)name.textContent='Electroválvula 3/2 · 5/2';
    panel.querySelector('strong').insertAdjacentHTML('afterend',`
      <label>Efecto del cilindro<select id="airEffect"><option value="double">Doble efecto · A y B</option><option value="single">Simple efecto · retorno por muelle</option></select></label>
      <label>Distribuidor<select id="airWays"><option value="52">5/2 · doble efecto</option><option value="32">3/2 · simple efecto</option></select></label>
      <label>Posición inicial<select id="airRest"><option value="nc">Normalmente cerrada</option><option value="no">Normalmente abierta</option></select></label>`);
    field('airSpring').parentElement.firstChild.nodeValue='Accionamiento ';
    panel.querySelector('.hmi-property-help').textContent='Conecta la salida de aire a P. Une A con A. Para doble efecto también se conecta B. La válvula 3/2 usa un cilindro simple y la 5/2 uno doble.';
    panel.addEventListener('change',ev=>{
      const e=current(),f=ev.target;
      if(!e||!editable())return;
      if(f.id==='airFrom')e.airFrom=f.value||(single(e)?directSpring:'');
      if(f.id==='airEffect'){
        e.single=f.value==='single';
        if(!e.airFrom||e.airFrom===directSpring)e.airFrom=e.single?directSpring:'';
      }
      if(f.id==='airWays')e.ways=f.value;
      if(f.id==='airRest')e.normallyOpen=f.value==='no';
      if(f.id==='airSpring')e.spring=f.value==='spring';
      if(f.id==='airBar')e.bar=Number(f.value);
      save();
    });
    field('airBar').oninput=ev=>field('barValue').textContent=ev.target.value+' bar';
    dom.host.addEventListener('pointerdown',ev=>{
      const pin=ev.target.closest('[data-air-port]');
      if(!pin||!editable()){
        if(!notice.contains(ev.target))clear();
        return;
      }
      ev.preventDefault();ev.stopImmediatePropagation();
      const next=pins.find(p=>p.node===pin);
      if(!next)return;
      if(!pending){
        pending=next;
        pin.classList.add('first');
        for(const p of pins)if(pair(next,p))p.node.classList.add('match');
        notice.textContent='Toca un pin verde · Cancelar ×';
        notice.hidden=false;
        return;
      }
      const link=pair(pending,next);
      clear();
      if(link){
        link.to.airFrom=link.from.id;
        save();
      }
    },true);
  }
  function pair(a,b){
    if(a.out===b.out)return;
    const [src,dst]=a.out?[a,b]:[b,a];
    if(accepts(dst.e,src.e)&&(!valve(src.e)||src.name===dst.name))return {from:src.e,to:dst.e};
  }
  function clear(){
    if(!pending)return;
    pending=null;notice.hidden=true;
    for(const p of pins)p.node.classList.remove('match','first');
  }
  function edit(e,dom){
    field('airPanel').hidden=!kind(e);
    if(!kind(e))return;
    for(const [id,show,value] of [
      ['airEffect',cylinder(e),single(e)?'single':'double'],
      ['airWays',valve(e),three(e)?'32':'52'],
      ['airRest',valve(e)&&three(e),e.normallyOpen?'no':'nc']]){
      field(id).parentElement.hidden=!show;
      field(id).value=value;
    }
    const hasBar=['air-tank','air-frl'].includes(e.type);
    const bar=field('airBar');
    bar.parentElement.hidden=!hasBar;
    bar.value=pressure(e);field('barValue').textContent=bar.value+' bar';
    field('airSpring').parentElement.hidden=!valve(e);
    field('airSpring').value=e.spring?'spring':'memory';
    const select=field('airFrom');
    select.parentElement.hidden=e.type==='air-tank';
    select.parentElement.firstChild.nodeValue=cylinder(e)?(single(e)?'Válvula 3/2 · A ':'Válvula 5/2 · A y B '):'Alimentación · P ';
    select.replaceChildren(new Option(cylinder(e)?'Mando directo del PLC':'Sin conectar',''));
    items().forEach((src,i)=>{
      if(accepts(e,src))select.add(new Option(src.label+' · #'+(i+1),src.id));
    });
    select.value=e.airFrom===directSpring?'':e.airFrom||'';
    if(e.airFrom&&e.airFrom!==directSpring&&!select.value)select.add(new Option(items().some(s=>s.id===e.airFrom)?'Tipo incompatible · revisa la válvula':'Equipo eliminado · sin aire',e.airFrom,true,true));
    if((!cylinder(e)&&!valve(e))||(cylinder(e)&&e.airFrom)){
      dom.propTag.parentElement.hidden=true;dom.propTag2Wrap.hidden=true;
    }
    if(cylinder(e)&&single(e)&&e.airFrom===directSpring){
      dom.propTag.parentElement.hidden=false;
      dom.propTag.parentElement.firstChild.nodeValue='Salida de avance ';
      dom.propTag2Wrap.hidden=true;
    }
    if(valve(e)&&e.spring){
      dom.propTag2Wrap.hidden=true;
      dom.propTag.parentElement.firstChild.nodeValue='Solenoide A ';
    }
  }
  function draw(){
    clear();pins=[];lines=[];
    const elements=items().filter(kind);
    if(!elements.length)return;
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.classList.add('air-lines');canvas.prepend(svg);
    const nodes=new Map([...canvas.querySelectorAll('.hmi-object')].map(n=>[n.dataset.id,n]));
    for(const e of elements){
      const n=nodes.get(e.id);if(!n)continue;
      function port(name,out,x,y,parent=n){
        const node=document.createElement('button');
        node.type='button';node.dataset.airPort=name;node.textContent=name==='OUT'?'→':name;
        node.title=name==='OUT'?'Salida de aire':name==='P'?'Alimentación de aire':'Cámara '+name;
        node.style.left=x+'%';node.style.top=y+'%';
        node.disabled=!editable();
        parent.append(node);pins.push({e,name,out,node});
      }
      if(cylinder(e)){
        n.classList.toggle('air-linked',!!e.airFrom&&e.airFrom!==directSpring);
        n.classList.toggle('air-single',single(e));
        const body=n.querySelector('.hmi-cylinder-assembly');
        port('A',false,15,87,body);if(!single(e))port('B',false,46,87,body);
      }else{
        n.classList.add('air-device');
        if(valve(e)){port('P',false,50,65);port('A',true,32.5,0);if(!three(e))port('B',true,67.5,0);}
        if(e.type==='air-frl')port('P',false,0,27);
        if(e.type==='air-gauge')port('P',false,50,65);
        if(e.type==='air-frl'||e.type==='air-tank')port('OUT',true,100,e.type==='air-frl'?27:32);
      }
    }
    for(const dst of pins.filter(p=>!p.out)){
      const src=pins.find(p=>p.out&&p.e.id===dst.e.airFrom&&accepts(dst.e,p.e)&&p.name===(cylinder(dst.e)?dst.name:'OUT'));
      if(!src)continue;
      const paths=[0,1].map(()=>{
        const path=document.createElementNS(svg.namespaceURI,'path');
        svg.append(path);return path;
      });
      lines.push({src,dst,paths});
    }
    position();
  }
  function position(){
    if(!lines.length)return;
    const rect=canvas.getBoundingClientRect(),scale=rect.width/canvas.offsetWidth;
    if(!scale||!Number.isFinite(scale))return;
    function point(pin){
      const r=pin.node.getBoundingClientRect();
      return [(r.left+r.width/2-rect.left)/scale-canvas.clientLeft,(r.top+r.height/2-rect.top)/scale-canvas.clientTop];
    }
    for(const {src,dst,paths} of lines){
      const [x,y]=point(src),[u,v]=point(dst);
      const bend=Math.max(36,Math.min(135,Math.hypot(u-x,v-y)*.4));
      let d=src.name==='OUT'?`M${x} ${y} C${x+bend} ${y} ${u-bend} ${v} ${u} ${v}`:
        `M${x} ${y} C${x} ${y-bend} ${u} ${v+bend} ${u} ${v}`;
      if(src.name==='OUT'&&dst.e.type==='air-frl'&&u<x&&v>y+90&&u>30){
        const mid=y+(v-y)*.65;
        d=`M${x} ${y} q26 0 26 22 V${mid-15} q0 15 -15 15 H${u-12} q-15 0 -15 15 V${v-14} q0 14 14 14 H${u}`;
      }
      if(src.name==='OUT'&&valve(dst.e)&&u>x+155&&Math.abs(v-y)<65){
        const bottom=Math.max(y,v)+95;
        d=`M${x} ${y} h18 q18 0 18 18 V${bottom-18} q0 18 18 18 H${u-130} q18 0 18 -18 V${v+29} q0 -18 18 -18 H${u-18} Q${u} ${v+11} ${u} ${v}`;
      }
      for(const p of paths)p.setAttribute('d',d);
    }
  }
  function paint(result,running){
    for(const {src,dst,paths} of lines){
      const r=result.get(src.e);
      if(!r)continue;
      const live=r.bar&&!r.fault&&(src.name==='OUT'||(src.name==='A')===r.forward);
      paths[1].style.stroke=r.fault?'#ff5656':live?'#36d7ff':'#839aac';
      const moving=cylinder(dst.e)&&((r.forward&&dst.e.position<100)||(!r.forward&&dst.e.position>0));
      paths[1].classList.toggle('pressurized',!!(live&&running&&moving));
    }
    const seen=new Set();
    for(const p of pins){
      const r=result.get(p.e);if(!r||seen.has(p.e))continue;
      seen.add(p.e);
      if(!cylinder(p.e)){
        const node=p.node.closest('.hmi-object');
        const read=node.querySelector('[data-air-reading]');
        if(read){
          read.textContent=valve(p.e)?(three(p.e)?'3/2':'5/2')+' · '+r.status:r.bar+' bar';
          read.style.color=r.fault||!r.bar?'#ffae75':'#7de4ff';
          node.querySelector('[data-needle]')?.setAttribute('transform','rotate('+(r.bar*26-130)+')');
          node.querySelectorAll('[data-coil]').forEach((coil,i)=>coil.lastElementChild.previousElementSibling.setAttribute('fill',(i?r.b:r.a)?'#51ff9e':'#617683'));
          node.querySelectorAll('[data-route]').forEach(path=>path.style.stroke=r.fault?'#ff7979':r.bar&&(path.dataset.route==='A')===r.forward?'#55e6ff':'#637382');
        }
      }
    }
  }
  return {devices,solve,markup,bind,draw,edit,position,paint};
})();
