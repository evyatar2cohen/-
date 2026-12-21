import type { Telemetry } from './StormScene';
import { createGame, interact, jump, stepGame, treeDamage, windAt } from './simulation';

type Settings = { paused: boolean; cameraMode: 'chase' | 'hood'; onTelemetry: (data: Telemetry) => void; onAction: (message: string) => void };
const rand = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };

// Projects a small three-dimensional world onto Canvas when WebGL is unavailable.
export function startCanvasFallback(container: HTMLDivElement, settings: { current: Settings }) {
  const canvas = document.createElement('canvas'); container.appendChild(canvas);
  const ctx = canvas.getContext('2d')!;
  let width = 0, height = 0, last = performance.now(), frame = 0, update = 0;
  const game=createGame();
  const keys = new Set<string>();
  const treeDamageById = new Map<string,number>();
  const down = (e: KeyboardEvent) => {
    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)) e.preventDefault();
    const key=e.key.toLowerCase(); keys.add(key);
    if (!e.repeat && !settings.current.paused && key==='e') { const result=interact(game); settings.current.onAction(result==='moving'?'Stop the vehicle before exiting.':result==='far'?'Move closer to the vehicle.':result==='exit'?'On foot. Press E near the vehicle to enter.':'Back in the vehicle.'); }
    if (!e.repeat && !settings.current.paused && key===' ') jump(game);
  };
  const up = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
  const blur = () => keys.clear();
  window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', blur);
  const resize = () => { width = container.clientWidth; height = container.clientHeight; canvas.width = width; canvas.height = height; };
  window.addEventListener('resize', resize); resize();
  const polygon = (points: number[][], color: string) => { ctx.fillStyle = color; ctx.beginPath(); points.forEach(([px, py], i) => i ? ctx.lineTo(px,py) : ctx.moveTo(px,py)); ctx.closePath(); ctx.fill(); };
  const draw = (now: number) => {
    frame = requestAnimationFrame(draw); const dt = Math.min((now-last)/1000,.05); last = now;
    if (!settings.current.paused) stepGame(game,keys,dt);
    const {x,z,heading,speed,time:elapsed,stormX,stormZ,distance}=game;
    update += dt; if(update>.15) { update=0; settings.current.onTelemetry({speed:Math.round(speed),distance,wind:game.wind,heading:Math.abs(heading)<.4?'N':heading>0?'NW':'NE',x,z,stormX,stormZ,time:elapsed,inVehicle:game.inVehicle,health:Math.round(game.health),vehicleHealth:Math.round(game.vehicleHealth),crouching:game.crouching,height:game.playerHeight,intensity:game.intensity}); }
    const horizon = height*.48, focal = height*1.15;
    const cameraBack = !game.inVehicle && settings.current.cameraMode==='chase' ? 35 : 0;
    const cameraX=x+Math.sin(heading)*cameraBack, cameraZ=z+Math.cos(heading)*cameraBack;
    const project = (wx:number, wy:number, wz:number) => {
      const dx=wx-cameraX, dz=cameraZ-wz, side=dx*Math.cos(heading)+dz*Math.sin(heading), depth=dz*Math.cos(heading)-dx*Math.sin(heading);
      return {x:width/2+side*focal/Math.max(depth,1),y:horizon+((game.inVehicle?28:15)-wy)*focal/Math.max(depth,1),depth};
    };
    const sky=ctx.createLinearGradient(0,0,0,horizon); sky.addColorStop(0,'#4b5554'); sky.addColorStop(.65,'#7b8580'); sky.addColorStop(1,'#b4ac94'); ctx.fillStyle=sky; ctx.fillRect(0,0,width,horizon);
    const ground=ctx.createLinearGradient(0,horizon,0,height); ground.addColorStop(0,'#777c63'); ground.addColorStop(1,'#4d503d'); ctx.fillStyle=ground; ctx.fillRect(0,horizon,width,height-horizon);
    // Distant layered storm cloud bank.
    const center=project(stormX,0,stormZ); const sx=center.x, base=center.y, scale=Math.max(.3,Math.min(3,focal/Math.max(center.depth,100)));
    for(let i=0;i<75;i++){const a=rand(i+2)*Math.PI*2, r=Math.sqrt(rand(i+300))*250*scale, cx=sx+Math.cos(a)*r, cy=base-190*scale+Math.sin(a)*r*.27, rx=(35+rand(i+20)*65)*scale, ry=rx*.28; ctx.fillStyle=['#48524f','#525c57','#5d6760','#3f4b49'][i%4];ctx.globalAlpha=.7;ctx.beginPath();ctx.ellipse(cx,cy,rx,ry,0,0,Math.PI*2);ctx.fill();} ctx.globalAlpha=1;
    // Soft rotating condensation particles replace the former solid funnel rings.
    if(center.depth>0){
      for(let i=0;i<330;i++){
        const h=rand(i+16)*220, wide=(8+Math.pow(h/220,1.3)*95)*scale, a=rand(i+70)*Math.PI*2+elapsed*(.8+(1-h/220)*1.4);
        const cx=sx+Math.cos(a)*wide*Math.sqrt(rand(i+500)), cy=base-h*scale+Math.sin(a)*wide*.12;
        const size=(6+rand(i+100)*10)*scale; const glow=ctx.createRadialGradient(cx,cy,0,cx,cy,Math.max(.1,size));
        glow.addColorStop(0,'rgba(191,197,179,.19)');glow.addColorStop(1,'rgba(126,137,124,0)');ctx.fillStyle=glow;ctx.fillRect(cx-size,cy-size,size*2,size*2);
      }
    }
    // Perspective road and markings use the same world coordinates as the vehicle.
    const road=(left:number,right:number,near:number,far:number,color:string)=>{const a=project(left,.1,near),b=project(right,.1,near),c=project(right,.1,far),d=project(left,.1,far);if([a,b,c,d].every(p=>p.depth>1))polygon([[a.x,a.y],[b.x,b.y],[c.x,c.y],[d.x,d.y]],color);};
    const near=z-35,far=z-5000; road(-22,22,near,far,'#3d4441');road(-20,-19,near,far,'#c3c2ad');road(19,20,near,far,'#c3c2ad');
    for(let mark=Math.floor((z-40)/32)*32;mark>z-2500;mark-=32) road(-.4,.4,mark,mark-16,'#b6ab7c');
    for(let i=0;i<35;i++){const wz=Math.floor((z-60)/70)*70-i*70;for(const side of [-1,1]){const p=project(side*31,0,wz),top=project(side*31,17,wz);if(p.depth>10){ctx.strokeStyle='#4e4a3e';ctx.lineWidth=Math.max(1,3*focal/p.depth);ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(top.x,top.y);ctx.stroke();}const index=Math.round(wz/70), tx=side*(75+rand(index*7+side)*250), tree=project(tx,0,wz), key=`${index}:${side}`, force=windAt(tx,wz,stormX,stormZ,game.intensity).force, damage=settings.current.paused?(treeDamageById.get(key)||0):treeDamage(treeDamageById.get(key)||0,force,dt); treeDamageById.set(key,damage); const crown=project(tx+damage*17,15*(1-damage),wz);if(tree.depth>10){const s=focal/tree.depth;ctx.strokeStyle='#4b503d';ctx.lineWidth=Math.max(1,2*s);ctx.beginPath();ctx.moveTo(tree.x,tree.y);ctx.lineTo(crown.x,crown.y);ctx.stroke();ctx.fillStyle=['#4d5945','#59634b','#616a50'][i%3];ctx.beginPath();ctx.ellipse(crown.x,crown.y,10*s,12*s,0,0,Math.PI*2);ctx.fill();}}}
    if(settings.current.cameraMode==='chase' && game.inVehicle){
      const cx=width/2, cy=height*.77-game.carHeight*2, s=Math.min(width/1000,height/700)*1.1;
      ctx.save();ctx.translate(cx,cy);ctx.rotate(game.carRoll);ctx.scale(s,s);
      ctx.fillStyle='#252d2b';ctx.fillRect(-74,-10,148,30);ctx.fillRect(-72,22,25,30);ctx.fillRect(47,22,25,30);
      polygon([[-66,-10],[-55,-68],[-42,-86],[42,-86],[55,-68],[66,-10]],'#c5c8ba');
      polygon([[-49,-66],[-39,-79],[39,-79],[49,-66],[49,-35],[-49,-35]],'#596a68');
      ctx.fillStyle='#b9c0b3';ctx.fillRect(-65,-31,130,52);ctx.fillStyle='#303b38';ctx.fillRect(-61,18,122,9);ctx.fillStyle='#9d4133';ctx.fillRect(-60,-20,12,17);ctx.fillRect(48,-20,12,17);ctx.fillStyle='#e3dfc9';ctx.fillRect(-16,5,32,9);ctx.fillStyle='#303b38';ctx.fillRect(-43,-91,86,5);ctx.fillRect(22,-120,3,30);ctx.restore();
    }
    if(!game.inVehicle){
      const car=project(game.carX,0,game.carZ);
      if(car.depth>5){
        const size=Math.min(2.5,focal/car.depth*12/130); ctx.save();ctx.translate(car.x,car.y);ctx.scale(size,size);
        ctx.fillStyle='#252d2b';ctx.fillRect(-74,-32,148,30);ctx.fillRect(-72,-4,25,30);ctx.fillRect(47,-4,25,30);
        polygon([[-66,-32],[-55,-90],[-42,-108],[42,-108],[55,-90],[66,-32]],'#c5c8ba');
        polygon([[-49,-88],[-39,-101],[39,-101],[49,-88],[49,-57],[-49,-57]],'#596a68');
        ctx.fillStyle='#b9c0b3';ctx.fillRect(-65,-53,130,52);ctx.fillStyle='#9d4133';ctx.fillRect(-60,-42,12,17);ctx.fillRect(48,-42,12,17);ctx.restore();
      }
    }
    if(!game.inVehicle && settings.current.cameraMode==='chase'){
      const cx=width/2, cy=height*.76-game.playerHeight*2, sc=Math.min(width/1000,height/700)*1.1;
      ctx.save();ctx.translate(cx,cy);ctx.scale(sc,sc*(game.crouching?.65:1));
      ctx.fillStyle='#353c35';ctx.fillRect(-11,5,9,35);ctx.fillRect(2,5,9,35);ctx.fillStyle='#886b50';ctx.fillRect(-16,-33,32,42);ctx.fillStyle='#bda189';ctx.beginPath();ctx.arc(0,-44,11,0,Math.PI*2);ctx.fill();ctx.restore();
    }

  };
  frame=requestAnimationFrame(draw);
  return () => {cancelAnimationFrame(frame);window.removeEventListener('resize',resize);window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',blur);container.removeChild(canvas);};
}
