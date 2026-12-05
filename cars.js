const vehicleFamilies = [
  {code:'01',name:'红色轿车'},
  {code:'02',name:'黄色轿车'},
  {code:'03',name:'蓝色厢式车'},
  {code:'04',name:'橙色铲车'}
];
const miniCar={code:'05',name:'绿色 Mini Car'};
const miniRotation={U:0,R:90,D:180,L:270};

function vehicleFamily(car,id){
  return car.length===1 ? miniCar : vehicleFamilies[id%vehicleFamilies.length];
}

function carSprite(car,family){
  if(family===miniCar)return 'pictures/game/05-mini.svg';
  return 'pictures/game/'+family.code+'-'+car.dir+'.webp';
}
