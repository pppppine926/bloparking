const $=s=>document.querySelector(s);
const icons={settings:'<path d="M9 3h6l.7 2.7 2.5 1 2.3 1.2-1.1 3 .1 2.2 1 2.8-2.6 1.5-2.1.8-.8 2.8H9l-.8-2.8-2.1-.8L3.5 16l1-2.8v-2.4l-1-2.7L6 6.6l2.3-.9z"/><circle cx="12" cy="12" r="3"/>',grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',flag:'<path d="M4 21V3h15v12H4"/><path fill="currentColor" stroke="none" d="M5 4h4v4H5zm8 0h4v4h-4zM9 8h4v4H9z"/>',chart:'<path d="M3 20h18M5 16v-5h3v5zm6 0V6h3v10zm6 0V3h3v13z"/>',hand:'<path d="M8 12V5a2 2 0 014 0v6-2c0-2 3-2 3 0v2c0-2 3-2 3 0 1-1 3 0 3 2l-1 5-3 3h-6l-7-7c-1-2 1-4 3-2l2 2"/>',reset:'<path d="M4 11a8 8 0 111 6M4 4v7h7"/>',refresh:'<path d="M3 10a9 9 0 0115-5l3 3m0-5v5h-5M21 14a9 9 0 01-15 5l-3-3m0 5v-5h5"/>',bulb:'<path d="M8 15a7 7 0 118 0l-1 3H9zM10 21h4"/>',play:'<path fill="currentColor" d="m7 4 13 8-13 8z"/>',sound:'<path d="M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14"/>',mute:'<path d="M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6"/>'};
function icon(n){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+icons[n]+'</svg>'}
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
let index=0, remaining=new Set(), errors=0, won=false;
const driving=new Map(), waiting=new Set();
let refreshQueued=false;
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
const bunnyIcons='<i aria-hidden="true"></i>'.repeat(3);
$('#stars').innerHTML=bunnyIcons;
function ratingMarkup(rank){
  return '<span class="bunny-rating" role="img" aria-label="'+rank+' 星" data-rank="'+rank+'">'+bunnyIcons+'</span>';
}
function stats(){
  const rank=Puzzle.stars(errors);
  $('#remaining').textContent=num(remaining.size+road.count);
  $('#stars').dataset.rank=rank;
  $('#stars').setAttribute('aria-label','预计 '+rank+' 星，零失误三星，1 至 2 次失误二星');
  $('#refresh').disabled=!remaining.size||refreshQueued||won;
  $('#refreshLabel').textContent=refreshQueued?'待刷新':'刷新';
  $('#hint').disabled=driving.size>0||!remaining.size||won;
}
function render(){
  board.replaceChildren();
  for(const id of remaining){
    const car=level().cars[id],{label}=Puzzle.directions[car.dir];
    const el=document.createElement('button');
    el.className='car dir-'+car.dir;
    const family=car.family;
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
function clearRound(){

  for(const motion of driving.values())clearTimeout(motion.timer);
  refreshQueued=false;road.clear();driving.clear();waiting.clear();gameAudio.clearTraffic();
}
function load(i){
  clearRound();index=i;won=false;
  $('#home').hidden=true;$('#play').hidden=false;$('#playStats').hidden=false;$('.stage-title').hidden=false;
  lot={cols:LEVELS[i].cols,rows:LEVELS[i].rows,cars:LEVELS[i].cars.map((car,id)=>({...car,family:vehicleFamily(car,id,i+1)}))};
  remaining=new Set(level().cars.keys());errors=0;
  $('#levelTitle').textContent=num(i+1);$('#name').textContent=names[i];
  const widest=Math.max(...lot.cars.map(car=>car.breadth??1));
  const laneCells=widest+.25;
  const laneFraction=laneCells/(lot.cols+2*laneCells);
  const world=$('.world');
  world.style.setProperty('--lane-padding',77*laneFraction+'%');
  world.style.setProperty('--gate-width',100*laneFraction+'%');
  lot.minWorld=Math.ceil((lot.cols+2*laneCells)*32/.77);
  board.style.aspectRatio=lot.cols+' / '+lot.rows;setZoom(1,true);board.setAttribute('aria-label',lot.cols+' × '+lot.rows+' 停车场');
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
  stats();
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
    if(refreshQueued&&!driving.size&&!waiting.size){
      refreshQueued=false;
      if(remaining.size)refreshCars();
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
function refreshCars(){
  const flipped=Puzzle.refreshPlan(lot,remaining);
  for(const id of flipped)lot.cars[id].dir=Puzzle.opposite[lot.cars[id].dir];
  render();
  for(const id of flipped){
    const button=board.querySelector('[data-id="'+id+'"]');
    button.classList.add('refreshed');
    const badge=document.createElement('span');
    badge.className='turn-badge';badge.textContent=Puzzle.directions[lot.cars[id].dir].arrow;
    badge.setAttribute('aria-hidden','true');button.append(badge);
  }
  const ready=flipped.find(id=>Puzzle.canExit(lot,remaining,id))??
    [...remaining].find(id=>Puzzle.canExit(lot,remaining,id));
  if(ready!==undefined)board.querySelector('[data-id="'+ready+'"]').classList.add('selected');
  $('#tip').textContent='已调头 '+flipped.length+' 辆车。'+(ready!==undefined?'蓝框车辆现在可以直接出库。':'点击提示查看下一步。');
}
$('#refresh').onclick=()=>{
  if(won||!remaining.size||refreshQueued)return;
  tone();
  if(driving.size||waiting.size){
    refreshQueued=true;stats();
    $('#tip').textContent='已收到刷新，当前车辆就位后自动调头。';
    return;
  }
  refreshCars();
};
$('#hint').onclick=()=>{
  if(driving.size||won)return;
  tone();const id=[...remaining].find(i=>Puzzle.canExit(level(),remaining,i));
  board.querySelector('.selected')?.classList.remove('selected');
  if(id===undefined){$('#tip').textContent='暂时没有可直接出库的车辆，可点击刷新调整车辆方向。';return;}
  board.querySelector('[data-id="'+id+'"]').classList.add('selected');
  $('#tip').textContent='这辆车可以直接出库。';
};
function soundIcon(){
  const on=!gameAudio.muted;
  $('#sound').textContent=on?'开启':'关闭';
  $('#sound').setAttribute('aria-checked',String(on));
}
$('#sound').onclick=()=>{gameAudio.setMuted(!gameAudio.muted);soundIcon();tone()};
$('#music').value=gameAudio.track;
$('#music').onchange=e=>gameAudio.setTrack(e.target.value);
$('#settings').onclick=()=>{tone();$('#preferences').showModal()};
$('#closeSettings').onclick=()=>{tone();$('#preferences').close()};

const modal=$('#modal');
function home(){
  clearRound();
  $('#play').hidden=true;$('#playStats').hidden=true;$('.stage-title').hidden=true;$('#home').hidden=false;
  const complete=Object.keys(best).length;
  $('#progress').textContent=complete+' / '+LEVELS.length+' 已通关';
  $('#start').textContent=complete===LEVELS.length?'重玩第一关':unlocked?'继续闯关 · 第 '+num(Math.min(unlocked+1,LEVELS.length))+' 关':'开始闯关';
  $('#levelList').innerHTML=LEVELS.map((l,i)=>{
    const open=i<=unlocked,done=best[i]!=null,rank=done?Puzzle.stars(best[i]):0;
    const status=done?ratingMarkup(rank):open?'可挑战':'未解锁';
    return '<button class="map-tile" '+(open?'':'disabled')+' data-level="'+i+'"><b>'+num(i+1)+'</b><span>'+names[i]+'</span><small>'+l.cols+' × '+l.rows+'</small><small class="'+(done?'earned':'')+'">'+status+'</small></button>';
  }).join('');
}
$('#levelList').onclick=e=>{
  const tile=e.target.closest('[data-level]');
  if(tile&&!tile.disabled){tone();load(Number(tile.dataset.level))}
};
$('#start').onclick=()=>{tone();load(Object.keys(best).length===LEVELS.length?0:Math.min(unlocked,LEVELS.length-1))};
function victory(){
  if($('#preferences').open)$('#preferences').close();
  const last=index===LEVELS.length-1,rank=Puzzle.stars(errors);
  $('#dialogBody').innerHTML='<div class="wonstars">'+ratingMarkup(rank)+'</div><h2 id="resultTitle">'+(last?'全部通关！':'停车场清空啦！')+'</h2><p>第 '+num(index+1)+' 关 · '+lot.cars.length+' 辆已离场 · '+errors+' 次失误</p><button class="main-btn" id="next">'+(last?'返回首页':'下一关')+'</button><div class="result-options"><button id="again">再玩一次</button>'+(last?'':'<button id="returnHome">返回首页</button>')+'</div>';
  modal.oncancel=e=>e.preventDefault();modal.showModal();
  $('#again').onclick=()=>{tone();modal.close();load(index)};
  $('#next').onclick=()=>{tone();modal.close();if(last)home();else load(index+1)};
  if(!last)$('#returnHome').onclick=()=>{tone();modal.close();home()};
}
soundIcon();home();
