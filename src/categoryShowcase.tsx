import React, { useMemo, useRef } from 'react';
import type { Category } from './types';
import { brand } from './data';

type CarouselItem = {
  id: string;
  name: string;
  slug: string;
  emoji?: string;
  image?: string;
};

export const CategoryCarousel = ({ categories, onOpen }: { categories: Category[]; onOpen: (slug: string) => void }) => {
  const trackRef = useRef<HTMLDivElement | null>(null);

  const items = useMemo<CarouselItem[]>(() => {
    const byId = new Map(categories.map((c) => [c.id, c]));
    const out: CarouselItem[] = [];
    const order = ['cat-jewellery', 'cat-earrings', 'cat-necklaces', 'cat-bracelets', 'cat-hair', 'cat-bags', 'cat-watches', 'cat-beauty', 'cat-gifts'];
    for (const id of order) {
      const cat = byId.get(id);
      if (cat) out.push({ id: cat.id, name: cat.name, slug: cat.slug, emoji: cat.emoji, image: cat.image });
    }
    const cute = byId.get('cat-cute');
    const fancy = byId.get('cat-fancy');
    out.push({ id: 'cute-fancy', name: 'Cute & Fancy Items', slug: cute?.slug ?? 'cute-items', emoji: cute?.emoji ?? '✩', image: cute?.image ?? fancy?.image });
    return out;
  }, [categories]);

  const scrollBy = (dir: 1 | -1) => {
    const track = trackRef.current;
    if (!track) return;
    track.scrollBy({ left: dir * Math.round(track.clientWidth * 0.72), behavior: 'smooth' });
  };

  if (!items.length) return null;

  return (
    <section className="circ-carousel container section-gap reveal" data-reveal aria-label="Browse Tulip categories">
      <div className="circ-carousel-head">
        <p className="circ-carousel-eyebrow">{brand.name.toUpperCase()} · CATEGORIES</p>
        <h2>Shop by Category</h2>
        <p>Circular curations of jewellery, accessories, gifts, and everyday elegance.</p>
      </div>
      <div className="circ-carousel-scroll">
        <button className="circ-arrow circ-arrow-prev" onClick={() => scrollBy(-1)} aria-label="Scroll categories left">←</button>
        <div className="circ-carousel-track" ref={trackRef}>
          {items.map((item) => (
            <button key={item.id} className="circ-card" onClick={() => onOpen(`/category/${item.slug}`)} aria-label={`Browse ${item.name}`}>
              <span className="circ-media">
                {item.image ? <img src={item.image} alt={item.name} loading="lazy" /> : <span className="circ-media-fallback">{item.emoji}</span>}
              </span>
              <span className="circ-name">{item.name}</span>
            </button>
          ))}
        </div>
        <button className="circ-arrow circ-arrow-next" onClick={() => scrollBy(1)} aria-label="Scroll categories right">→</button>
      </div>
    </section>
  );
};