const $=s=>document.querySelector(s);
const icons={grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',flag:'<path d="M4 21V3h15v12H4"/><path fill="currentColor" stroke="none" d="M5 4h4v4H5zm8 0h4v4h-4zM9 8h4v4H9z"/>',chart:'<path d="M3 20h18M5 16v-5h3v5zm6 0V6h3v10zm6 0V3h3v13z"/>',hand:'<path d="M8 12V5a2 2 0 014 0v6-2c0-2 3-2 3 0v2c0-2 3-2 3 0 1-1 3 0 3 2l-1 5-3 3h-6l-7-7c-1-2 1-4 3-2l2 2"/>',reset:'<path d="M4 11a8 8 0 111 6M4 4v7h7"/>',undo:'<path d="M9 4l-6 6 6 6M4 10h10q7 0 7 9"/>',bulb:'<path d="M8 15a7 7 0 118 0l-1 3H9zM10 21h4"/>',play:'<path fill="currentColor" d="m7 4 13 8-13 8z"/>',sound:'<path d="M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14"/>',mute:'<path d="M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6"/>'};
function icon(n){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+icons[n]+'</svg>'}
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
const bun='<g shape-rendering="crispEdges"><path fill="#344251" d="M6 2h6v3h2v7h3V4h2V1h6v3h1v9h-2v3h3v3h2v9h-3v3H8v-2H4v-3H2v-8h3v-4h3v-2H6z"/><path fill="#d5dbe1" d="M8 4h3v3h1v8h7V6h2V3h3v9h-2v5h3v3h2v6h-3v3H9v-2H6v-3H4v-5h3v-3h4v-3H9V9H8z"/><path fill="#fafbff" d="M7 18h5v-2h8v2h4v3h-2v5H10v-2H6v-4h1z"/><path fill="#ffa6b6" d="M9 5h2v6H9zm12 0h2v7h-2zM6 23h4v2H6zm16 0h4v2h-4z"/><path fill="#343b49" d="M10 19h3v4h-3zm9 0h3v4h-3zm-5 5h4v2h-4z"/></g>';
document.querySelectorAll('.rabbit').forEach(e=>e.innerHTML='<svg viewBox="0 0 32 32">'+bun+'</svg>');
let index=0, remaining=new Set(), moves=[], errors=0, won=false, started=false;
const driving=new Map(), waiting=new Set();
let best={}, unlocked=0;
try {
  best=JSON.parse(localStorage.nuotutuClearErrors||'{}')||{};
  const legacy=JSON.parse(localStorage.nuotutuScores||'{}')||{};
  unlocked=Math.max(0,...Object.keys({...legacy,...best}).map(i=>Number(i)+1).filter(Number.isFinite));
} catch {}
const tone=gameAudio.tone;
const names=['兔兔出发','巷口会车','转角停车场','午后小巷','胡萝卜集市','花园车站','街角巡游','月光车库','拥挤广场','兔镇总站'];
let lot;
const level=()=>lot,num=v=>String(v).padStart(2,'0');
const board=$('#board');
const road=createExitRoad($('.lot'),board,$('.exit-gate'),finishExit);
function place(el,x,y,w,h){
  const cw=100/level().cols,ch=100/level().rows;
  Object.assign(el.style,{left:x*cw+'%',top:y*ch+'%',width:w*cw+'%',height:h*ch+'%'});
}
function stats(){
  const rank=Puzzle.stars(errors);
  $('#remaining').textContent=num(remaining.size+road.count);$('#errors').textContent=num(errors);
  $('#stars').textContent='★'.repeat(rank)+'☆'.repeat(3-rank);
  $('#rating').textContent='零失误三星 · 1–2 次二星';
  $('#undo').disabled=!moves.length||driving.size>0||won;
  $('#hint').disabled=driving.size>0||!remaining.size||won;
  $('#start').hidden=started;
}
function render(){
  board.replaceChildren();
  for(const id of remaining){
    const car=level().cars[id],{label}=Puzzle.directions[car.dir];
    const el=document.createElement('button');
    el.className='car dir-'+car.dir;
    const family=vehicleFamily(car,id);
    el.dataset.id=id;el.setAttribute('aria-label',family.name+' '+(id+1)+'，朝'+label);
    const {width,height}=Puzzle.footprint(car);
    place(el,car.x,car.y,width,height);
    const sprite=document.createElement('img');
    sprite.src=carSprite(car,family);sprite.alt='';sprite.draggable=false;
    if(family===miniCar)sprite.style.transform='rotate('+miniRotation[car.dir]+'deg)';
    el.append(sprite);el.onclick=()=>attempt(id,el);
    board.append(el);
  }
  stats();
}
let zoom=1;
function setZoom(value,center=false){
  const view=$('.scene-view'),world=$('.world');
  const x=(view.scrollLeft+view.clientWidth/2)/(view.scrollWidth||1);
  const y=(view.scrollTop+view.clientHeight/2)/(view.scrollHeight||1);
  zoom=Math.max(1,Math.min(2.5,value));
  world.style.width='max('+zoom*100+'%, '+zoom*level().minWorld+'px)';
  view.scrollLeft=(center ? .5 : x)*view.scrollWidth-view.clientWidth/2;
  view.scrollTop=(center ? .5 : y)*view.scrollHeight-view.clientHeight/2;
  $('#zoomIn').disabled=zoom>=2.5;$('#zoomOut').disabled=zoom<=1;
}
$('#zoomIn').onclick=()=>setZoom(zoom+.5);
$('#zoomOut').onclick=()=>setZoom(zoom-.5);
$('#fit').onclick=()=>setZoom(1,true);
// Touch panning is native. Mouse dragging uses the same scroll container.
const cameraView=$('.scene-view');
let pan=null, suppressClick=false;
cameraView.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='mouse'||e.button!==0)return;
  suppressClick=false;
  pan={id:e.pointerId,x:e.clientX,y:e.clientY,left:cameraView.scrollLeft,top:cameraView.scrollTop};
});
cameraView.addEventListener('pointermove',e=>{
  if(!pan||pan.id!==e.pointerId)return;
  if(!(e.buttons&1)){pan=null;return;}
  const dx=e.clientX-pan.x,dy=e.clientY-pan.y;
  if(!suppressClick && Math.hypot(dx,dy)<6)return;
  if(!suppressClick){cameraView.setPointerCapture(e.pointerId);suppressClick=true;}
  cameraView.scrollLeft=pan.left-dx;cameraView.scrollTop=pan.top-dy;
});
for(const event of ['pointerup','pointercancel','lostpointercapture']){
  cameraView.addEventListener(event,()=>{pan=null});
}
cameraView.addEventListener('click',e=>{
  if(suppressClick&&e.detail){e.stopPropagation();suppressClick=false;}
},true);
function load(i,active=true){
  for(const motion of driving.values())clearTimeout(motion.timer);
  road.clear();driving.clear();waiting.clear();gameAudio.clearTraffic();index=i;started=active;won=false;
  lot={cols:LEVELS[i].cols,rows:LEVELS[i].rows,cars:LEVELS[i].cars.map(car=>({...car}))};
  remaining=new Set(level().cars.keys());moves=[];errors=0;
  $('#levelNo').textContent=$('#levelTitle').textContent=num(i+1);$('#name').textContent=names[i];
  $('#size').textContent=level().cols+' × '+level().rows;
  const widest=Math.max(...lot.cars.map(car=>car.breadth??1));
  const laneCells=widest+.25;
  const laneFraction=laneCells/(lot.cols+2*laneCells);
  const world=$('.world');
  world.style.setProperty('--lane-padding',77*laneFraction+'%');
  world.style.setProperty('--gate-width',100*laneFraction+'%');
  lot.minWorld=Math.ceil((lot.cols+2*laneCells)*32/.77);
  board.style.aspectRatio=lot.cols+' / '+lot.rows;setZoom(1,true);board.setAttribute('aria-label',$('#size').textContent+' 停车场');
  $('#tip').textContent='可连续点击多辆车发车。车辆沿环路行驶，从左上角闸机依次离场。';render();
}
function emitExhaust(el,dx,dy,cell){
  const exhaust=document.createElement('span');
  exhaust.className='exhaust';
  exhaust.setAttribute('aria-hidden','true');
  exhaust.style.left=(50-48*dx)+'%';
  exhaust.style.top=(50-48*dy)+'%';
  exhaust.style.fontSize=Math.max(6,cell*.29)+'px';
  for(let i=0;i<3;i++){
    const puff=document.createElement('i');
    const drift=(i-1)*.42;
    puff.style.setProperty('--smoke-x',(-dx*2.1+dy*drift)+'em');
    puff.style.setProperty('--smoke-y',(-dy*2.1-dx*drift)+'em');
    puff.style.animationDelay=(i*75)+'ms';
    exhaust.append(puff);
  }
  el.append(exhaust);
}

function showImpact(id,blockerId){
  const car=lot.cars[id];
  gameAudio.impact(id);
  const blocker=lot.cars[blockerId];
  const a=Puzzle.footprint(car), b=Puzzle.footprint(blocker);
  const {dx,dy}=Puzzle.directions[car.dir];
  const kick=Math.min(8,board.clientWidth/lot.cols*.13);
  for(const [carId,strength] of [[id,-1],[blockerId,.8]]){
    const body=board.querySelector('[data-id="'+carId+'"] img');
    body.style.setProperty('--kick-x',dx*kick*strength+'px');
    body.style.setProperty('--kick-y',dy*kick*strength+'px');
    body.style.setProperty('--rock',(dx||dy)*strength*3+'deg');
    body.classList.remove('impact-rock');
    void body.offsetWidth;
    body.classList.add('impact-rock');
  }
  // Centre the flash on the touching section of the two bumpers.
  const x=dx ? car.x+(dx>0?a.width:0)
    : (Math.max(car.x,blocker.x)+Math.min(car.x+a.width,blocker.x+b.width))/2;
  const y=dy ? car.y+(dy>0?a.height:0)
    : (Math.max(car.y,blocker.y)+Math.min(car.y+a.height,blocker.y+b.height))/2;
  const burst=document.createElement('span');
  burst.className='impact';burst.setAttribute('aria-hidden','true');
  place(burst,x-.42,y-.42,.84,.84);
  board.append(burst);
  burst.addEventListener('animationend',event=>{
    if(event.target===burst&&!event.pseudoElement)burst.remove();
  });
}

function sweptArea(car,distance){
  const {width,height}=Puzzle.footprint(car),{dx,dy}=Puzzle.directions[car.dir];
  const endX=car.x+dx*distance,endY=car.y+dy*distance;
  return {left:Math.min(car.x,endX),top:Math.min(car.y,endY),
    right:Math.max(car.x,endX)+width,bottom:Math.max(car.y,endY)+height};
}
function overlaps(a,b){
  return a.left<b.right && b.left<a.right && a.top<b.bottom && b.top<a.bottom;
}
function attempt(id,el){
  if(won||driving.has(id)||waiting.has(id)||!remaining.has(id))return;
  started=true;
  const car=level().cars[id],{dx,dy}=Puzzle.directions[car.dir];
  const {distance,exits,blockerId}=Puzzle.drive(level(),remaining,id);
  const area=sweptArea(car,distance);
  // Keep the blocker in place until impact, and reserve the entire swept footprint.
  for(const motion of driving.values()){
    if(motion.blockerId===id || driving.has(blockerId) || overlaps(area,motion.area)){
      waiting.add(id);el.classList.add('waiting');
      $('#tip').textContent='车辆已准备发车，正在等前车通过。';return;
    }
  }
  if(!exits)errors++;
  if(!distance){
    showImpact(id,blockerId);
    $('#tip').textContent='前车紧邻，暂时无法前进。';stats();return;
  }
  const motion={area,blockerId,timer:null};
  driving.set(id,motion);
  moves.push({id,x:car.x,y:car.y});stats();
  const duration=exits?500:Math.min(500,180+55*distance);
  const cell=dx?board.clientWidth/level().cols:board.clientHeight/level().rows;
  gameAudio.engine(duration,exits,id);
  emitExhaust(el,dx,dy,cell);
  const laneHalf=(dx?board.offsetLeft:board.offsetTop)/2;
  const travel=(exits ? distance-car.length*.5+laneHalf/cell : distance)*100/car.length;
  el.style.setProperty('--travel-x',dx*travel+'%');el.style.setProperty('--travel-y',dy*travel+'%');
  el.style.setProperty('--duration',duration+'ms');el.classList.add(exits?'driving-out':'stopping');
  function settle(){
    driving.delete(id);
    if(exits){
      remaining.delete(id);el.remove();
    }else{
      car.x+=dx*distance;car.y+=dy*distance;
      const size=Puzzle.footprint(car);
      el.classList.remove('stopping');
      el.style.transition='none';
      place(el,car.x,car.y,size.width,size.height);
      el.querySelector('.exhaust')?.remove();
      showImpact(id,blockerId);
    }
    $('#tip').textContent=exits?'车辆已汇入环路，将从左上角出口依次离场。':'车辆已停在前车后方。前车离开后，可以再次发车。';
    for(const next of [...waiting]){
      waiting.delete(next);
      const button=board.querySelector('[data-id="'+next+'"]');
      button.classList.remove('waiting');
      attempt(next,button);
    }
    stats();
  }
  motion.timer=setTimeout(()=>{
    if(exits)road.join(id,car,lot,settle);
    else settle();
  },duration);
}
function finishExit(){
  won=!remaining.size&&!road.count;
  stats();
  if(!won)return;
  best[index]=Math.min(best[index]??Infinity,errors);unlocked=Math.max(unlocked,index+1);
  try{localStorage.nuotutuClearErrors=JSON.stringify(best)}catch{}
  tone('win');victory();
}
$('#reset').onclick=()=>{tone();load(index)};
$('#start').onclick=()=>{tone();started=true;stats();board.scrollIntoView({block:'nearest',behavior:'smooth'})};
$('#undo').onclick=()=>{
  if(!moves.length||driving.size>0||won)return;
  tone();const {id,x,y}=moves.pop();road.recall(id);Object.assign(lot.cars[id],{x,y});remaining.add(id);render();$('#tip').textContent='上一辆兔兔车已返回，已记录的失误保留。';
};
$('#hint').onclick=()=>{
  if(driving.size||won)return;
  tone();const id=[...remaining].find(i=>Puzzle.canExit(level(),remaining,i));
  board.querySelector('.selected')?.classList.remove('selected');
  if(id===undefined){$('#tip').textContent='暂时没有可直接出库的车辆，可以撤销上一次移动。';return;}
  board.querySelector('[data-id="'+id+'"]').classList.add('selected');
  $('#tip').textContent='这辆车可以直接出库。';
};
function soundIcon(){
  const muted=gameAudio.muted;
  $('#sound').innerHTML='<i>'+icon(muted?'mute':'sound')+'</i>';
  $('#sound').setAttribute('aria-label',muted?'开启音效':'关闭音效');
}
$('#sound').onclick=()=>{gameAudio.setMuted(!gameAudio.muted);soundIcon();tone()};
$('#music').value=gameAudio.track;
$('#music').onchange=e=>gameAudio.setTrack(e.target.value);
const modal=$('#modal');function show(html,mandatory=false){$('#dialogBody').innerHTML=html;modal.oncancel=e=>{if(mandatory)e.preventDefault()};if(!modal.open)modal.showModal()}
function levels(){tone();show('<h2>关卡选择</h2><div class="levelgrid">'+LEVELS.map((l,i)=>{let open=i<=unlocked;return '<button data-level="'+i+'" '+(open?'':'disabled')+'>第 '+num(i+1)+' 关<small>'+(best[i]!=null?'★'.repeat(Puzzle.stars(best[i])):open?'已解锁':'已锁定')+'</small></button>'}).join('')+'</div><button class="modalbtn" id="back">返回</button>');$('#back').onclick=()=>{tone();modal.close();if(won)victory()};document.querySelectorAll('[data-level]').forEach(b=>b.onclick=()=>{tone();modal.close();load(+b.dataset.level)});if(won)modal.oncancel=e=>{e.preventDefault();victory()}}
$('#levels').onclick=levels;
function victory(){
  const last=index===LEVELS.length-1;
  show('<div class="wonstars">'+'★'.repeat(Puzzle.stars(errors))+'</div><h2>'+(last?'全部通关！':'停车场清空啦！')+'</h2><p>'+level().cars.length+' 辆兔兔车全部出库，本关失误 '+errors+' 次。</p><button id="again" class="modalbtn">再玩一次</button><button id="next" class="primary modalbtn">'+(last?'关卡选择':'下一关')+'</button>',true);
  $('#again').onclick=()=>{tone();modal.close();load(index)};
  $('#next').onclick=()=>{tone();modal.close();if(last)levels();else load(index+1)};
}
soundIcon();load(0,false);
