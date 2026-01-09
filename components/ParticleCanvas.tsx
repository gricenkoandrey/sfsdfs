import React, { useEffect, useRef } from 'react';
import { InteractionMode, InteractionState } from '../types';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  baseX: number;
  baseY: number;
}

interface ParticleCanvasProps {
  interaction: InteractionState;
  colorTheme: string;
}

const ParticleCanvas: React.FC<ParticleCanvasProps> = ({ interaction, colorTheme }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  const animationFrameRef = useRef<number>(0);

  // Initialize Particles
  useEffect(() => {
    const initParticles = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      
      const width = canvas.width = window.innerWidth;
      const height = canvas.height = window.innerHeight;
      
      const particles: Particle[] = [];
      
      // HARDCORE MODE: Massively increased particle count
      // Desktop: 4000 particles (was 800)
      // Mobile: 1500 particles (was 300)
      const particleCount = width < 768 ? 1500 : 4000; 

      for (let i = 0; i < particleCount; i++) {
        const x = Math.random() * width;
        const y = Math.random() * height;
        particles.push({
          x,
          y,
          vx: (Math.random() - 0.5) * 2,
          vy: (Math.random() - 0.5) * 2,
          size: Math.random() * 1.5 + 0.5, // Slightly smaller for better swarm effect
          color: colorTheme,
          baseX: x,
          baseY: y
        });
      }
      particlesRef.current = particles;
    };

    initParticles();
    window.addEventListener('resize', initParticles);
    return () => window.removeEventListener('resize', initParticles);
  }, [colorTheme]);

  // Animation Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const animate = () => {
      if (!canvas) return;
      
      // Clear Previous Frame with a Fade Effect
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0, 0, 0, 0.15)'; // Slightly faster fade for clarity with high particle count
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      
      ctx.globalCompositeOperation = 'source-over';

      const { x: targetNormX, y: targetNormY } = interaction.position;
      const targetX = targetNormX * canvas.width;
      const targetY = targetNormY * canvas.height;
      
      particlesRef.current.forEach((p) => {
        // Physics logic
        let dx = targetX - p.x;
        let dy = targetY - p.y;
        let distance = Math.sqrt(dx * dx + dy * dy);
        let forceDirectionX = dx / distance;
        let forceDirectionY = dy / distance;
        
        // Interaction radius
        const maxDistance = 400; // Increased radius
        let force = 0;

        if (distance < maxDistance && interaction.isActive) {
           force = (maxDistance - distance) / maxDistance;
           
           if (interaction.mode === InteractionMode.REPULSE) {
             const directionX = forceDirectionX * force * -30;
             const directionY = forceDirectionY * force * -30;
             p.vx += directionX;
             p.vy += directionY;
           } else if (interaction.mode === InteractionMode.ATTRACT) {
             const directionX = forceDirectionX * force * 4;
             const directionY = forceDirectionY * force * 4;
             p.vx += directionX;
             p.vy += directionY;
           }
        }

        // Friction
        p.vx *= 0.92; // Slightly higher drag to control the chaos
        p.vy *= 0.92;

        // Wander logic
        if (!interaction.isActive || distance > maxDistance) {
           p.vx += (Math.random() - 0.5) * 0.2;
           p.vy += (Math.random() - 0.5) * 0.2;
        }

        p.x += p.vx;
        p.y += p.vy;

        // Wrap around screen
        if (p.x < 0) { p.x = canvas.width; p.vx *= -1; }
        if (p.x > canvas.width) { p.x = 0; p.vx *= -1; }
        if (p.y < 0) { p.y = canvas.height; p.vy *= -1; }
        if (p.y > canvas.height) { p.y = 0; p.vy *= -1; }

        // Draw Particle
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
      });

      // Draw Interaction Point Indicator
      if (interaction.isActive) {
        ctx.beginPath();
        ctx.strokeStyle = interaction.mode === InteractionMode.REPULSE ? 'rgba(255, 68, 68, 0.8)' : 'rgba(0, 255, 255, 0.8)';
        ctx.lineWidth = 4;
        ctx.arc(targetX, targetY, 30, 0, Math.PI * 2);
        ctx.stroke();

        // Crosshair
        ctx.beginPath();
        ctx.moveTo(targetX - 10, targetY);
        ctx.lineTo(targetX + 10, targetY);
        ctx.moveTo(targetX, targetY - 10);
        ctx.lineTo(targetX, targetY + 10);
        ctx.stroke();
      }

      animationFrameRef.current = requestAnimationFrame(animate);
    };

    animate();

    return () => cancelAnimationFrame(animationFrameRef.current);
  }, [interaction, colorTheme]);

  return (
    <canvas 
      ref={canvasRef} 
      className="absolute inset-0 w-full h-full z-10 pointer-events-none"
    />
  );
};

export default ParticleCanvas;