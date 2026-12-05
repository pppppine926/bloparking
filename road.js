// Ring positions are measured in lot widths, from the exit backwards along the lane.
function createExitRoad(lot,board,gate,onLeave){
  const cars=new Map(), pending=[];
  let frame=0,lastTime=0,gateCar=null,gateDelay=0;
  function geometry(){
    const width=lot.clientWidth;
    const left=board.offsetLeft/width/2, top=board.offsetTop/width/2;
    const right=1-left, bottom=lot.clientHeight/width-top;
    return {left,top,right,bottom,w:right-left,h:bottom-top,
      boardWidth:board.clientWidth/width};
  }
  function entry(car,level){
    const g=geometry(),size=Puzzle.footprint(car);
    const x=(board.offsetLeft+board.clientLeft+(car.x+size.width/2)*board.clientWidth/level.cols)/lot.clientWidth;
    const y=(board.offsetTop+board.clientTop+(car.y+size.height/2)*board.clientHeight/level.rows)/lot.clientWidth;
    switch(car.dir){
      case 'U':return x-g.left;
      case 'R':return g.w+y-g.top;
      case 'D':return g.w+g.h+g.right-x;
      case 'L':return 2*g.w+g.h+g.bottom-y;
    }
  }
  function location(s,g){
    if(s<0)return [g.left,g.top+s,'U'];
    if(s<=g.w)return [g.left+s,g.top,'L'];
    if(s<=g.w+g.h)return [g.right,g.top+s-g.w,'U'];
    if(s<=2*g.w+g.h)return [g.right-(s-g.w-g.h),g.bottom,'R'];
    return [g.left,g.bottom-(s-2*g.w-g.h),'D'];
  }
  function draw(v,g){
    const [x,y,dir]=location(v.s,g);
    const tall=dir==='U'||dir==='D';
    const cell=g.boardWidth/v.cols*.96;
    const w=cell*(tall?v.breadth:v.length),h=cell*(tall?v.length:v.breadth);
    const aspect=lot.clientWidth/lot.clientHeight;
    Object.assign(v.el.style,{left:x*100+'%',top:y*100*aspect+'%',width:w*100+'%',height:h*100*aspect+'%'});
    if(dir!==v.dir){
      v.dir=dir;
      v.el.src=carSprite({dir},v.family);
      v.el.style.transform='translate(-50%,-50%) rotate('+(v.family===miniCar?miniRotation[dir]:0)+'deg)';
    }
  }
  function update(time){
    frame=0;
    const dt=Math.min(.05,(time-lastTime)/1000);lastTime=time;
    const g=geometry();
    gateDelay=Math.max(0,gateDelay-dt);
    const ordered=[...cars.values()].sort((a,b)=>a.s-b.s);
    const approach=g.w*.8;
    const queueSize=ordered.filter(v=>v.s<approach).length+pending.filter(v=>v.s<approach).length;
    const boost=1+Math.min(2,Math.max(0,queueSize-2)*.4);
    let frontRear=-Infinity;
    for(const v of ordered){
      const half=g.boardWidth/v.cols*v.length/2;
      const margin=g.boardWidth/v.cols*.18;
      const nearExit=Math.max(0,Math.min(1,1-v.s/approach));
      let next=v.s-.85*(1+(boost-1)*nearExit)*dt;
      if(v.id!==gateCar){
        if(v===ordered[0] && gateCar===null && gateDelay===0 && next<=half+margin){
          gateCar=v.id;gate.classList.add('open');gateDelay=.15/boost;
        }
        next=Math.max(next,half+margin);
      }else if(gateDelay>0)next=v.s;
      // s decreases as cars advance; the preceding car's rear is at s + half.
      v.s=Math.min(v.s,Math.max(next,frontRear+half+margin));
      if(v.s< -g.top-half-margin){
        cars.delete(v.id);v.el.remove();gateCar=null;gateDelay=.16/boost;gate.classList.remove('open');
        onLeave();
      }else{draw(v,g);frontRear=v.s+half}
    }
    for(const v of [...pending]){
      if(gateCar!==null && v.s<=cars.get(gateCar).s)continue;
      if([...cars.values()].some(other=>Math.abs(other.s-v.s)<g.boardWidth/v.cols*((other.length+v.length)/2+.18)))continue;
      pending.splice(pending.indexOf(v),1);cars.set(v.id,v);
      lot.append(v.el);draw(v,g);v.onMerge();
    }
    if(cars.size||pending.length)frame=requestAnimationFrame(update);
  }
  return {
    get count(){return cars.size},
    join(id,car,level,onMerge){
      const el=document.createElement('img');el.className='road-car';el.alt='';el.draggable=false;
      pending.push({id,s:entry(car,level),family:vehicleFamily(car,id),length:car.length,breadth:car.breadth??1,cols:level.cols,el,onMerge});
      if(!frame){lastTime=performance.now();frame=requestAnimationFrame(update)}
    },
    recall(id){
      const v=cars.get(id);
      if(!v)return;
      v.el.remove();cars.delete(id);
      if(gateCar===id){gateCar=null;gateDelay=.16;gate.classList.remove('open')}
    },
    clear(){
      cancelAnimationFrame(frame);frame=0;
      for(const v of cars.values())v.el.remove();
      cars.clear();pending.length=0;gateCar=null;gateDelay=0;gate.classList.remove('open');
    }
  };
}
