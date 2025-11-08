import { useState, useRef, useEffect, useCallback } from 'react';
import { mini } from '@strudel/mini';
import { Fraction } from '@strudel/core';

export function CycleVisualizer({ defaultPattern = 'bd hh*3', autoplay = true }) {
  const [pattern, setPattern] = useState(defaultPattern);
  const [isPlaying, setIsPlaying] = useState(autoplay);
  const [speed, setSpeed] = useState(1);
  const canvasRef = useRef(null);
  const animationRef = useRef(null);
  const startTimeRef = useRef(null);

  // Parse le pattern et extrait les événements
  const parsePattern = useCallback((patternStr) => {
    try {
      // Nettoie le pattern : enlève s(...), note(...), etc.
      let cleanPattern = patternStr.trim();

      // Si le pattern commence par s( ou note( ou similaire, extrait le contenu
      const match = cleanPattern.match(/^(?:s|sound|note|n)\s*\(\s*["'](.+?)["']\s*\)$/);
      if (match) {
        cleanPattern = match[1];
      }

      // Enlève les guillemets extérieurs si présents
      cleanPattern = cleanPattern.replace(/^["']|["']$/g, '');

      const parsed = mini(cleanPattern);
      const haps = parsed.sortHapsByPart().firstCycle();
      return haps.map(hap => ({
        value: hap.value,
        start: hap.part.begin.valueOf(),
        end: hap.part.end.valueOf(),
        duration: hap.part.end.sub(hap.part.begin).valueOf()
      }));
    } catch (error) {
      console.error('Error parsing pattern:', error);
      return [];
    }
  }, []);

  // Dessine la visualisation
  const draw = useCallback((ctx, events, currentTime) => {
    const width = ctx.canvas.width;
    const height = ctx.canvas.height;
    const centerX = width / 2;
    const centerY = height / 2;
    const outerRadius = Math.min(width, height) / 2 - 40;
    const innerRadius = outerRadius * 0.3;

    // Efface le canvas
    ctx.clearRect(0, 0, width, height);

    // Couleurs
    const colors = [
      '#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A',
      '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E2',
      '#F8B739', '#52C9B9', '#E8756F', '#7FC8CC'
    ];

    if (events.length === 0) {
      // Message si aucun événement
      ctx.fillStyle = '#666';
      ctx.font = '20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Entrez un pattern valide', centerX, centerY);
      return;
    }

    // Dessine les sections du cycle
    events.forEach((event, index) => {
      const startAngle = (event.start * 2 * Math.PI) - Math.PI / 2;
      const endAngle = (event.end * 2 * Math.PI) - Math.PI / 2;
      const color = colors[index % colors.length];

      // Dessine la section
      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.arc(centerX, centerY, outerRadius, startAngle, endAngle);
      ctx.lineTo(centerX, centerY);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = '#333';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Dessine le cercle intérieur (pour créer l'effet donut)
      ctx.beginPath();
      ctx.arc(centerX, centerY, innerRadius, 0, 2 * Math.PI);
      ctx.fillStyle = '#1a1a1a';
      ctx.fill();

      // Dessine le label de l'événement
      const midAngle = (startAngle + endAngle) / 2;
      const labelRadius = (outerRadius + innerRadius) / 2;
      const labelX = centerX + Math.cos(midAngle) * labelRadius;
      const labelY = centerY + Math.sin(midAngle) * labelRadius;

      ctx.fillStyle = '#fff';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(event.value), labelX, labelY);

      // Dessine les lignes de division
      ctx.beginPath();
      ctx.moveTo(
        centerX + Math.cos(endAngle) * innerRadius,
        centerY + Math.sin(endAngle) * innerRadius
      );
      ctx.lineTo(
        centerX + Math.cos(endAngle) * outerRadius,
        centerY + Math.sin(endAngle) * outerRadius
      );
      ctx.strokeStyle = '#333';
      ctx.lineWidth = 2;
      ctx.stroke();
    });

    // Dessine le rayon rotatif (playhead)
    if (isPlaying) {
      const currentAngle = (currentTime * 2 * Math.PI) - Math.PI / 2;

      // Rayon principal
      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.lineTo(
        centerX + Math.cos(currentAngle) * outerRadius,
        centerY + Math.sin(currentAngle) * outerRadius
      );
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 4;
      ctx.stroke();

      // Point au bout du rayon
      ctx.beginPath();
      ctx.arc(
        centerX + Math.cos(currentAngle) * outerRadius,
        centerY + Math.sin(currentAngle) * outerRadius,
        8,
        0,
        2 * Math.PI
      );
      ctx.fillStyle = '#fff';
      ctx.fill();
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Dessine le cercle central
    ctx.beginPath();
    ctx.arc(centerX, centerY, 10, 0, 2 * Math.PI);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 2;
    ctx.stroke();

  }, [isPlaying]);

  // Animation loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const events = parsePattern(pattern);

    const animate = (timestamp) => {
      if (!startTimeRef.current) {
        startTimeRef.current = timestamp;
      }

      const elapsed = (timestamp - startTimeRef.current) * speed / 1000;
      const currentTime = elapsed % 1; // Position dans le cycle (0 à 1)

      draw(ctx, events, currentTime);

      if (isPlaying) {
        animationRef.current = requestAnimationFrame(animate);
      }
    };

    if (isPlaying) {
      startTimeRef.current = null;
      animationRef.current = requestAnimationFrame(animate);
    } else {
      draw(ctx, events, 0);
    }

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [pattern, isPlaying, speed, draw, parsePattern]);

  // Gère le redimensionnement du canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const updateSize = () => {
      const size = Math.min(600, window.innerWidth - 40);
      canvas.width = size;
      canvas.height = size;
    };

    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  const handlePatternChange = (e) => {
    setPattern(e.target.value);
    startTimeRef.current = null;
  };

  const togglePlay = () => {
    setIsPlaying(!isPlaying);
    startTimeRef.current = null;
  };

  const handleSpeedChange = (e) => {
    setSpeed(parseFloat(e.target.value));
    startTimeRef.current = null;
  };

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: '20px',
      padding: '20px',
      backgroundColor: '#1a1a1a',
      borderRadius: '12px',
      maxWidth: '640px',
      margin: '0 auto'
    }}>
      <div style={{ width: '100%' }}>
        <label style={{
          display: 'block',
          marginBottom: '8px',
          color: '#fff',
          fontWeight: 'bold',
          fontSize: '16px'
        }}>
          Pattern Mini Notation :
        </label>
        <input
          type="text"
          value={pattern}
          onChange={handlePatternChange}
          style={{
            width: '100%',
            padding: '12px',
            fontSize: '16px',
            fontFamily: 'monospace',
            backgroundColor: '#2a2a2a',
            color: '#fff',
            border: '2px solid #444',
            borderRadius: '6px',
            outline: 'none'
          }}
          onFocus={(e) => e.target.style.borderColor = '#4ECDC4'}
          onBlur={(e) => e.target.style.borderColor = '#444'}
          placeholder='bd hh*3'
        />
      </div>

      <canvas
        ref={canvasRef}
        style={{
          border: '2px solid #333',
          borderRadius: '12px',
          backgroundColor: '#1a1a1a',
          maxWidth: '100%'
        }}
      />

      <div style={{
        display: 'flex',
        gap: '15px',
        alignItems: 'center',
        flexWrap: 'wrap',
        justifyContent: 'center'
      }}>
        <button
          onClick={togglePlay}
          style={{
            padding: '12px 24px',
            fontSize: '16px',
            fontWeight: 'bold',
            backgroundColor: isPlaying ? '#FF6B6B' : '#4ECDC4',
            color: '#fff',
            border: 'none',
            borderRadius: '6px',
            cursor: 'pointer',
            transition: 'background-color 0.2s'
          }}
          onMouseEnter={(e) => e.target.style.opacity = '0.8'}
          onMouseLeave={(e) => e.target.style.opacity = '1'}
        >
          {isPlaying ? '⏸ Pause' : '▶ Lecture'}
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <label style={{ color: '#fff', fontWeight: 'bold' }}>
            Vitesse:
          </label>
          <input
            type="range"
            min="0.25"
            max="3"
            step="0.25"
            value={speed}
            onChange={handleSpeedChange}
            style={{ width: '120px' }}
          />
          <span style={{
            color: '#4ECDC4',
            fontWeight: 'bold',
            minWidth: '40px'
          }}>
            {speed}x
          </span>
        </div>
      </div>

      <div style={{
        color: '#888',
        fontSize: '14px',
        textAlign: 'center',
        maxWidth: '500px'
      }}>
        <p style={{ margin: '8px 0' }}>
          🎵 Essayez différents patterns :
        </p>
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '4px',
          fontFamily: 'monospace',
          fontSize: '13px'
        }}>
          <code style={{ color: '#4ECDC4' }}>bd hh sd hh</code>
          <code style={{ color: '#4ECDC4' }}>bd*4 hh*8</code>
          <code style={{ color: '#4ECDC4' }}>bd!3 sd</code>
          <code style={{ color: '#4ECDC4' }}>[bd sd hh] cp</code>
          <code style={{ color: '#4ECDC4' }}>bd(3,8)</code>
        </div>
      </div>
    </div>
  );
}
