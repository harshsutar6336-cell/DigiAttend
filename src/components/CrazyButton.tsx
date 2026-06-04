import React, { useState } from "react";
import { motion } from "motion/react";

interface ClickParticle {
  id: string;
  x: number;
  y: number;
  color: string;
  angle: number;
  distance: number;
  size: number;
}

interface ClickRipple {
  id: string;
  x: number;
  y: number;
}

interface CrazyButtonProps {
  type?: "submit" | "button";
  disabled?: boolean;
  className?: string;
  colorPalette?: "student" | "teacher" | "google" | "danger" | "success" | "accent" | "amber" | "gray";
  children: React.ReactNode;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  title?: string;
}

export function CrazyButton({ 
  type = "submit", 
  disabled, 
  className = "", 
  colorPalette = "student", 
  children, 
  onClick,
  title 
}: CrazyButtonProps) {
  const [particles, setParticles] = useState<ClickParticle[]>([]);
  const [ripples, setRipples] = useState<ClickRipple[]>([]);

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (disabled) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    let colors = ["#3b82f6", "#60a5fa", "#34d399", "#93c5fd", "#ffffff"]; // blue/cyan spectrum (student / info)
    if (colorPalette === "teacher") {
      colors = ["#4f46e5", "#818cf8", "#f472b6", "#a5b4fc", "#ffffff"]; // indigo/purple/pink spectrum
    } else if (colorPalette === "google") {
      colors = ["#4285F4", "#34A853", "#FBBC05", "#EA4335", "#ffffff"]; // google colorful
    } else if (colorPalette === "danger") {
      colors = ["#ef4444", "#f87171", "#fca5a5", "#ffffff"]; // red spectrum
    } else if (colorPalette === "success") {
      colors = ["#10b981", "#34d399", "#6ee7b7", "#ffffff"]; // green spectrum
    } else if (colorPalette === "amber") {
      colors = ["#f59e0b", "#fbbf24", "#fcd34d", "#ffffff"]; // amber/orange spectrum
    } else if (colorPalette === "accent") {
      colors = ["#06b6d4", "#22d3ee", "#67e8f9", "#ffffff"]; // cyan spectrum
    } else if (colorPalette === "gray") {
      colors = ["#6b7280", "#9ca3af", "#d1d5db", "#ffffff"]; // slate/gray spectrum
    }

    const clickId = Math.random().toString(36).substring(2, 9);
    
    // Add ripple
    const newRipple: ClickRipple = { id: clickId, x: clickX, y: clickY };
    setRipples(prev => [...prev, newRipple]);

    // Add explosive physical sparks with a high energy blast count
    const particlesCount = 20;
    const newParticles: ClickParticle[] = Array.from({ length: particlesCount }).map((_, i) => {
      const angle = (i * 360) / particlesCount + (Math.random() * 30 - 15);
      return {
        id: `${clickId}-${i}`,
        x: clickX,
        y: clickY,
        color: colors[Math.floor(Math.random() * colors.length)],
        angle,
        distance: Math.random() * 120 + 60, // crazy wide dispersion out of button bounds for juicy factor
        size: Math.random() * 7 + 4,
      };
    });
    setParticles(prev => [...prev, ...newParticles]);

    if (navigator.vibrate) {
      try {
        navigator.vibrate([20, 10, 20]);
      } catch {}
    }

    if (onClick) {
      onClick(e);
    }

    // Keep state garbage collection smooth
    setTimeout(() => {
      setRipples(prev => prev.filter(r => r.id !== clickId));
    }, 750);

    setTimeout(() => {
      const ids = new Set(newParticles.map(p => p.id));
      setParticles(prev => prev.filter(p => !ids.has(p.id)));
    }, 900);
  };

  const getShadowColor = () => {
    switch (colorPalette) {
      case "student":
        return "0 0 25px rgba(59,130,246,0.45)";
      case "teacher":
        return "0 0 25px rgba(99,102,241,0.45)";
      case "success":
        return "0 0 25px rgba(16,185,129,0.45)";
      case "danger":
        return "0 0 25px rgba(239,68,68,0.45)";
      case "amber":
        return "0 0 25px rgba(245,158,11,0.45)";
      case "accent":
        return "0 0 25px rgba(6,182,212,0.45)";
      default:
        return "0 0 15px rgba(255,255,255,0.15)";
    }
  };

  return (
    <motion.button
      type={type}
      disabled={disabled}
      onClick={handleClick}
      title={title}
      whileHover={{ 
        scale: disabled ? 1 : 1.025, 
        boxShadow: disabled ? "none" : getShadowColor(),
        textShadow: disabled ? "none" : "0 0 8px rgba(255,255,255,0.25)"
      }}
      whileTap={{ 
        scale: disabled ? 1 : 0.94, /* Juicy spring compression! */
        rotate: disabled ? 0 : [0, -1.8, 1.8, 0], /* Wobble effect */ 
      }}
      transition={{ 
        scale: { type: "spring", stiffness: 450, damping: 14 },
        rotate: { type: "tween", duration: 0.25, ease: "easeInOut" },
        boxShadow: { type: "tween", duration: 0.15 }
      }}
      className={`relative overflow-visible cursor-pointer ${className}`}
    >
      <span className="relative z-10 flex items-center justify-center gap-2 w-full">
        {children}
      </span>

      {/* Ripple Animation Layer */}
      {!disabled && ripples.map(r => (
        <motion.span
          key={r.id}
          className="absolute bg-white/40 rounded-full pointer-events-none z-0"
          style={{
            left: r.x,
            top: r.y,
            transform: "translate(-50%, -50%)",
            width: 8,
            height: 8,
          }}
          initial={{ scale: 1, opacity: 0.8 }}
          animate={{ scale: 35, opacity: 0 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
        />
      ))}

      {/* Sparkling particle fountain explosion */}
      {!disabled && particles.map(p => {
        const rad = (p.angle * Math.PI) / 180;
        const tx = Math.cos(rad) * p.distance;
        const ty = Math.sin(rad) * p.distance;
        return (
          <motion.span
            key={p.id}
            className="absolute rounded-full pointer-events-none z-50 shadow-md"
            style={{
              backgroundColor: p.color,
              width: p.size,
              height: p.size,
              left: p.x,
              top: p.y,
              x: 0,
              y: 0,
            }}
            initial={{ scale: 1, opacity: 1, x: 0, y: 0 }}
            animate={{ 
              x: tx, 
              y: ty, 
              scale: 0, 
              opacity: 0 
            }}
            transition={{ 
              duration: 0.85, 
              ease: [0.1, 0.8, 0.3, 1] 
            }}
          />
        );
      })}
    </motion.button>
  );
}
