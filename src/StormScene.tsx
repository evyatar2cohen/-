import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { startCanvasFallback } from './CanvasFallback';
import { createGame, interact, jump, stepGame, treeDamage, windAt } from './simulation';

export type Telemetry = { speed: number; distance: number; wind: number; heading: string; x: number; z: number; stormX: number; stormZ: number; time: number; inVehicle: boolean; health: number; vehicleHealth: number; crouching: boolean; height: number; intensity: number };
type Props = { paused: boolean; cameraMode: 'chase' | 'hood'; onTelemetry: (data: Telemetry) => void; onAction: (message: string) => void };

const rand = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };

export default function StormScene({ paused, cameraMode, onTelemetry, onAction }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const state = useRef({ paused, cameraMode, onTelemetry, onAction });
  state.current = { paused, cameraMode, onTelemetry, onAction };

  useEffect(() => {
    if (!host.current) return;
    const container = host.current;
    const probe = document.createElement('canvas');
    if (!probe.getContext('webgl2')) return startCanvasFallback(container, state);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x777f7d);
    scene.fog = new THREE.FogExp2(0x777e79, 0.00072);
    const camera = new THREE.PerspectiveCamera(51, 1, 0.5, 5000);
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);
    const hemi = new THREE.HemisphereLight(0xc8d8dc, 0x514a38, 2.1); scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xf4c68f, 2.2); sun.position.set(-300, 240, -700); scene.add(sun);

    const mat = (color: number, roughness = 1) => new THREE.MeshStandardMaterial({ color, roughness });
    const box = (w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = scene) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material); m.position.set(x, y, z); parent.add(m); return m;
    };
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(10000, 12000), mat(0x696e51)); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.3; scene.add(ground);
    // Large fields and an uninterrupted stretch of two-lane highway.
    const fieldMats = [mat(0x68694d), mat(0x7b7957), mat(0x646d4b), mat(0x777353), mat(0x62674c)];
    for (let z = -5000, i = 0; z < 5000; z += 260, i++) {
      for (const side of [-1, 1]) {
        box(850, 0.08, 250, fieldMats[(i + (side + 1) * 2) % fieldMats.length], side * 445, -0.16, z);
        for (let line = 0; line < 7; line++) box(1.2, 0.04, 240, mat(0x777957), side * (70 + line * 50), -0.08, z);
      }
    }
    const asphalt = mat(0x383d3d); box(42, 0.25, 11000, asphalt, 0, 0, 0);
    box(1.2, 0.3, 11000, mat(0xbdb8a3), -19, 0.12, 0); box(1.2, 0.3, 11000, mat(0xbdb8a3), 19, 0.12, 0);
    for (let z = -5500; z < 5500; z += 32) box(0.65, 0.3, 17, mat(0xb8aa74), 0, 0.13, z);
    // Roadside poles, fences and clusters of trees give the landscape depth.
    const trees: {mesh: THREE.Group; damage: number}[] = [];
    const wood = mat(0x50483b), leaves = [mat(0x414c3b), mat(0x525c42), mat(0x60654b)];
    for (let i = 0; i < 150; i++) {
      const z = -5000 + i * 70;
      for (const side of [-1, 1]) {
        box(0.7, 17, 0.7, wood, side * 31, 8.5, z);
        box(8, 0.5, 0.5, wood, side * 31, 15, z);
        if (i % 2 === 0) {
          const x = side * (75 + rand(i * 7 + side) * 300);
          const tree = new THREE.Group(); tree.position.set(x, 0, z + rand(i + side) * 40); scene.add(tree); trees.push({mesh:tree,damage:0});
          box(2, 12, 2, wood, 0, 6, 0, tree);
          const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(8 + rand(i) * 5, 1), leaves[i % 3]); crown.position.y = 17; crown.scale.set(1, 1.1, 0.8); tree.add(crown);
        }
      }
    }
    // A few low farm buildings on the horizon.
    for (let i = 0; i < 10; i++) {
      const side = i % 2 ? 1 : -1, z = -300 - i * 500, x = side * (170 + rand(i + 3) * 180);
      box(40, 20, 28, mat(i % 2 ? 0x8c7b65 : 0x806054), x, 10, z);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(31, 12, 4), mat(0x514c46)); roof.rotation.y = Math.PI / 4; roof.position.set(x, 26, z); scene.add(roof);
    }
    const truck = new THREE.Group(); scene.add(truck);
    const body = mat(0xd4d4c8, 0.7), dark = mat(0x252e30, 0.65), glass = new THREE.MeshStandardMaterial({color:0x485858, roughness:0.3, metalness:0.15});
    box(12, 4, 24, body, 0, 4.5, 0, truck); box(11.6, 5, 11, body, 0, 8.5, -2, truck);
    box(11.7, 3.3, 0.2, glass, 0, 9, 3.55, truck); box(11.7, 3.3, 0.2, glass, 0, 9, -7.55, truck);
    box(0.2, 3, 8, glass, -5.9, 9, -2, truck); box(0.2, 3, 8, glass, 5.9, 9, -2, truck);
    box(12.2, 1, 1, dark, 0, 3, 12.1, truck); box(12.2, 1, 1, dark, 0, 3, -12.1, truck);
    box(2, 1.3, 0.3, mat(0xa52e20), -4.4, 5, 12.2, truck); box(2, 1.3, 0.3, mat(0xa52e20), 4.4, 5, 12.2, truck);
    box(8, 0.4, 8, dark, 0, 11.2, -2, truck); box(0.3, 8, 0.3, dark, 3, 15, -3, truck);
    const wheelGeo = new THREE.CylinderGeometry(2.4, 2.4, 1.5, 16); wheelGeo.rotateZ(Math.PI / 2);
    for (const x of [-6, 6]) for (const z of [-7, 7]) { const w = new THREE.Mesh(wheelGeo, dark); w.position.set(x, 2.5, z); truck.add(w); }

    const storm = new THREE.Group(); scene.add(storm);
    const cloudMats = [0x424b4b,0x505a59,0x616b68,0x384341].map(c => new THREE.MeshStandardMaterial({color:c, roughness:1, transparent:true, opacity:0.93}));
    const cloudGeo = new THREE.SphereGeometry(1, 12, 8);
    for (let i = 0; i < 105; i++) {
      const a = rand(i + 2) * Math.PI * 2, radius = Math.sqrt(rand(i + 300)) * 420;
      const cloud = new THREE.Mesh(cloudGeo, cloudMats[i % 4]);
      cloud.position.set(Math.cos(a) * radius, 225 + rand(i + 55) * 100 - radius * .08, Math.sin(a) * radius * .63);
      const size = 45 + rand(i + 20) * 85; cloud.scale.set(size * 1.5, size * .42, size); storm.add(cloud);
    }
    // Transparent billboards form a circulating cloud of condensation and dust.
    const puffCanvas = document.createElement('canvas'); puffCanvas.width = puffCanvas.height = 64;
    const puffCtx = puffCanvas.getContext('2d')!; const gradient = puffCtx.createRadialGradient(32,32,2,32,32,32);
    gradient.addColorStop(0,'rgba(215,220,207,.55)'); gradient.addColorStop(.45,'rgba(153,162,151,.25)'); gradient.addColorStop(1,'rgba(110,120,112,0)');
    puffCtx.fillStyle=gradient; puffCtx.fillRect(0,0,64,64);
    const puffTexture=new THREE.CanvasTexture(puffCanvas);
    const funnelGeo=new THREE.BufferGeometry(), funnelPositions=new Float32Array(2200*3);
    funnelGeo.setAttribute('position',new THREE.BufferAttribute(funnelPositions,3));
    const funnel=new THREE.Points(funnelGeo,new THREE.PointsMaterial({map:puffTexture,color:0xb9c0b2,size:22,transparent:true,opacity:.52,depthWrite:false})); storm.add(funnel);
    const person = new THREE.Group(); scene.add(person);
    box(4,8,2.5,mat(0x8f6e4f),0,9,0,person); box(2,6,2,mat(0x313a36),-1,2,0,person); box(2,6,2,mat(0x313a36),1,2,0,person);
    const head=new THREE.Mesh(new THREE.SphereGeometry(2,12,8),mat(0xb69c80)); head.position.set(0,15,0); person.add(head);
    // Rain is localized around the storm and moves with it.
    const rainGeo = new THREE.BufferGeometry(); const rainPositions = new Float32Array(1000 * 3);
    for (let i = 0; i < 1000; i++) { rainPositions[i*3] = (rand(i) - .5) * 650; rainPositions[i*3+1] = rand(i+7) * 220; rainPositions[i*3+2] = (rand(i+13) - .5) * 500; }
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    const rain = new THREE.Points(rainGeo, new THREE.PointsMaterial({color:0xc3cfcc, size:1.3, transparent:true, opacity:.38})); storm.add(rain);

    const game=createGame();
    const keys = new Set<string>();
    const down = (e: KeyboardEvent) => {
      if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)) e.preventDefault();
      const key=e.key.toLowerCase(); keys.add(key);
      if (!e.repeat && !state.current.paused && key==='e') { const result=interact(game); state.current.onAction(result==='moving'?'Stop the vehicle before exiting.':result==='far'?'Move closer to the vehicle.':result==='exit'?'On foot. Press E near the vehicle to enter.':'Back in the vehicle.'); }
      if (!e.repeat && !state.current.paused && key===' ') jump(game);
    };
    const up = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
    const blur = () => keys.clear();
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', blur);
    const resize = () => { const w = container.clientWidth, h = container.clientHeight; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); };
    window.addEventListener('resize', resize); resize();
    let frame = 0, last = performance.now(), updateTimer = 0;
    const target = new THREE.Vector3();
    const animate = (now: number) => {
      frame = requestAnimationFrame(animate); const dt = Math.min((now - last) / 1000, .05); last = now;
      if (!state.current.paused) stepGame(game,keys,dt);
      const {x,z,heading,speed,time:elapsed,stormX,stormZ,distance}=game;
      storm.position.set(stormX, 0, stormZ);
      for(const tree of trees) { const wind=windAt(tree.mesh.position.x,tree.mesh.position.z,stormX,stormZ,game.intensity); if(!state.current.paused) tree.damage=treeDamage(tree.damage,wind.force,dt); tree.mesh.rotation.z=tree.damage*1.45+Math.sin(elapsed*2+tree.mesh.position.z)*wind.force*.08; }
      for(let i=0;i<2200;i++) {
        const h=rand(i+16)*225, width=(8+Math.pow(h/225,1.3)*100)*(0.75+game.intensity*.4);
        const a=rand(i+70)*Math.PI*2+elapsed*(.8+(1-h/225)*1.4), radius=width*Math.sqrt(rand(i+500));
        funnelPositions[i*3]=Math.cos(a)*radius+Math.sin(h*.025+elapsed*.5)*h*.035;
        funnelPositions[i*3+1]=h; funnelPositions[i*3+2]=Math.sin(a)*radius;
      }
      (funnelGeo.attributes.position as THREE.BufferAttribute).needsUpdate=true;
      truck.position.set(game.carX, game.carHeight, game.carZ); truck.rotation.y = game.carHeading;
      truck.rotation.z=game.carRoll+(game.inVehicle ? Math.sin(elapsed*4)*Math.max(0,game.wind-60)*.0008 : 0);
      person.position.set(x,game.playerHeight,z); person.rotation.y=heading; person.scale.y=game.crouching?.6:1;
      const isHood = state.current.cameraMode === 'hood';
      const offset = new THREE.Vector3(0, isHood ? (game.inVehicle?11:14) : (game.inVehicle?28:22), isHood ? -7 : (game.inVehicle?62:35)).applyAxisAngle(new THREE.Vector3(0,1,0), heading);
      camera.position.lerp(new THREE.Vector3(x + offset.x, offset.y+(game.inVehicle?game.carHeight:game.playerHeight), z + offset.z), .08);
      target.set(x - Math.sin(heading) * 150, isHood ? 20 : 35, z - Math.cos(heading) * 150); camera.lookAt(target);
      truck.visible = !(isHood && game.inVehicle); person.visible=!game.inVehicle&&!isHood;
      updateTimer += dt;
      if (updateTimer > .15) { updateTimer = 0; state.current.onTelemetry({speed: Math.round(speed),distance,wind:game.wind,heading:Math.abs(heading)<.4?'N':heading>0?'NW':'NE',x,z,stormX,stormZ,time:elapsed,inVehicle:game.inVehicle,health:Math.round(game.health),vehicleHealth:Math.round(game.vehicleHealth),crouching:game.crouching,height:game.playerHeight,intensity:game.intensity}); }
      renderer.render(scene, camera);
    };
    frame = requestAnimationFrame(animate);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('resize', resize); window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur); scene.traverse(obj => { if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) { obj.geometry.dispose(); const materials = Array.isArray(obj.material) ? obj.material : [obj.material]; materials.forEach(m => m.dispose()); } }); puffTexture.dispose(); renderer.dispose(); container.removeChild(renderer.domElement); };
  }, []);
  return <div ref={host} className="scene" aria-label="3D storm chasing simulation" />;
}
