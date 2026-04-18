import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, SkipForward, SkipBack, Volume2, VolumeX, Trophy, RotateCcw } from 'lucide-react';

type Point = { x: number; y: number };

const GRID_SIZE = 20;
const INITIAL_SPEED = 220;
const MIN_SPEED = 100;

interface GameState {
  snake: Point[];
  food: Point;
  dir: Point;
  score: number;
  gameOver: boolean;
  isStarted: boolean;
  speed: number;
}

const TRACKS = [
  { id: 1, title: 'Neural Synthwave // 01', author: 'AI Core_Alpha', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3' },
  { id: 2, title: 'Neon Grid Runner // 02', author: 'AI Core_Beta', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-8.mp3' },
  { id: 3, title: 'Cyber Drift // 03', author: 'AI Core_Gamma', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-13.mp3' },
];

const randomFood = (snake: Point[]): Point => {
  let newFood: Point;
  let isOccupied = true;
  while (isOccupied) {
    newFood = {
      x: Math.floor(Math.random() * GRID_SIZE),
      y: Math.floor(Math.random() * GRID_SIZE),
    };
    // eslint-disable-next-line no-loop-func
    isOccupied = snake.some(segment => segment.x === newFood.x && segment.y === newFood.y);
  }
  return newFood!;
};

const getInitialState = (): GameState => {
  const initialSnake = [{ x: 10, y: 10 }, { x: 10, y: 11 }, { x: 10, y: 12 }];
  return {
    snake: initialSnake,
    food: randomFood(initialSnake),
    dir: { x: 0, y: -1 }, // Up
    score: 0,
    gameOver: false,
    isStarted: false,
    speed: INITIAL_SPEED,
  };
};

const AudioProgressBar = ({ audioRef, isPlaying }: { audioRef: React.RefObject<HTMLAudioElement | null>, isPlaying: boolean }) => {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      if (audioRef.current) {
        const { currentTime, duration } = audioRef.current;
        setProgress((currentTime && duration) ? (currentTime / duration) * 100 : 0);
      }
    }, 500);
    return () => clearInterval(interval);
  }, [isPlaying, audioRef]);

  return (
    <div className="flex-grow mx-2 sm:mx-10 h-1 bg-white/10 rounded-[2px] relative flex items-center">
      <div 
        className="absolute h-full bg-[#00f3ff] rounded-[2px] transition-all duration-300 shadow-[0_0_10px_#00f3ff]" 
        style={{ width: `${progress}%` }} 
      />
    </div>
  );
};

export default function App() {
  // --- Music Player State ---
  const [currentTrackIndex, setCurrentTrackIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.7);
  const [isMuted, setIsMuted] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);

  // --- Game State ---
  const [gameState, setGameState] = useState<GameState>(getInitialState());
  const inputQueue = useRef<Point[]>([]);
  const gameRef = useRef<HTMLDivElement>(null);

  // --- Music Effects ---
  const handleTrackEnd = () => setCurrentTrackIndex((prev) => (prev + 1) % TRACKS.length);
  
  useEffect(() => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.play().catch(e => console.error("Audio block:", e));
      } else {
        audioRef.current.pause();
      }
    }
  }, [isPlaying, currentTrackIndex]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = isMuted ? 0 : volume;
    }
  }, [volume, isMuted]);

  // --- Game Input ---
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const keyMap: Record<string, Point> = {
        ArrowUp: { x: 0, y: -1 }, w: { x: 0, y: -1 },
        ArrowDown: { x: 0, y: 1 }, s: { x: 0, y: 1 },
        ArrowLeft: { x: -1, y: 0 }, a: { x: -1, y: 0 },
        ArrowRight: { x: 1, y: 0 }, d: { x: 1, y: 0 },
      };

      // Prevent scrolling if playing
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
         if (document.activeElement === gameRef.current) {
            e.preventDefault();
         }
      }

      if (keyMap[e.key] && gameState.isStarted && !gameState.gameOver) {
        e.preventDefault();
        const nextDir = keyMap[e.key];
        
        // Prevent overflowing the queue if user holds the key down
        if (inputQueue.current.length < 5) {
           inputQueue.current.push(nextDir);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown, { passive: false });
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState.isStarted, gameState.gameOver]);

  // --- Game Loop ---
  useEffect(() => {
    if (!gameState.isStarted || gameState.gameOver) return;

    const gameInterval = setInterval(() => {
      setGameState((prev) => {
        let currentDir = prev.dir;
        
        // Safely process queue
        while (inputQueue.current.length > 0) {
          const queuedDir = inputQueue.current.shift()!;
          // Process move ONLY if it's not the opposite direction AND not the exact same direction (skips duplicates)
          const isOpposite = queuedDir.x === -currentDir.x && queuedDir.y === -currentDir.y;
          const isSame = queuedDir.x === currentDir.x && queuedDir.y === currentDir.y;
          
          if (!isOpposite && !isSame) {
            currentDir = queuedDir;
            break; 
          }
        }

        let nextX = prev.snake[0].x + currentDir.x;
        let nextY = prev.snake[0].y + currentDir.y;

        // Wrap around borders
        if (nextX < 0) nextX = GRID_SIZE - 1;
        else if (nextX >= GRID_SIZE) nextX = 0;
        if (nextY < 0) nextY = GRID_SIZE - 1;
        else if (nextY >= GRID_SIZE) nextY = 0;

        const newHead = { x: nextX, y: nextY };

        // Self-Collision Check
        if (prev.snake.some(segment => segment.x === newHead.x && segment.y === newHead.y)) {
          return { ...prev, gameOver: true, dir: currentDir };
        }

        const newSnake = [newHead, ...prev.snake];
        let newScore = prev.score;
        let newFood = prev.food;
        let newSpeed = prev.speed;

        if (newHead.x === prev.food.x && newHead.y === prev.food.y) {
          newScore += 1;
          newFood = randomFood(newSnake);
          newSpeed = Math.max(MIN_SPEED, prev.speed - 2);
        } else {
          newSnake.pop();
        }

        return {
          ...prev,
          snake: newSnake,
          dir: currentDir,
          score: newScore,
          food: newFood,
          speed: newSpeed
        };
      });
    }, gameState.speed);

    return () => clearInterval(gameInterval);
  }, [gameState.isStarted, gameState.gameOver, gameState.speed]);

  const touchStartRef = useRef<{x: number, y: number} | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartRef.current || !gameState.isStarted || gameState.gameOver) return;
    const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
    const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
    
    if (Math.abs(dx) > Math.abs(dy)) {
      if (Math.abs(dx) > 30) inputQueue.current.push(dx > 0 ? {x: 1, y: 0} : {x: -1, y: 0});
    } else {
      if (Math.abs(dy) > 30) inputQueue.current.push(dy > 0 ? {x: 0, y: 1} : {x: 0, y: -1});
    }
    touchStartRef.current = null;
  };

  const startGame = () => {
    setGameState({ ...getInitialState(), isStarted: true });
    inputQueue.current = [];
    if (gameRef.current) gameRef.current.focus();
    if (!isPlaying) setIsPlaying(true);
  };

  return (
    <div id="app-root-container" className="h-screen w-full flex flex-col justify-between overflow-hidden font-sans text-white p-5 gap-5"
         style={{
           backgroundColor: '#050508',
           backgroundImage: 'radial-gradient(circle at 20% 20%, #1a0b2e 0%, transparent 40%), radial-gradient(circle at 80% 80%, #0b1a2e 0%, transparent 40%)'
         }}>
      <style>{`
        @keyframes visualizer {
          0%, 100% { height: 20%; }
          50% { height: 100%; }
        }
        .animate-visualizer {
          animation: visualizer 0.8s ease-in-out infinite;
        }
        @keyframes scanline {
          0% { transform: translateY(-100%); }
          100% { transform: translateY(100%); }
        }
        .animate-scanline {
          animation: scanline 4s linear infinite;
        }
      `}</style>

      {/* Header */}
      <header id="app-header" className="flex justify-between items-center px-[10px] z-10 w-full max-w-5xl mx-auto h-[80px] shrink-0">
        <div className="text-[20px] sm:text-[24px] font-extrabold tracking-[2px] text-[#00f3ff] drop-shadow-[0_0_10px_#00f3ff]">
          NEON SYNTH
        </div>
        <div className="flex gap-[15px] sm:gap-[40px] text-[12px] sm:text-[14px] uppercase tracking-[1px] items-center">
          <div className="text-white">SCORE<span className="text-[#39ff14] font-bold ml-2">{gameState.score.toString().padStart(4, '0')}</span></div>
          <div className="text-white">LEVEL<span className="text-[#39ff14] font-bold ml-2">{(Math.floor(gameState.score / 5) + 1).toString().padStart(2, '0')}</span></div>
        </div>
      </header>

      {/* Main Game Segment */}
      <main id="game-section" className="z-10 flex-1 flex flex-col items-center justify-center w-full max-w-4xl mx-auto min-h-0">
        <div id="game-inner-container" className="flex flex-col items-center gap-3 w-full h-full justify-center">

          {/* Game Board container */}
          <div 
             id="snake-game-board"
             ref={gameRef}
             tabIndex={0}
             onClick={() => gameRef.current?.focus()}
             onTouchStart={handleTouchStart}
             onTouchEnd={handleTouchEnd}
             className="w-[90vw] max-h-[100%] max-w-[500px] aspect-square relative bg-black/40 border-2 border-white/10 rounded-[24px] outline-none ring-0 overflow-hidden cursor-crosshair group p-[10px]"
          >
             {/* Entities */}
             <div className="relative w-full h-full overflow-hidden">
             {gameState.snake.map((segment, idx) => (
                <div 
                  key={idx}
                  className={`absolute w-[5%] h-[5%] rounded-[2px] transition-all duration-[50ms] ${
                     idx === 0 
                     ? 'bg-white shadow-[0_0_15px_#fff] z-30' 
                     : 'bg-[#39ff14] shadow-[0_0_10px_#39ff14] z-20'
                  }`}
                  style={{ left: `${segment.x * 5}%`, top: `${segment.y * 5}%`, transform: 'scale(0.95)' }}
                />
             ))}

             <div 
                className="absolute w-[5%] h-[5%] bg-[#ff007f] rounded-full shadow-[0_0_15px_#ff007f] z-10"
                style={{ left: `${gameState.food.x * 5}%`, top: `${gameState.food.y * 5}%`, transform: 'scale(0.95)' }}
             />

             {/* Overlays */}
             {(!gameState.isStarted || gameState.gameOver) && (
               <div className="absolute inset-0 bg-transparent flex flex-col items-center justify-center z-40 backdrop-blur-[4px]">
                 {gameState.gameOver ? (
                   <>
                     <h2 className="text-3xl font-black text-[#ff007f] tracking-wider drop-shadow-[0_0_10px_#ff007f] mb-2">CRASHED</h2>
                     <p className="text-white font-mono mb-6">FINAL SCORE: {gameState.score.toString().padStart(4, '0')}</p>
                     <button 
                       id="reboot-game-btn"
                       onClick={startGame}
                       className="flex items-center gap-2 px-6 py-3 bg-white/5 border border-white/20 text-white rounded-[12px] hover:bg-white/10 transition-colors shadow-[0_0_15px_rgba(255,255,255,0.05)] hover:shadow-[0_0_20px_rgba(255,255,255,0.1)] font-mono"
                     >
                       <RotateCcw className="w-4 h-4" /> REBOOT_SYS
                     </button>
                   </>
                 ) : (
                   <button 
                     id="initiate-game-btn"
                     onClick={startGame}
                     className="flex items-center gap-2 px-8 py-4 bg-white/10 text-white font-bold font-mono tracking-widest rounded-[12px] hover:bg-white/20 transition-colors border border-white/20 shadow-[0_0_20px_rgba(255,255,255,0.1)] hover:shadow-[0_0_30px_rgba(255,255,255,0.2)]"
                   >
                     <Play className="w-5 h-5" fill="currentColor" /> INITIATE LINK
                   </button>
                 )}
               </div>
             )}
             
             {/* Indicator if Game lacks focus */}
             {gameState.isStarted && !gameState.gameOver && (
                <div className="absolute inset-0 border-2 border-transparent group-focus-within:border-[#00f3ff]/30 pointer-events-none rounded-[20px] transition-colors duration-300 z-30" />
             )}
             </div>
          </div>
          
          <div className="text-white/60 text-[11px] sm:text-xs mt-1 uppercase tracking-[2px] text-center max-w-[300px] leading-[1.6]">
            {gameState.isStarted && !gameState.gameOver ? "Use WASD/Arrows to move. Swipe on mobile." : "System suspended."}
          </div>
        </div>
      </main>

      {/* Footer: Music Player */}
      <footer id="music-player-footer" className="z-10 w-full shrink-0 flex flex-col md:flex-row items-center justify-between px-4 sm:px-[30px] py-4 bg-white/5 backdrop-blur-[20px] border border-white/10 rounded-[24px] gap-4 mt-4">
        
        {/* Track Info */}
        <div className="flex items-center gap-4 w-full md:w-[250px] shrink-0 min-w-0">
           <div className="w-[48px] h-[48px] rounded-[6px] flex-shrink-0 opacity-60 flex items-center justify-center overflow-hidden relative" style={{ background: 'linear-gradient(45deg, #ff007f, #39ff14)' }}>
             <div className="absolute bottom-1 right-1 flex items-end gap-[2px] h-4 w-5 shrink-0">
               {[...Array(4)].map((_, i) => (
                  <div 
                    key={i} 
                    className={`w-[2px] bg-white rounded-t-[1px] transition-all duration-200 ${isPlaying ? 'animate-visualizer' : 'h-[3px]'}`}
                    style={{ animationDelay: `${i * 0.15}s` }}
                  />
               ))}
             </div>
           </div>
           <div className="flex flex-col min-w-0">
             <div className="text-white font-bold text-[14px] leading-tight truncate">
               {TRACKS[currentTrackIndex].title}
             </div>
             <div className="text-white/50 text-[11px] truncate uppercase tracking-wide">
               {TRACKS[currentTrackIndex].author}
             </div>
           </div>
        </div>

        {/* Core Controls */}
        <div id="music-core-controls" className="flex-1 w-full max-w-xl shrink-1 flex items-center justify-center gap-4 sm:gap-[25px]">
          <button 
            id="track-skip-back-btn"
            onClick={() => setCurrentTrackIndex(p => p === 0 ? TRACKS.length - 1 : p - 1)}
            className="text-white/80 hover:text-white focus:outline-none transition-colors border-none bg-transparent cursor-pointer"
          >
            <SkipBack className="w-5 h-5 fill-current" />
          </button>
          <button 
            id="track-play-pause-btn"
            onClick={() => setIsPlaying(p => !p)}
            className="w-[50px] h-[50px] shrink-0 flex items-center justify-center focus:outline-none bg-white text-black rounded-full hover:scale-105 transition-transform shadow-[0_0_20px_rgba(255,255,255,0.3)]"
          >
            {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ml-[2px]" />}
          </button>
          <button 
            id="track-skip-forward-btn"
            onClick={() => setCurrentTrackIndex(p => (p + 1) % TRACKS.length)}
            className="text-white/80 hover:text-white focus:outline-none transition-colors border-none bg-transparent cursor-pointer"
          >
            <SkipForward className="w-5 h-5 fill-current" />
          </button>
          
          <div className="flex-1 hidden md:block">
            <AudioProgressBar audioRef={audioRef} isPlaying={isPlaying} />
          </div>
        </div>

        {/* Secondary Controls (Volume) */}
        <div id="volume-controls" className="flex items-center justify-end w-full md:w-[250px] shrink-0 gap-[15px] opacity-70 text-[12px] hidden sm:flex">
           <span>VOL</span>
           <button id="volume-mute-btn" onClick={() => setIsMuted(!isMuted)} className="text-white focus:outline-none bg-transparent border-none cursor-pointer">
              {isMuted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
           </button>
           <div className="relative w-[80px] h-[4px] bg-white/10 rounded-[2px] flex items-center border border-white/20">
             <div className="absolute h-[4px] bg-[#00f3ff] rounded-[2px] shadow-[0_0_10px_#00f3ff] pointer-events-none" style={{ width: `${(isMuted ? 0 : volume) * 100}%` }} />
             <input 
               id="volume-slider-input"
               type="range" 
               min={0} max={1} step={0.01} 
               value={isMuted ? 0 : volume}
               onChange={(e) => {
                 const val = parseFloat(e.target.value);
                 setVolume(val);
                 if (val > 0) setIsMuted(false);
               }}
               className="w-full absolute inset-0 opacity-0 cursor-pointer m-0 appearance-none h-full"
             />
           </div>
        </div>
      </footer>

      {/* Hidden Audio */}
      <audio 
        ref={audioRef} 
        src={TRACKS[currentTrackIndex].url} 
        onEnded={handleTrackEnd}
        preload="auto"
      />
    </div>
  );
}
