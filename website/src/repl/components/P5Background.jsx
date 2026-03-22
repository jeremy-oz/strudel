import { useEffect, useRef } from 'react';
import Worker from './p5bg.worker.js?worker';

export default function P5Background() {
  const canvasRef = useRef();

  useEffect(() => {
    const canvas = canvasRef.current;
    const offscreen = canvas.transferControlToOffscreen();
    const worker = new Worker();
    worker.postMessage({ type: 'init', canvas: offscreen }, [offscreen]);

    const onResize = () => {
      worker.postMessage({ type: 'resize', width: window.innerWidth, height: window.innerHeight });
    };
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      worker.terminate();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      width={window.innerWidth}
      height={window.innerHeight}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        zIndex: -1,
        pointerEvents: 'none',
      }}
    />
  );
}
