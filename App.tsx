import React, { useState, useEffect, useCallback, useRef } from 'react';
import ParticleCanvas from './components/ParticleCanvas';
import CameraFeed from './components/CameraFeed';
import { GeminiLiveService } from './services/geminiLive';
import { InteractionMode, InteractionState } from './types';
import { Sparkles, Play, Square, Loader2, MousePointer2, Bot, Key, ExternalLink, X } from 'lucide-react';

const App: React.FC = () => {
  const [cameraReady, setCameraReady] = useState(false);
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [isDemo, setIsDemo] = useState(false);
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [apiKey, setApiKey] = useState('');
  
  const [interaction, setInteraction] = useState<InteractionState>({
    position: { x: 0.5, y: 0.5 },
    mode: InteractionMode.IDLE,
    isActive: false
  });
  
  const targetPosRef = useRef({ x: 0.5, y: 0.5 });
  const geminiServiceRef = useRef<GeminiLiveService | null>(null);

  // Initialize Service
  useEffect(() => {
    geminiServiceRef.current = new GeminiLiveService({
      onUpdate: (x, y, mode) => {
        targetPosRef.current = { x, y };
        setInteraction(prev => ({ ...prev, mode, isActive: mode !== InteractionMode.IDLE }));
      },
      onStatusChange: (status) => {
        setConnected(status);
        setConnecting(false);
      }
    });
  }, []);

  // Smooth Interpolation Loop
  useEffect(() => {
    let animId: number;
    const lerp = (start: number, end: number, t: number) => start * (1 - t) + end * t;
    
    const updateLoop = () => {
      setInteraction(prev => ({
        ...prev,
        position: {
          x: lerp(prev.position.x, targetPosRef.current.x, 0.1), 
          y: lerp(prev.position.y, targetPosRef.current.y, 0.1),
        }
      }));
      animId = requestAnimationFrame(updateLoop);
    };
    animId = requestAnimationFrame(updateLoop);
    return () => cancelAnimationFrame(animId);
  }, []);

  // Demo / Simulation Mode Logic
  useEffect(() => {
    if (!isDemo) return;

    let time = 0;
    const interval = setInterval(() => {
      time += 0.02;
      const x = 0.5 + Math.cos(time) * 0.35;
      const y = 0.5 + Math.sin(time * 2) * 0.25;
      const modeCycle = Math.sin(time * 0.5);
      const mode = modeCycle > 0.5 ? InteractionMode.REPULSE : InteractionMode.ATTRACT;

      targetPosRef.current = { x, y };
      setInteraction(prev => ({ ...prev, mode, isActive: true }));
    }, 16);

    return () => clearInterval(interval);
  }, [isDemo]);

  const handleStartAi = () => {
    if (!apiKey) {
      setShowKeyModal(true);
      return;
    }
    toggleConnection();
  };

  const toggleConnection = async () => {
    if (connected) {
      geminiServiceRef.current?.disconnect();
      setInteraction(prev => ({ ...prev, isActive: false }));
    } else {
      setIsDemo(false); 
      setConnecting(true);
      if (geminiServiceRef.current) {
        await geminiServiceRef.current.connect(apiKey);
      }
    }
  };

  const toggleDemo = () => {
    if (connected) toggleConnection();
    setIsDemo(!isDemo);
    if (!isDemo) {
       targetPosRef.current = { x: 0.5, y: 0.5 };
    } else {
       setInteraction(prev => ({ ...prev, isActive: false, mode: InteractionMode.IDLE }));
    }
  };

  // Mouse/Touch Handlers
  const handlePointerMove = (e: React.PointerEvent) => {
    if (connected || isDemo) return;
    const x = e.clientX / window.innerWidth;
    const y = e.clientY / window.innerHeight;
    targetPosRef.current = { x, y };
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (connected || isDemo) return;
    const isRightClick = e.button === 2 || e.ctrlKey;
    setInteraction(prev => ({
      ...prev,
      isActive: true,
      mode: isRightClick ? InteractionMode.REPULSE : InteractionMode.ATTRACT
    }));
  };

  const handlePointerUp = () => {
    if (connected || isDemo) return;
    setInteraction(prev => ({ ...prev, isActive: false, mode: InteractionMode.IDLE }));
  };

  return (
    <div 
      className="relative w-screen h-screen overflow-hidden bg-black font-sans text-white touch-none"
      onPointerMove={handlePointerMove}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onContextMenu={(e) => e.preventDefault()}
    >
      <CameraFeed 
        service={geminiServiceRef.current} 
        isAiActive={connected} 
        onCameraReady={setCameraReady}
      />

      <ParticleCanvas 
        interaction={interaction} 
        colorTheme={interaction.mode === InteractionMode.REPULSE ? '#ff4444' : '#00ffff'} 
      />

      {/* API Key Modal */}
      {showKeyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-zinc-900 border border-cyan-500/30 p-6 rounded-2xl max-w-md w-full shadow-2xl shadow-cyan-500/10">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                <Key className="text-cyan-400" size={20}/> Enter API Key
              </h2>
              <button onClick={() => setShowKeyModal(false)} className="text-zinc-400 hover:text-white">
                <X size={20} />
              </button>
            </div>
            
            <p className="text-sm text-gray-400 mb-4">
              To use Gemini Live for hand tracking, you need a free API key from Google AI Studio.
            </p>

            <input 
              type="password"
              placeholder="Paste your API Key here..."
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              className="w-full bg-black/50 border border-white/10 rounded-lg p-3 text-white focus:border-cyan-400 focus:outline-none mb-4 font-mono text-sm"
            />

            <a 
              href="https://aistudio.google.com/app/apikey" 
              target="_blank" 
              rel="noreferrer"
              className="flex items-center gap-2 text-cyan-400 text-sm mb-6 hover:text-cyan-300 transition-colors"
            >
              Get API Key <ExternalLink size={14} />
            </a>

            <div className="flex gap-3">
              <button 
                onClick={() => setShowKeyModal(false)}
                className="flex-1 py-3 rounded-lg font-bold bg-zinc-800 hover:bg-zinc-700 transition-colors"
              >
                Cancel
              </button>
              <button 
                onClick={() => {
                  if(apiKey.trim()) {
                    setShowKeyModal(false);
                    toggleConnection();
                  }
                }}
                disabled={!apiKey.trim()}
                className="flex-1 py-3 rounded-lg font-bold bg-cyan-600 hover:bg-cyan-500 text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Save & Connect
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main UI */}
      <div className="absolute top-0 left-0 w-full p-6 flex flex-col md:flex-row justify-between items-start pointer-events-none z-20">
        <div className="mb-4 md:mb-0">
          <h1 className="text-4xl font-black tracking-tighter mb-2 flex items-center gap-3 drop-shadow-md">
            <Sparkles className="w-8 h-8 text-cyan-400" />
            PARTICLE<span className="text-cyan-400">GEN</span>
          </h1>
          <div className="text-white/80 max-w-md text-sm leading-relaxed drop-shadow-md font-medium bg-black/40 backdrop-blur-sm p-4 rounded-xl border border-white/10">
             <p className="mb-2"><span className="text-cyan-400 font-bold">AI MODE:</span> Camera + Hand Gestures</p>
             <p className="mb-2"><span className="text-purple-400 font-bold">MOUSE:</span> Left Click = Attract, Right Click = Repulse</p>
             <p className="opacity-70 text-xs">Enter your API Key to enable AI Tracking.</p>
          </div>
        </div>

        <div className="pointer-events-auto flex flex-col items-end gap-3">
          <div className="flex gap-3">
             <button
              onClick={toggleDemo}
              className={`
                flex items-center gap-2 px-6 py-3 rounded-full font-bold transition-all shadow-lg backdrop-blur-md border-2
                ${isDemo 
                  ? 'bg-purple-600 text-white border-purple-400' 
                  : 'bg-black/40 hover:bg-purple-900/40 text-white border-white/20'
                }
              `}
            >
              {isDemo ? <Square size={18} fill="currentColor"/> : <Bot size={18} />}
              {isDemo ? "STOP DEMO" : "DEMO"}
            </button>

            <button
              disabled={!cameraReady || connecting}
              onClick={handleStartAi}
              className={`
                flex items-center gap-2 px-6 py-3 rounded-full font-bold transition-all shadow-lg backdrop-blur-md border-2
                ${!cameraReady ? 'bg-gray-800 opacity-50 border-gray-600 cursor-not-allowed text-gray-400' :
                  connected 
                    ? 'bg-red-600 hover:bg-red-700 text-white border-red-400' 
                    : 'bg-cyan-500 hover:bg-cyan-400 text-black border-cyan-300'
                }
              `}
            >
              {connecting ? (
                <Loader2 className="animate-spin" size={20} />
              ) : connected ? (
                <>
                  <Square size={20} fill="currentColor" />
                  STOP AI
                </>
              ) : (
                <>
                  <Play size={20} fill="currentColor" />
                  START AI
                </>
              )}
            </button>
          </div>
          
          <div className="flex gap-2">
            {!connected && !isDemo && (
              <div className="flex items-center gap-2 px-3 py-1 bg-white/10 backdrop-blur-md rounded-full text-xs font-mono text-white/60">
                <MousePointer2 size={12} /> MOUSE CONTROL ACTIVE
              </div>
            )}
            
            {connected && (
               <div className="flex items-center gap-2 px-3 py-1 bg-cyan-900/50 backdrop-blur-md rounded-full border border-cyan-500/30 text-xs font-mono text-cyan-300">
                 <span className="animate-pulse">●</span> AI TRACKING
               </div>
            )}
             {isDemo && (
               <div className="flex items-center gap-2 px-3 py-1 bg-purple-900/50 backdrop-blur-md rounded-full border border-purple-500/30 text-xs font-mono text-purple-300">
                 <span className="animate-pulse">●</span> SIMULATION
               </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;