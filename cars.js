const pinkSedan={code:'05',name:'粉色轿车',folder:'pictures/05pink'};
const redSedan={code:'01',name:'红色轿车'};
const vehicleFamilies = [
  pinkSedan,
  {code:'02',name:'黄色轿车'},
  {code:'03',name:'蓝色厢式车'},
  {code:'04',name:'橙色铲车'}
];
const miniCar={code:'05-mini',name:'绿色 Mini Car'};
const miniRotation={U:0,R:90,D:180,L:270};

function vehicleFamily(car,id,levelNumber){
  if(car.length===1)return miniCar;
  const family=vehicleFamilies[id%vehicleFamilies.length];
  if(family===pinkSedan && levelNumber>=5 && id%16===0)return redSedan;
  return family;
}

function carSprite(car,family){
  if(family===miniCar)return 'pictures/game/05-mini.svg';
  return (family.folder || 'pictures/game')+'/'+family.code+'-'+car.dir+'.webp';
}
