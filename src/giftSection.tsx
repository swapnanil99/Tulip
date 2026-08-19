import React, { useEffect, useRef, useState } from 'react';
import type { Product } from './types';

type GiftSectionProps = {
  products: Product[];
  onShop: () => void;
};

export const GiftSection = ({ products, onShop }: GiftSectionProps) => {
  const sceneRef = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  const pick = (id: string) => products.find((p) => p.id === id);

  const box = pick('prd-gift-luxe-box');
  const necklace = pick('prd-lavender-bloom-necklace');
  const earrings = pick('prd-pearl-drop-earrings');
  const bracelet = pick('prd-celeste-bracelet');
  const bow = pick('prd-rose-satin-bow');
  const tray = pick('prd-lilac-tray');

  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = sceneRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x, y });
  };

  const layerStyle = (depth: number): React.CSSProperties => ({
    transform: `translate3d(${tilt.x * depth * 26}px, ${tilt.y * depth * 22}px, 0)`,
    transition: 'transform .45s cubic-bezier(.22,.61,.36,1)',
  });

  return (
    <section className="container section-gap">
      <div className="gift-section reveal" data-reveal onMouseMove={onMove} onMouseLeave={() => setTilt({ x: 0, y: 0 })}>
        <div className="gift-texture gift-texture-a" aria-hidden="true" />
        <div className="gift-texture gift-texture-b" aria-hidden="true" />
        <div className="gift-section-copy">
          <div className="gift-eyebrow">
            <span className="gift-eyebrow-line" aria-hidden="true" />
            <span>For every occasion</span>
            <span className="gift-eyebrow-line" aria-hidden="true" />
          </div>
          <h2 className="gift-title">Gifting, made effortless.</h2>
          <p className="gift-sub">
            Beautiful gifts, thoughtfully chosen and beautifully presented — for birthdays, anniversaries, celebrations,
            or simply to make someone smile.
          </p>
          <button className="btn-gift" onClick={onShop}>
            <span aria-hidden="true">🎁</span> Shop Gifts <em aria-hidden="true">→</em>
          </button>
        </div>

        <div className="gift-scene" ref={sceneRef} aria-hidden="true">
          <div className="gift-scene-glow" />
          <div className="gift-scene-shadow" />

          <div className="gift-3d-layer gift-3d-back" style={layerStyle(0.3)}>
            {tray?.images?.[0] ? <img className="gift-photo gift-photo-tray" src={tray.images[0]} alt="" loading="lazy" /> : null}
            {bracelet?.images?.[0] ? <img className="gift-photo gift-photo-bracelet" src={bracelet.images[0]} alt="" loading="lazy" /> : null}
          </div>

          <div className="gift-3d-layer gift-3d-glow" style={layerStyle(0.45)}>
            <span className="gift-sparkle gift-sparkle-1" />
            <span className="gift-sparkle gift-sparkle-2" />
            <span className="gift-sparkle gift-sparkle-3" />
            <span className="gift-blossom gift-blossom-1" />
            <span className="gift-blossom gift-blossom-2" />
            <span className="gift-ribbon" />
          </div>

          <div className="gift-3d-layer gift-3d-mid" style={layerStyle(0.6)}>
            {necklace?.images?.[0] ? <img className="gift-photo gift-photo-necklace" src={necklace.images[0]} alt="" loading="lazy" /> : null}
            {earrings?.images?.[0] ? <img className="gift-photo gift-photo-earrings" src={earrings.images[0]} alt="" loading="lazy" /> : null}
            <span className="gift-ring gift-ring-gold" />
            <span className="gift-ring gift-ring-lavender" />
          </div>

          <div className="gift-3d-layer gift-3d-front" style={layerStyle(0.85)}>
            {box?.images?.[0] ? (
              <div className="gift-box-scene">
                <img className="gift-box-photo" src={box.images[0]} alt="" loading="eager" />
                <div className="gift-box-sheen" />
                <span className="gift-bow-sash" aria-hidden="true" />
                <span className="gift-bow-knot" aria-hidden="true" />
              </div>
            ) : null}
            {bow?.images?.[0] ? <img className="gift-photo gift-photo-bow" src={bow.images[0]} alt="" loading="lazy" /> : null}
          </div>
        </div>
      </div>
    </section>
  );
};