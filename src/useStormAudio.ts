import { useEffect, useRef } from 'react';
import type { Telemetry } from './StormScene';

type AudioRig = { context: AudioContext; master: GainNode; wind: GainNode; engine: GainNode; oscillator: OscillatorNode; pan: StereoPannerNode; noise: AudioBufferSourceNode };

export function useStormAudio(data: Telemetry, volume: number, paused: boolean) {
  const rig = useRef<AudioRig | null>(null);
  const current = useRef({data,volume,paused}); current.current={data,volume,paused};
  const warned = useRef(false);
  useEffect(() => {
    let disposed=false;
    const start = () => {
      if (rig.current || disposed) return;
      try {
        const context=new AudioContext(); const master=context.createGain(); master.gain.value=current.current.volume; master.connect(context.destination);
        const buffer=context.createBuffer(1,context.sampleRate*2,context.sampleRate), samples=buffer.getChannelData(0);
        for(let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1;
        const noise=context.createBufferSource(); noise.buffer=buffer; noise.loop=true;
        const filter=context.createBiquadFilter(); filter.type='lowpass'; filter.frequency.value=450;
        const wind=context.createGain(); wind.gain.value=0; const pan=context.createStereoPanner(); noise.connect(filter).connect(wind).connect(pan).connect(master); noise.start();
        const oscillator=context.createOscillator(); oscillator.type='sawtooth'; oscillator.frequency.value=48; const engine=context.createGain(); engine.gain.value=0; oscillator.connect(engine).connect(master); oscillator.start();
        rig.current={context,master,wind,engine,oscillator,pan,noise}; void context.resume();
      } catch { /* The game remains playable when audio is unavailable. */ }
    };
    window.addEventListener('pointerdown',start); window.addEventListener('keydown',start);
    return () => { disposed=true; window.removeEventListener('pointerdown',start); window.removeEventListener('keydown',start); const audio=rig.current; rig.current=null; if(audio){audio.noise.stop();audio.oscillator.stop();void audio.context.close();} };
  },[]);
  useEffect(() => {
    const audio=rig.current; if(!audio) return;
    const t=audio.context.currentTime;
    audio.master.gain.setTargetAtTime(volume,t,.1);
    audio.wind.gain.setTargetAtTime(paused?0:Math.min(.18,.02+data.wind/900),t,.2);
    audio.engine.gain.setTargetAtTime(paused||!data.inVehicle?0:.025+data.speed/4000,t,.15);
    audio.oscillator.frequency.setTargetAtTime(45+data.speed*1.3,t,.15);
    audio.pan.pan.setTargetAtTime(Math.max(-1,Math.min(1,(data.stormX-data.x)/500)),t,.3);
    if(data.distance<1.5 && !warned.current && !paused){
      warned.current=true; const alarm=audio.context.createOscillator(), gain=audio.context.createGain();
      alarm.frequency.value=720; gain.gain.setValueAtTime(.07,t); gain.gain.exponentialRampToValueAtTime(.001,t+.55);
      alarm.connect(gain).connect(audio.master); alarm.start(t); alarm.stop(t+.55);
    }
    if(data.distance>1.7) warned.current=false;
  },[data,volume,paused]);
}
