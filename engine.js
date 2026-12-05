// Vehicles use the top-left occupied cell as their origin.
(function(root){
  const directions = {
    R: {dx:1, dy:0, label:'右', arrow:'→'},
    L: {dx:-1, dy:0, label:'左', arrow:'←'},
    U: {dx:0, dy:-1, label:'上', arrow:'↑'},
    D: {dx:0, dy:1, label:'下', arrow:'↓'}
  };
  function footprint(car) {
    const breadth=car.breadth??1;
    return directions[car.dir].dx ? {width:car.length,height:breadth} : {width:breadth,height:car.length};
  }
  function drive(level, remaining, id) {
    const vehicle=level.cars[id], {dx,dy}=directions[vehicle.dir];
    const {width,height}=footprint(vehicle);
    const left=vehicle.x, top=vehicle.y, right=left+width-1, bottom=top+height-1;
    let gap=Infinity, blockerId;
    for(const other of remaining){
      if(other===id)continue;
      const car=level.cars[other], size=footprint(car);
      const otherRight=car.x+size.width-1, otherBottom=car.y+size.height-1;
      let distance;
      if(dx && top<=otherBottom && bottom>=car.y){
        distance=dx>0 ? car.x-right-1 : left-otherRight-1;
      }
      if(dy && left<=otherRight && right>=car.x){
        distance=dy>0 ? car.y-bottom-1 : top-otherBottom-1;
      }
      if(distance>=0 && distance<gap){gap=distance;blockerId=other;}
    }
    if(Number.isFinite(gap))return {exits:false,distance:gap,blockerId};
    const distance=dx>0?level.cols-left:dx<0?right+1:dy>0?level.rows-top:bottom+1;
    return {exits:true,distance};
  }
  function canExit(level,remaining,id){return remaining.has(id)&&drive(level,remaining,id).exits}
  function stars(errors){return errors===0?3:errors<=2?2:1}
  root.Puzzle={directions,footprint,drive,canExit,stars};
})(typeof window==='undefined'?globalThis:window);
