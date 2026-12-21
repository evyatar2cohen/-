import type { Telemetry } from './StormScene';

type Settings = { paused: boolean; cameraMode: 'chase' | 'hood'; onTelemetry: (data: Telemetry) => void };
const rand = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };

// Projects a small three-dimensional world onto Canvas when WebGL is unavailable.
export function startCanvasFallback(container: HTMLDivElement, settings: { current: Settings }) {
  const canvas = document.createElement('canvas'); container.appendChild(canvas);
  const ctx = canvas.getContext('2d')!;
  let width = 0, height = 0, x = 5, z = 100, speed = 0, heading = 0, elapsed = 0, last = performance.now(), frame = 0, update = 0;
  const keys = new Set<string>();
  const down = (e: KeyboardEvent) => { if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)) e.preventDefault(); keys.add(e.key.toLowerCase()); };
  const up = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
  const blur = () => keys.clear();
  window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', blur);
  const resize = () => { width = container.clientWidth; height = container.clientHeight; canvas.width = width; canvas.height = height; };
  window.addEventListener('resize', resize); resize();
  const polygon = (points: number[][], color: string) => { ctx.fillStyle = color; ctx.beginPath(); points.forEach(([px, py], i) => i ? ctx.lineTo(px,py) : ctx.moveTo(px,py)); ctx.closePath(); ctx.fill(); };
  const draw = (now: number) => {
    frame = requestAnimationFrame(draw); const dt = Math.min((now-last)/1000,.05); last = now;
    if (!settings.current.paused) {
      elapsed += dt; const gas = keys.has('w') || keys.has('arrowup'), brake = keys.has('s') || keys.has('arrowdown');
      speed = Math.max(0, Math.min(90, speed + (gas ? 23 : brake ? -35 : -5) * dt));
      const steer = (keys.has('a') || keys.has('arrowleft') ? 1 : 0) - (keys.has('d') || keys.has('arrowright') ? 1 : 0);
      heading += steer * dt * Math.min(speed / 32,1) * .7; x -= Math.sin(heading)*speed*dt; z -= Math.cos(heading)*speed*dt;
      x = Math.max(-800,Math.min(800,x)); z = Math.max(-4500,Math.min(4500,z));
    }
    const stormX = -105 + Math.sin(elapsed*.025)*90, stormZ = -680-elapsed*1.5;
    const distance = Math.hypot(x-stormX,z-stormZ)/300;
    update += dt; if(update>.15) { update=0; settings.current.onTelemetry({speed:Math.round(speed),distance,wind:Math.round(18+Math.max(0,2.8-distance)*14+Math.sin(elapsed)*2),heading:Math.abs(heading)<.4?'N':heading>0?'NW':'NE',x,z,stormX,stormZ,time:elapsed}); }
    const horizon = height*.48, focal = height*1.15;
    const project = (wx:number, wy:number, wz:number) => {
      const dx=wx-x, dz=z-wz, side=dx*Math.cos(heading)+dz*Math.sin(heading), depth=dz*Math.cos(heading)-dx*Math.sin(heading);
      return {x:width/2+side*focal/Math.max(depth,1),y:horizon+(28-wy)*focal/Math.max(depth,1),depth};
    };
    const sky=ctx.createLinearGradient(0,0,0,horizon); sky.addColorStop(0,'#4b5554'); sky.addColorStop(.65,'#7b8580'); sky.addColorStop(1,'#b4ac94'); ctx.fillStyle=sky; ctx.fillRect(0,0,width,horizon);
    const ground=ctx.createLinearGradient(0,horizon,0,height); ground.addColorStop(0,'#777c63'); ground.addColorStop(1,'#4d503d'); ctx.fillStyle=ground; ctx.fillRect(0,horizon,width,height-horizon);
    // Distant layered storm cloud bank.
    const center=project(stormX,0,stormZ); const sx=center.x, base=center.y, scale=Math.max(.3,Math.min(3,focal/Math.max(center.depth,100)));
    for(let i=0;i<75;i++){const a=rand(i+2)*Math.PI*2, r=Math.sqrt(rand(i+300))*250*scale, cx=sx+Math.cos(a)*r, cy=base-190*scale+Math.sin(a)*r*.27, rx=(35+rand(i+20)*65)*scale, ry=rx*.28; ctx.fillStyle=['#48524f','#525c57','#5d6760','#3f4b49'][i%4];ctx.globalAlpha=.7;ctx.beginPath();ctx.ellipse(cx,cy,rx,ry,0,0,Math.PI*2);ctx.fill();} ctx.globalAlpha=1;
    // Funnel curves and narrows toward the ground, with circulating wisps.
    if(center.depth>0){for(let i=45;i>=0;i--){const h=i*4.8, wide=(8+Math.pow(i/45,1.3)*92)*scale, wobble=Math.sin(i*.7+elapsed*.9)*wide*.18;ctx.fillStyle=['#626a63','#72796f','#505a55','#7c8073'][i%4];ctx.globalAlpha=.7;ctx.beginPath();ctx.ellipse(sx+wobble,base-h*scale,wide,8*scale,0,0,Math.PI*2);ctx.fill();}for(let i=0;i<18;i++){const a=i*2.4+elapsed*.8,r=(10+rand(i+80)*35)*scale;ctx.fillStyle=i%2?'#716e61':'#5f6258';ctx.globalAlpha=.45;ctx.beginPath();ctx.ellipse(sx+Math.cos(a)*r,base-4*scale+Math.sin(a)*4*scale,(10+rand(i)*15)*scale,4*scale,0,0,Math.PI*2);ctx.fill();}ctx.globalAlpha=1;}
    // Perspective road and markings use the same world coordinates as the vehicle.
    const road=(left:number,right:number,near:number,far:number,color:string)=>{const a=project(left,.1,near),b=project(right,.1,near),c=project(right,.1,far),d=project(left,.1,far);if([a,b,c,d].every(p=>p.depth>1))polygon([[a.x,a.y],[b.x,b.y],[c.x,c.y],[d.x,d.y]],color);};
    const near=z-35,far=z-5000; road(-22,22,near,far,'#3d4441');road(-20,-19,near,far,'#c3c2ad');road(19,20,near,far,'#c3c2ad');
    for(let mark=Math.floor((z-40)/32)*32;mark>z-2500;mark-=32) road(-.4,.4,mark,mark-16,'#b6ab7c');
    for(let i=0;i<35;i++){const wz=Math.floor((z-60)/70)*70-i*70;for(const side of [-1,1]){const p=project(side*31,0,wz),top=project(side*31,17,wz);if(p.depth>10){ctx.strokeStyle='#4e4a3e';ctx.lineWidth=Math.max(1,3*focal/p.depth);ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(top.x,top.y);ctx.stroke();}const tx=side*(75+rand(i*7+side)*250),tree=project(tx,0,wz),crown=project(tx,15,wz);if(tree.depth>10){const s=focal/tree.depth;ctx.fillStyle='#4b503d';ctx.fillRect(tree.x-1*s,crown.y,2*s,15*s);ctx.fillStyle=['#4d5945','#59634b','#616a50'][i%3];ctx.beginPath();ctx.ellipse(crown.x,crown.y,10*s,12*s,0,0,Math.PI*2);ctx.fill();}}}
    if(settings.current.cameraMode==='chase'){
      const cx=width/2, cy=height*.77, s=Math.min(width/1000,height/700)*1.1;
      ctx.save();ctx.translate(cx,cy);ctx.scale(s,s);
      ctx.fillStyle='#252d2b';ctx.fillRect(-74,-10,148,30);ctx.fillRect(-72,22,25,30);ctx.fillRect(47,22,25,30);
      polygon([[-66,-10],[-55,-68],[-42,-86],[42,-86],[55,-68],[66,-10]],'#c5c8ba');
      polygon([[-49,-66],[-39,-79],[39,-79],[49,-66],[49,-35],[-49,-35]],'#596a68');
      ctx.fillStyle='#b9c0b3';ctx.fillRect(-65,-31,130,52);ctx.fillStyle='#303b38';ctx.fillRect(-61,18,122,9);ctx.fillStyle='#9d4133';ctx.fillRect(-60,-20,12,17);ctx.fillRect(48,-20,12,17);ctx.fillStyle='#e3dfc9';ctx.fillRect(-16,5,32,9);ctx.fillStyle='#303b38';ctx.fillRect(-43,-91,86,5);ctx.fillRect(22,-120,3,30);ctx.restore();
    }
  };
  frame=requestAnimationFrame(draw);
  return () => {cancelAnimationFrame(frame);window.removeEventListener('resize',resize);window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',blur);container.removeChild(canvas);};
}
