import React, { useEffect, useRef, useState } from 'react';
import { GeminiLiveService } from '../services/geminiLive';
import { VideoOff, Camera } from 'lucide-react';

interface CameraFeedProps {
  service: GeminiLiveService | null;
  isAiActive: boolean;
  onCameraReady: (ready: boolean) => void;
}

const CameraFeed: React.FC<CameraFeedProps> = ({ service, isAiActive, onCameraReady }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const intervalRef = useRef<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [streamReady, setStreamReady] = useState(false);

  // 1. Initialize Camera Immediately
  useEffect(() => {
    const startCamera = async () => {
      try {
        console.log("Requesting camera access...");
        const stream = await navigator.mediaDevices.getUserMedia({ 
          video: { 
            facingMode: 'user',
            width: { ideal: 640 },
            height: { ideal: 480 },
            frameRate: { ideal: 30 }
          } 
        });
        
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          // Wait for video to actually load data
          videoRef.current.onloadedmetadata = () => {
            videoRef.current?.play().catch(e => console.error("Play error:", e));
            setStreamReady(true);
            onCameraReady(true);
          };
        }
        setError(null);
      } catch (err: any) {
        console.error("Error accessing camera:", err);
        setError("Camera access denied or unavailable. Please allow camera permissions.");
        onCameraReady(false);
      }
    };

    startCamera();

    // Cleanup
    return () => {
      if (videoRef.current?.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  // 2. Send Frames to Gemini when AI is Active
  useEffect(() => {
    if (!isAiActive || !service || !streamReady) {
      if (intervalRef.current) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    // Send frames ~5 times per second (200ms)
    intervalRef.current = window.setInterval(() => {
      if (videoRef.current && canvasRef.current) {
        const ctx = canvasRef.current.getContext('2d');
        const vid = videoRef.current;
        
        if (ctx && vid.readyState >= 2) { // HAVE_CURRENT_DATA
          canvasRef.current.width = vid.videoWidth;
          canvasRef.current.height = vid.videoHeight;
          
          // Draw exact video frame to canvas (no mirroring here to simplify coordinate mapping for now)
          // We will handle mirroring visually in CSS only.
          ctx.drawImage(vid, 0, 0, vid.videoWidth, vid.videoHeight);

          // Convert to base64
          const base64 = canvasRef.current.toDataURL('image/jpeg', 0.5).split(',')[1];
          service.sendFrame(base64);
        }
      }
    }, 200); 

    return () => {
      if (intervalRef.current) window.clearInterval(intervalRef.current);
    };
  }, [isAiActive, service, streamReady]);

  if (error) {
    return (
      <div className="fixed inset-0 bg-zinc-900 flex flex-col items-center justify-center text-red-400 p-6 text-center z-0">
        <VideoOff size={48} className="mb-4" />
        <h2 className="text-xl font-bold mb-2">Camera Error</h2>
        <p>{error}</p>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 w-full h-full -z-10 bg-black">
      {/* Video is always rendered if available */}
      <video 
        ref={videoRef} 
        muted 
        playsInline 
        className={`w-full h-full object-cover scale-x-[-1] transition-opacity duration-700 ${streamReady ? 'opacity-100' : 'opacity-0'}`}
      />
      {!streamReady && !error && (
        <div className="absolute inset-0 flex items-center justify-center text-white/30">
          <Camera className="animate-pulse w-12 h-12" />
        </div>
      )}
      <canvas ref={canvasRef} className="hidden" />
      <div className="absolute inset-0 bg-black/40 pointer-events-none"></div>
    </div>
  );
};

export default CameraFeed;