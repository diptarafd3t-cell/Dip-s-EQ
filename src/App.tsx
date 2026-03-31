import React, { useState, useRef, useEffect } from 'react';
import { Play, Pause, Upload, Zap, RotateCcw, Volume2, Music } from 'lucide-react';

const BANDS = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];

export default function App() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [gains, setGains] = useState<number[]>(new Array(10).fill(0));
  const [audioUrl, setAudioUrl] = useState<string>('');
  const [fileName, setFileName] = useState<string>('');
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const audioRef = useRef<HTMLAudioElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const filtersRef = useRef<BiquadFilterNode[]>([]);
  const animationRef = useRef<number>(0);

  const initAudio = () => {
    if (audioCtxRef.current) return;

    const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
    const ctx = new AudioContext();
    audioCtxRef.current = ctx;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.85;
    analyserRef.current = analyser;

    const source = ctx.createMediaElementSource(audioRef.current!);
    sourceRef.current = source;

    const newFilters = BANDS.map((freq, i) => {
      const filter = ctx.createBiquadFilter();
      filter.type = i === 0 ? 'lowshelf' : i === BANDS.length - 1 ? 'highshelf' : 'peaking';
      filter.frequency.value = freq;
      filter.Q.value = 1.41; // Quality factor for smoother EQ curves
      filter.gain.value = gains[i];
      return filter;
    });
    filtersRef.current = newFilters;

    let prevNode: AudioNode = source;
    newFilters.forEach(filter => {
      prevNode.connect(filter);
      prevNode = filter;
    });
    prevNode.connect(analyser);
    analyser.connect(ctx.destination);

    drawVisualizer();
  };

  useEffect(() => {
    if (!filtersRef.current.length || !audioCtxRef.current) return;
    gains.forEach((gain, i) => {
      if (filtersRef.current[i]) {
        // Smoothly transition the gain to prevent audio popping
        filtersRef.current[i].gain.setTargetAtTime(gain, audioCtxRef.current!.currentTime, 0.05);
      }
    });
  }, [gains]);

  const drawVisualizer = () => {
    if (!canvasRef.current || !analyserRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const analyser = analyserRef.current;
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const draw = () => {
      animationRef.current = requestAnimationFrame(draw);
      analyser.getByteFrequencyData(dataArray);

      // Clear canvas with dark background
      ctx.fillStyle = '#09090b'; // zinc-950
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const barWidth = (canvas.width / bufferLength) * 2.5;
      let barHeight;
      let x = 0;

      for (let i = 0; i < bufferLength; i++) {
        barHeight = dataArray[i] / 2;

        const gradient = ctx.createLinearGradient(0, canvas.height, 0, canvas.height - 150);
        gradient.addColorStop(0, '#059669'); // emerald-600
        gradient.addColorStop(0.5, '#10b981'); // emerald-500
        gradient.addColorStop(1, '#34d399'); // emerald-400

        ctx.fillStyle = gradient;
        ctx.fillRect(x, canvas.height - barHeight, barWidth - 1, barHeight);

        x += barWidth;
      }
    };
    draw();
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const url = URL.createObjectURL(file);
    setAudioUrl(url);
    setFileName(file.name);
    setIsPlaying(false);
    setCurrentTime(0);
    
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.load();
    }
  };

  const togglePlay = async () => {
    if (!audioUrl || !audioRef.current) return;

    if (!audioCtxRef.current) {
      initAudio();
    }

    if (audioCtxRef.current?.state === 'suspended') {
      await audioCtxRef.current.resume();
    }

    if (isPlaying) {
      audioRef.current.pause();
    } else {
      await audioRef.current.play();
    }
    setIsPlaying(!isPlaying);
  };

  const handleGainChange = (index: number, value: number) => {
    const newGains = [...gains];
    newGains[index] = value;
    setGains(newGains);
  };

  const applyBassBoost = () => {
    const newGains = [...gains];
    newGains[0] = 20; // 32Hz
    newGains[1] = 20; // 64Hz
    newGains[2] = 12; // 125Hz
    newGains[3] = 4;  // 250Hz
    setGains(newGains);
  };

  const resetEQ = () => {
    setGains(new Array(10).fill(0));
  };

  const formatTime = (time: number) => {
    if (isNaN(time)) return "0:00";
    const mins = Math.floor(time / 60);
    const secs = Math.floor(time % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value);
    if (audioRef.current) {
      audioRef.current.currentTime = time;
      setCurrentTime(time);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 p-4 md:p-8 font-sans flex flex-col items-center justify-center">
      <div className="w-full max-w-5xl bg-zinc-900 rounded-3xl shadow-2xl overflow-hidden border border-zinc-800/50">
        
        {/* Header & Visualizer */}
        <div className="relative h-64 bg-zinc-950 border-b border-zinc-800/50">
          <canvas ref={canvasRef} width={1000} height={256} className="w-full h-full object-cover opacity-80" />
          
          <div className="absolute top-6 left-6 flex items-center gap-3">
            <div className="p-2 bg-emerald-500/20 rounded-xl">
              <Volume2 className="text-emerald-400" size={24} />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-white">Studio EQ</h1>
              <p className="text-xs text-emerald-400/80 font-medium tracking-wider uppercase">High-Fidelity Audio</p>
            </div>
          </div>

          {!audioUrl && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-zinc-500 gap-4">
              <Music size={48} className="opacity-20" />
              <p>Upload an audio file to visualize</p>
            </div>
          )}
        </div>

        {/* Player Controls */}
        <div className="p-6 md:p-8 bg-zinc-900">
          <div className="flex flex-col md:flex-row items-center gap-6 mb-10">
            
            <button
              onClick={togglePlay}
              disabled={!audioUrl}
              className={`w-16 h-16 flex items-center justify-center rounded-full transition-all shrink-0 ${
                audioUrl 
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950 shadow-[0_0_20px_rgba(16,185,129,0.4)] hover:scale-105' 
                  : 'bg-zinc-800 text-zinc-600 cursor-not-allowed'
              }`}
            >
              {isPlaying ? <Pause size={28} className="fill-current" /> : <Play size={28} className="fill-current ml-1" />}
            </button>

            <div className="flex-1 w-full space-y-2">
              <div className="flex justify-between items-end">
                <div className="truncate pr-4">
                  <h2 className="font-medium text-zinc-200 truncate">{fileName || 'No file selected'}</h2>
                </div>
                <div className="text-xs font-mono text-zinc-500 shrink-0">
                  {formatTime(currentTime)} / {formatTime(duration)}
                </div>
              </div>
              
              <input
                type="range"
                min="0"
                max={duration || 100}
                value={currentTime}
                onChange={handleSeek}
                disabled={!audioUrl}
                className="w-full h-2 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-emerald-500 disabled:opacity-50"
              />
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <label className="flex items-center gap-2 px-4 py-3 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-xl cursor-pointer transition-colors font-medium text-sm">
                <Upload size={18} />
                <span>Load Track</span>
                <input type="file" accept="audio/*" onChange={handleFileUpload} className="hidden" />
              </label>
            </div>
          </div>

          {/* Equalizer Controls */}
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-zinc-100">10-Band Equalizer</h3>
              <div className="flex items-center gap-3">
                <button
                  onClick={resetEQ}
                  className="flex items-center gap-2 px-3 py-1.5 bg-zinc-800 text-zinc-400 rounded-lg hover:bg-zinc-700 hover:text-zinc-200 transition-colors text-sm font-medium"
                >
                  <RotateCcw size={14} />
                  Reset
                </button>
                <button
                  onClick={applyBassBoost}
                  className="flex items-center gap-2 px-3 py-1.5 bg-emerald-500/10 text-emerald-400 rounded-lg hover:bg-emerald-500/20 transition-colors border border-emerald-500/20 text-sm font-medium"
                >
                  <Zap size={14} className="fill-emerald-400/20" />
                  Bass Boost 20dB
                </button>
              </div>
            </div>

            <div className="grid grid-cols-10 gap-2 md:gap-4 h-64 bg-zinc-950/50 p-6 rounded-2xl border border-zinc-800/50">
              {BANDS.map((freq, i) => (
                <div key={freq} className="flex flex-col items-center justify-between h-full group">
                  <span className={`text-xs font-mono transition-colors ${gains[i] !== 0 ? 'text-emerald-400' : 'text-zinc-500'}`}>
                    {gains[i] > 0 ? '+' : ''}{gains[i]}
                  </span>
                  
                  <div className="eq-slider-wrapper">
                    {/* Zero line indicator */}
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-[2px] bg-zinc-700 z-0"></div>
                    
                    <input
                      type="range"
                      className="eq-slider z-10"
                      min="-20"
                      max="20"
                      step="1"
                      value={gains[i]}
                      onChange={(e) => handleGainChange(i, parseFloat(e.target.value))}
                    />
                  </div>

                  <span className="text-[10px] md:text-xs text-zinc-500 font-mono">
                    {freq >= 1000 ? `${freq / 1000}k` : freq}
                  </span>
                </div>
              ))}
            </div>
          </div>

        </div>
      </div>

      <audio
        ref={audioRef}
        src={audioUrl}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onEnded={() => setIsPlaying(false)}
        crossOrigin="anonymous"
      />
    </div>
  );
}
