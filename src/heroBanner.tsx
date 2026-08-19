import React, { useEffect, useMemo, useState } from 'react';
import type { Product } from './types';

const money = (value: number) => `₹${Math.round(value).toLocaleString('en-IN')}`;

type Slide = {
  id: number;
  eyebrow: string;
  titleA: string;
  titleB: string;
  sub: string;
  cta: string;
  ctaAlt: string;
  onCta: () => void;
  onCtaAlt: () => void;
  theme: 'lavender' | 'champagne' | 'rose';
  tag: string;
};

const useProductByFlag = (products: Product[], flag: keyof Pick<Product, 'isFeatured' | 'isBestSeller' | 'isNewArrival'>, fallback: number) => {
  const found = products.find((p) => p[flag]);
  return found ?? products[fallback] ?? products[0];
};

export const HeroBanner = ({ products, onShop, onGifts, onOffers }: { products: Product[]; onShop: () => void; onGifts: () => void; onOffers: () => void }) => {
  const [index, setIndex] = useState(0);
  const featured = useProductByFlag(products, 'isFeatured', 0);
  const best = useProductByFlag(products, 'isBestSeller', 1);
  const fresh = useProductByFlag(products, 'isNewArrival', 2);

  const slides: Slide[] = useMemo(
    () => [
      {
        id: 1,
        eyebrow: 'Jewellery & accessories',
        titleA: 'Festive sparkle,',
        titleB: 'elegantly yours.',
        sub: `Statement pieces starting at ${money(349)}. Curated for celebrations and everyday shine.`,
        cta: 'Shop Jewellery',
        ctaAlt: 'See offers',
        onCta: onShop,
        onCtaAlt: onOffers,
        theme: 'lavender',
        tag: 'Up to 50% off',
      },
      {
        id: 2,
        eyebrow: 'Thoughtful gifting',
        titleA: 'Make every gift',
        titleB: 'memory-worthy.',
        sub: `Gift-ready packaging, keepsake notes, and picks loved by thousands — from ${money(best?.price ?? 499)}.`,
        cta: 'Gift Ideas ✿',
        ctaAlt: 'Shop collection',
        onCta: onGifts,
        onCtaAlt: onShop,
        theme: 'champagne',
        tag: 'Pan-India delivery',
      },
      {
        id: 3,
        eyebrow: 'Just arrived',
        titleA: 'New in,',
        titleB: 'fresh pick.',
        sub: `The latest ${fresh?.name ?? 'Tulip picks'} and more, ready for your everyday stories.`,
        cta: 'New Arrivals',
        ctaAlt: 'Shop collection',
        onCta: onShop,
        onCtaAlt: onShop,
        theme: 'rose',
        tag: 'New season',
      },
    ],
    [best, fresh, onGifts, onOffers, onShop],
  );

  const active = slides[index];

  useEffect(() => {
    const id = setInterval(() => setIndex((v) => (v + 1) % slides.length), 6000);
    return () => clearInterval(id);
  }, [slides.length]);

  const slideImages = [featured, best, fresh];

  return (
    <section className="hero-banner" aria-label="Tulip featured offers">
      <div className="hero-banner-track">
        {slides.map((slide, i) => {
          const isActive = i === index;
          const img = slideImages[i];
          return (
            <div key={slide.id} className={`hero-banner-slide hero-banner-${slide.theme} ${isActive ? 'active' : ''}`} aria-hidden={!isActive}>
              <div className="hero-banner-inner container">
                <div className="hero-banner-copy">
                  <p className="hero-banner-tag">{slide.tag}</p>
                  <p className="hero-banner-eyebrow">{slide.eyebrow}</p>
                  <h1>
                    <span>{slide.titleA}</span>
                    <em>{slide.titleB}</em>
                  </h1>
                  <p className="hero-banner-sub">{slide.sub}</p>
                  <div className="hero-banner-actions">
                    <button className="btn-hero3d" onClick={slide.onCta}>{slide.cta} <em>→</em></button>
                    <button className="btn-hero3d-ghost" onClick={slide.onCtaAlt}>{slide.ctaAlt}</button>
                  </div>
                  <div className="hero-banner-trust">
                    <span>★ 4.8 rating</span>
                    <span>✦ 5M+ gift boxes</span>
                    <span>⇢ Free delivery above ₹499</span>
                  </div>
                </div>
                <div className="hero-banner-visual">
                  <div className="hero-banner-float-card">✦ Gift-ready</div>
                  <div className="hero-banner-card card">
                    {img?.images?.[0] ? <img src={img.images[0]} alt={img?.name ?? 'Tulip selection'} loading={i === 0 ? 'eager' : 'lazy'} /> : null}
                    <div className="hero-banner-card-meta">
                      <strong>{img?.name ?? 'Tulip pick'}</strong>
                      <span>{money(img?.price ?? 0)}</span>
                    </div>
                  </div>
                  <div className="hero-banner-dots">
                    {slides.map((s, dotIndex) => (
                      <button key={s.id} className={dotIndex === index ? 'active' : ''} onClick={() => setIndex(dotIndex)} aria-label={`Slide ${dotIndex + 1}`} />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

export const OfferStrip = ({ onOffers }: { onOffers: () => void }) => {
  const offers = [
    { icon: '◈', title: 'Flat ₹200 off', sub: 'On orders above ₹1,299' },
    { icon: '✿', title: '10% off', sub: 'With code TULIP10' },
    { icon: '⇢', title: 'Free delivery', sub: 'Above ₹499' },
    { icon: '✦', title: 'Gift wrap', sub: 'On every order' },
  ];
  return (
    <section className="container offer-strip" aria-label="Top offers">
      <div className="offer-strip-inner">
        {offers.map((offer) => (
          <button key={offer.title} className="offer-tile" onClick={onOffers}>
            <span className="offer-tile-icon">{offer.icon}</span>
            <span className="offer-tile-text"><strong>{offer.title}</strong><small>{offer.sub}</small></span>
          </button>
        ))}
      </div>
    </section>
  );
};

export const PromoTiles = ({ onOpen }: { onOpen: (path: string) => void }) => {
  const tiles = [
    { title: 'New Season Edit', sub: 'Fresh drops, hand-picked', tag: 'New arrivals', path: '/collection/new-arrivals', theme: 'lavender' },
    { title: 'Gift Favourites', sub: 'Loved by thousands of shoppers', tag: 'Best sellers', path: '/collection/best-sellers', theme: 'champagne' },
    { title: 'Clearance Edit', sub: 'Incredible markdowns', tag: 'Up to 40% off', path: '/offers', theme: 'rose' },
  ];
  return (
    <section className="container promo-tiles reveal" data-reveal aria-label="Featured collections">
      {tiles.map((tile) => (
        <button key={tile.title} className={`promo-tile promo-tile-${tile.theme}`} onClick={() => onOpen(tile.path)}>
          <span className="promo-tile-tag">{tile.tag}</span>
          <strong>{tile.title}</strong>
          <span className="promo-tile-sub">{tile.sub}</span>
          <em aria-hidden="true">Explore →</em>
        </button>
      ))}
    </section>
  );
};

export const TrustBand = () => {
  const stats = [
    { value: '400+', label: 'Cities served' },
    { value: '5M+', label: 'Gift boxes delivered' },
    { value: '4.8★', label: 'Average rating' },
    { value: '100%', label: 'Secure checkout' },
  ];
  return (
    <section className="container trust-band reveal" data-reveal aria-label="Tulip stats">
      {stats.map((stat) => (
        <div key={stat.label} className="trust-stat">
          <strong>{stat.value}</strong>
          <span>{stat.label}</span>
        </div>
      ))}
    </section>
  );
};