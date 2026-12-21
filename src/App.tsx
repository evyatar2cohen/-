import { useCallback, useEffect, useState } from 'react';
import { Aperture, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Camera, Check, ChevronDown, CloudLightning, Compass, Crosshair, Eye, Gauge, MapPin, Maximize2, Navigation, Pause, Play, Radio, Volume2, Wind, X } from 'lucide-react';
import StormScene, { type Telemetry } from './StormScene';
import { useStormAudio } from './useStormAudio';

const initial: Telemetry = { speed: 0, distance: 2.6, wind: 22, heading: 'N', x: 5, z: 100, stormX: -105, stormZ: -680, time: 0, inVehicle:true, health:100, vehicleHealth:100, crouching:false, height:0, intensity:.7 };

function Radar({ data, layer }: { data: Telemetry; layer: 'REF' | 'VEL' }) {
  const dx = Math.max(-65, Math.min(65, (data.stormX - data.x) / 7));
  const dy = Math.max(-65, Math.min(65, (data.stormZ - data.z) / 7));
  return <div className="radar-map">
    <svg viewBox="0 0 260 160" preserveAspectRatio="none" aria-label={`Simulated ${layer === 'REF' ? 'reflectivity' : 'velocity'} radar`}>
      <defs><radialGradient id="radar-ref"><stop offset="0" stopColor={layer === 'REF' ? '#e45b46' : '#e77758'} stopOpacity=".95"/><stop offset=".28" stopColor={layer === 'REF' ? '#e9c65f' : '#da8e58'} stopOpacity=".9"/><stop offset=".55" stopColor={layer === 'REF' ? '#80a965' : '#669f87'} stopOpacity=".75"/><stop offset="1" stopColor="#629685" stopOpacity="0"/></radialGradient></defs>
      <rect width="260" height="160" fill="#24342e"/>
      <path d="M0 39H260M0 85H260M0 129H260M45 0V160M105 0V160M172 0V160M229 0V160" stroke="#789080" strokeOpacity=".24" strokeWidth=".7"/>
      <path d="M0 111L260 87M83 0L94 160M0 55L260 48" stroke="#9da795" strokeOpacity=".4" strokeWidth="1.3"/>
      <path d="M102 0L100 160" stroke="#d3c7a2" strokeOpacity=".65" strokeWidth="2"/>
      {data.distance < 1.5 && <path d="M67 12 L208 25 L178 143 L54 120 Z" fill="#e9ac3a22" stroke="#e3b04e" strokeWidth="1.5" strokeDasharray="4 3"/>}
      <g transform={`translate(${130 + dx},${80 + dy}) rotate(-25)`}><ellipse rx="88" ry="54" fill="url(#radar-ref)"/><ellipse cx="13" cy="10" rx="26" ry="18" fill={layer === 'REF' ? '#d35445' : '#b7c66c'} opacity=".55"/></g>
      <path d="M130 68l-6 15 6-3 6 3z" fill="#e8e3d4" stroke="#1d2926" strokeWidth="2"/>
      <text x="148" y="100" fill="#cdd4c7" fontSize="7" letterSpacing="1">KINGFISHER</text><text x="15" y="28" fill="#bec9bb" fontSize="7" letterSpacing="1">DOVER</text>
    </svg>
    <span className="map-north">N</span><span className="map-scale">5 mi ━━━</span>
  </div>;
}

export default function App() {
  const [data, setData] = useState(initial);
  const [paused, setPaused] = useState(false);
  const [cameraMode, setCameraMode] = useState<'chase' | 'hood'>('chase');
  const [layer, setLayer] = useState<'REF' | 'VEL'>('REF');
  const [photos, setPhotos] = useState(0);
  const [notice, setNotice] = useState('');
  const [showHelp, setShowHelp] = useState(false);
  const [flash, setFlash] = useState(false);
  const [phone, setPhone] = useState(false);
  const [phoneTab, setPhoneTab] = useState<'radar' | 'gps' | 'photos'>('radar');
  const [lastPhoto, setLastPhoto] = useState('');
  const [volume, setVolume] = useState(.35);
  useStormAudio(data,volume,paused || phone);
  const update = useCallback((next: Telemetry) => setData(next), []);
  const takePhoto = useCallback(() => {
    setFlash(true); window.setTimeout(() => setFlash(false), 180);
    if (data.distance < 1.5 && data.speed < 35) { try { const canvas=document.querySelector<HTMLCanvasElement>('.scene canvas'); if (!canvas) throw new Error('No scene'); setLastPhoto(canvas.toDataURL('image/png')); setPhotos(p => p + 1); setNotice('Observation captured. View it on your phone.'); } catch { setNotice('Unable to capture the scene on this device.'); } }
    else setNotice(data.distance >= 1.5 ? 'Get within 1.5 mi of the storm to document it.' : 'Slow below 35 mph for a clear observation.');
  }, [data.distance, data.speed]);
  useEffect(() => { if (!notice) return; const id = window.setTimeout(() => setNotice(''), 3500); return () => window.clearTimeout(id); }, [notice]);
  useEffect(() => { const key = (e: KeyboardEvent) => { if (e.repeat) return; if (e.key.toLowerCase() === 'c') setCameraMode(v => v === 'chase' ? 'hood' : 'chase'); if (e.key.toLowerCase() === 'p') setPhone(v => !v); if (e.key === 'Escape') { if (phone) setPhone(false); else setPaused(v => !v); } if (e.key.toLowerCase() === 'f') takePhoto(); }; window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key); }, [takePhoto, phone]);
  const danger = data.distance < .8;
  const clock = new Date(Date.UTC(2026, 4, 20, 16, 42 + Math.floor(data.time / 10))).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'UTC' });
  return <main className="game-shell">
    <StormScene paused={paused || phone} cameraMode={cameraMode} onTelemetry={update} onAction={setNotice}/>
    <div className="scene-shade"/><div className={`photo-flash ${flash ? 'active' : ''}`}/>
    <header className="topbar">
      <div className="brand"><div className="brand-icon"><CloudLightning size={23}/></div><div><div className="brand-name">STORM CHASER<span>®</span></div><div className="brand-sub">INTO THE VORTEX</div></div></div>
      <div className="top-center"><span className="live-dot"/> SIMULATION LIVE <i/> <span>FREE ROAM</span></div>
      <div className="top-actions"><div className="session-time"><span>LOCAL TIME</span><strong>{clock}</strong></div><label className="volume-control" title="Volume"><Volume2 size={15}/><input aria-label="Volume" type="range" min="0" max="1" step="0.05" value={volume} onChange={e => setVolume(Number(e.target.value))}/></label><button className="icon-btn" onClick={() => setPhone(true)} aria-label="Open smartphone">P</button><button className="icon-btn" onClick={() => setShowHelp(true)} aria-label="Open controls"><span className="question">?</span></button><button className="icon-btn" onClick={() => setPaused(!paused)} aria-label={paused ? 'Resume simulation' : 'Pause simulation'}>{paused ? <Play size={17}/> : <Pause size={17}/>}</button></div>
    </header>

    <div className="location"><MapPin size={14}/><span>OKLAHOMA</span><b>/</b> KINGFISHER COUNTY <span className="location-line"/> <span>35.86° N &nbsp; 97.93° W</span></div>

    <aside className="left-panel">
      <div className="eyebrow"><span className="small-dot"/> ACTIVE OBJECTIVE <span className="number">01 / 03</span></div>
      <div className="mission-card"><div className="mission-icon"><Crosshair size={20}/></div><div><div className="mission-label">STORM INTERCEPT</div><h2>Into the wild</h2><p>Track the supercell and document the tornado from a safe distance.</p><div className="mission-progress"><span className={photos > 0 ? 'completed' : ''}>{photos > 0 ? <Check size={12}/> : '1'}</span><div>{photos > 0 ? 'Observation captured' : 'Photograph the tornado'}<small>{photos > 0 ? 'FIELD REPORT UPDATED' : 'WITHIN 1.5 MI · UNDER 35 MPH'}</small></div></div></div></div>
      <div className="weather-alert"><div className="alert-icon"><CloudLightning size={17}/></div><div><strong>{data.distance < 1.5 ? 'TORNADO WARNING' : 'STORM WATCH'}</strong><p>{danger ? 'Extreme winds nearby. Increase your distance.' : data.distance < 1.5 ? 'Simulated warning in your area.' : 'Track the storm and monitor conditions.'}</p></div><span>!</span></div>
    </aside>

    <div className="storm-label"><span className="target-mark"><Crosshair size={16}/></span><div><strong>TORNADO</strong><small>{data.distance.toFixed(1)} MI AWAY</small></div><span className="target-line"/></div>

    <aside className="right-panel">
      <div className="panel-heading"><div><span className="eyebrow">LIVE WEATHER</span><h3>Storm radar <span className="radar-live">LIVE</span></h3></div><button className="expand" onClick={() => setLayer(layer === 'REF' ? 'VEL' : 'REF')} aria-label="Switch radar layer"><Maximize2 size={15}/></button></div>
      <div className="radar-tabs"><button className={layer === 'REF' ? 'selected' : ''} onClick={() => setLayer('REF')}>REFLECTIVITY</button><button className={layer === 'VEL' ? 'selected' : ''} onClick={() => setLayer('VEL')}>VELOCITY</button></div>
      <Radar data={data} layer={layer}/>
      <div className="radar-footer"><span><span className="small-dot"/> SCANNING</span><span>UPDATED JUST NOW</span></div>
      <div className="legend"><span>LIGHT</span><div/><span>EXTREME</span></div>
    </aside>

    <div className={`companion ${data.inVehicle ? '' : 'on-foot'}`}><div className="avatar">M</div><div><div className="companion-name">MAYA <span>YOUR CHASE PARTNER</span></div><p>“{danger ? 'We’re getting too close. Let’s give it some room.' : data.distance < 1.5 ? 'We have a clear view. Slow down and get the shot.' : 'That rotation is tightening up. Let’s get a little closer.'}”</p></div><Volume2 size={15}/></div>

    <div className="bottom-left"><div className="instrument-heading"><span>{data.inVehicle ? 'VEHICLE TELEMETRY' : 'ON FOOT'} · HEALTH {data.health}% · VEHICLE {data.vehicleHealth}%</span><span><span className="small-dot"/> ONLINE</span></div><div className="instruments"><div className="speed-block"><Gauge size={17}/><strong>{String(data.speed).padStart(2, '0')}</strong><span>MPH</span></div><div className="instrument-divider"/><div className="wind-block"><Wind size={17}/><div><span>WIND SPEED</span><strong>{data.wind} <small>MPH</small></strong></div></div><div className="instrument-divider"/><div className="heading-block"><Compass size={17}/><div><span>HEADING</span><strong>{data.heading}</strong></div></div></div></div>
    <div className="controls"><div className="key-group"><span><ArrowUp size={11}/></span><div><span><ArrowLeft size={11}/></span><span><ArrowDown size={11}/></span><span><ArrowRight size={11}/></span></div></div><div><strong>{data.inVehicle ? 'DRIVE' : 'WALK / RUN'}</strong><small>{data.inVehicle ? 'WASD · E TO EXIT' : 'WASD · SHIFT RUN · E ENTER'}</small></div><div className="control-separator"/><button onClick={() => setCameraMode(cameraMode === 'chase' ? 'hood' : 'chase')}><kbd>C</kbd><span><strong>CAMERA</strong><small>{cameraMode === 'chase' ? 'CHASE VIEW' : 'HOOD VIEW'}</small></span></button></div>
    <div className="bottom-right"><button className="photo-button" onClick={takePhoto}><Camera size={19}/><span>CAPTURE OBSERVATION<small>PRESS F TO PHOTOGRAPH</small></span><Aperture size={19}/></button><div className="photo-count"><span><Radio size={13}/> FIELD EQUIPMENT READY</span><span>{String(photos).padStart(2, '0')} CAPTURED</span></div></div>
    {phone && <div className="phone-backdrop" onClick={() => setPhone(false)}><section className="phone" onClick={e => e.stopPropagation()} aria-label="Storm chasing smartphone"><div className="phone-top"><span>STORM LINK</span><button onClick={() => setPhone(false)} aria-label="Close smartphone"><X size={17}/></button></div><div className="phone-title">FIELD PHONE <small>SIMULATED DATA</small></div><nav className="phone-tabs"><button className={phoneTab==='radar'?'selected':''} onClick={() => setPhoneTab('radar')}>RADAR</button><button className={phoneTab==='gps'?'selected':''} onClick={() => setPhoneTab('gps')}>GPS</button><button className={phoneTab==='photos'?'selected':''} onClick={() => setPhoneTab('photos')}>PHOTOS</button></nav>
      {phoneTab==='radar' && <><div className="phone-switch"><button onClick={() => setLayer('REF')}>REFLECTIVITY {layer==='REF'?'●':''}</button><button onClick={() => setLayer('VEL')}>VELOCITY {layer==='VEL'?'●':''}</button></div><Radar data={data} layer={layer}/><p>{data.distance < 1.5 ? 'WARNING: simulated tornado in your area. Move away from the circulation.' : 'Storm watch. No simulated warning at your location.'}</p></>}
      {phoneTab==='gps' && <><Radar data={data} layer={layer}/><p>STORM DISTANCE: {data.distance.toFixed(1)} MI<br/>HEADING: {data.heading}<br/>WIND: {data.wind} MPH</p><p>Keep a route away from the storm and avoid driving into the circulation.</p></>}
      {phoneTab==='photos' && <>{lastPhoto ? <img className="phone-photo" src={lastPhoto} alt="Last storm observation"/> : <p>No observations yet. Get within 1.5 miles and slow below 35 mph, then press F.</p>}<button className="phone-capture" onClick={takePhoto}>CAPTURE OBSERVATION</button>{lastPhoto && <a className="phone-download" href={lastPhoto} download="storm-observation.png">DOWNLOAD LAST PHOTO</a>}</>}
    </section></div>}
    {notice && <div className="toast"><Eye size={16}/>{notice}</div>}
    {paused && <div className="pause-overlay"><Pause size={28}/><strong>SIMULATION PAUSED</strong><button onClick={() => setPaused(false)}>RESUME CHASE <Play size={14}/></button></div>}
    {showHelp && <div className="modal-backdrop" onClick={() => setShowHelp(false)}><div className="help-card" onClick={e => e.stopPropagation()}><button className="help-close" onClick={() => setShowHelp(false)} aria-label="Close controls"><X size={18}/></button><span className="eyebrow">FIELD GUIDE / 01</span><h2>Ready to chase?</h2><p>Track the storm across the Oklahoma plains and capture an observation when you’re in range.</p><div className="help-row"><kbd>W A S D</kbd><span>Accelerate, brake and steer</span></div><div className="help-row"><kbd>C</kbd><span>Switch camera view</span></div><div className="help-row"><kbd>F</kbd><span>Capture an observation</span></div><div className="help-row"><kbd>E</kbd><span>Enter or exit the stopped vehicle</span></div><div className="help-row"><kbd>SHIFT / CTRL / SPACE</kbd><span>Run, crouch or jump on foot</span></div><div className="help-row"><kbd>P / ESC</kbd><span>Open phone / pause</span></div><button className="help-start" onClick={() => setShowHelp(false)}>BACK TO THE CHASE <Navigation size={14}/></button></div></div>}
  </main>;
}
