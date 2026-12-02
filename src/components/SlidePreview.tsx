import { useEffect, useRef, useState } from 'react';
import type { DeckSpec, Slide } from '../lib/model';
import SlideCanvas from './SlideCanvas';

const BASE_W = 960;
const BASE_H = 540;

export default function SlidePreview({ slide, deck }: { slide: Slide; deck: DeckSpec }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(320);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setWidth(el.clientWidth || 320);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const scale = width / BASE_W;

  return (
    <div className="slide-thumb" ref={ref} style={{ height: BASE_H * scale }}>
      <div className="slide-canvas" style={{ transform: `scale(${scale})`, width: BASE_W, height: BASE_H }}>
        <SlideCanvas slide={slide} deck={deck} />
      </div>
    </div>
  );
}
