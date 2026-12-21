export type GameState = {
  time: number; x: number; z: number; heading: number; speed: number;
  carX: number; carZ: number; carHeading: number; carHeight: number; carVertical: number; carRoll: number; inVehicle: boolean;
  playerHeight: number; verticalSpeed: number; crouching: boolean;
  health: number; vehicleHealth: number; stormX: number; stormZ: number;
  intensity: number; wind: number; windX: number; windZ: number; distance: number;
};

export function createGame(): GameState {
  return {time:0,x:5,z:100,heading:0,speed:0,carX:5,carZ:100,carHeading:0,carHeight:0,carVertical:0,carRoll:0,inVehicle:true,playerHeight:0,verticalSpeed:0,crouching:false,health:100,vehicleHealth:100,stormX:-105,stormZ:-680,intensity:.7,wind:22,windX:0,windZ:0,distance:2.6};
}

// Distances are gameplay units, not a meteorological forecast.
export function windAt(x: number, z: number, stormX: number, stormZ: number, intensity: number) {
  const dx=x-stormX, dz=z-stormZ, radius=Math.max(25,Math.hypot(dx,dz));
  const force=Math.min(1, 130/radius)*intensity;
  return {x: -dz/radius*force-dx/radius*force*.28+0.08, z: dx/radius*force-dz/radius*force*.28-0.04, force};
}

export function interact(s: GameState): 'exit' | 'enter' | 'moving' | 'far' {
  if (s.inVehicle) {
    if (s.speed > 5 || s.carHeight > 1) return 'moving';
    s.inVehicle=false; s.speed=0; s.x=s.carX+Math.cos(s.carHeading)*12; s.z=s.carZ+Math.sin(s.carHeading)*12;
    return 'exit';
  }
  if (Math.hypot(s.x-s.carX,s.z-s.carZ)>24) return 'far';
  s.inVehicle=true; s.x=s.carX; s.z=s.carZ; s.heading=s.carHeading; s.playerHeight=0; s.verticalSpeed=0; s.crouching=false;
  return 'enter';
}

export function jump(s: GameState) { if (!s.inVehicle && s.playerHeight <= 0 && !s.crouching) s.verticalSpeed=14; }

export function stepGame(s: GameState, keys: Set<string>, dt: number) {
  dt=Math.max(0,Math.min(.05,dt)); s.time+=dt;
  s.stormX=-105+Math.sin(s.time*.025)*90+s.time*.7; s.stormZ=-680-s.time*1.5;
  s.intensity=.55+.35*(.5+.5*Math.sin(s.time*.018));
  const weather=windAt(s.x,s.z,s.stormX,s.stormZ,s.intensity);
  s.windX=weather.x; s.windZ=weather.z;
  s.wind=Math.round(16+weather.force*145);
  const forward=keys.has('w')||keys.has('arrowup'), back=keys.has('s')||keys.has('arrowdown');
  const steer=(keys.has('a')||keys.has('arrowleft')?1:0)-(keys.has('d')||keys.has('arrowright')?1:0);
  if (s.inVehicle) {
    s.speed=Math.max(0,Math.min(s.vehicleHealth>0?90:0,s.speed+(forward?23:back?-35:-5)*dt));
    s.heading+=steer*dt*Math.min(s.speed/32,1)*.7;
    s.x-=Math.sin(s.heading)*s.speed*dt; s.z-=Math.cos(s.heading)*s.speed*dt;
    s.x+=weather.x*dt*8; s.z+=weather.z*dt*8;
    s.carX=s.x; s.carZ=s.z; s.carHeading=s.heading;
    s.carVertical+=(Math.max(0,weather.force-.5)*90-10)*dt; s.carHeight=Math.max(0,s.carHeight+s.carVertical*dt);
    if (s.carHeight===0 && s.carVertical<0) s.carVertical=0;
    if (s.carHeight>0) s.carRoll+=weather.force*dt; else s.carRoll*=Math.max(0,1-dt*2);
    if (weather.force>.45) s.vehicleHealth=Math.max(0,s.vehicleHealth-(weather.force-.45)*7*dt);
    if (s.vehicleHealth<=0) s.health=Math.max(0,s.health-(weather.force)*2*dt);
  } else {
    s.crouching=keys.has('control');
    s.heading+=steer*dt*1.6;
    const move=(forward?1:0)-(back?1:0), pace=s.crouching?7:keys.has('shift')?25:14;
    s.x-=Math.sin(s.heading)*move*pace*dt; s.z-=Math.cos(s.heading)*move*pace*dt;
    const exposure=s.crouching?.35:1;
    s.x+=weather.x*dt*25*exposure; s.z+=weather.z*dt*25*exposure;
    s.verticalSpeed+=(Math.max(0,weather.force-.5)*110-20)*dt; s.playerHeight=Math.max(0,s.playerHeight+s.verticalSpeed*dt);
    if (s.playerHeight===0 && s.verticalSpeed<0) s.verticalSpeed=0;
    if (weather.force>.35) s.health=Math.max(0,s.health-(weather.force-.35)*4*dt*exposure);
  }
  s.x=Math.max(-800,Math.min(800,s.x)); s.z=Math.max(-4500,Math.min(4500,s.z));
  s.distance=Math.hypot(s.x-s.stormX,s.z-s.stormZ)/300;
}

// Persistent exposure progressively topples vulnerable roadside trees.
export function treeDamage(previous: number, force: number, dt: number) {
  return Math.min(1,previous+Math.max(0,force-.35)*dt*.32);
}
