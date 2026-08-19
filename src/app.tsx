import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { brand, collections, defaultCategories, defaultCoupons, defaultProducts, defaultReviews } from './data';
import { HeroBanner, OfferStrip, PromoTiles, TrustBand } from './heroBanner';
import { GiftSection } from './giftSection';
import { CategoryCarousel } from './categoryShowcase';
import { buildProductWhatsAppMessage, buildWhatsAppLink, orderInvoiceNumber, startRazorpayPayment } from './lib/integrations';
import { setSeo } from './lib/seo';
import { storage } from './lib/storage';
import type { AppState, CartItem, Category, Order, Product, Review, Variant } from './types';

type AppContextValue = {
  state: AppState;
  navigate: (path: string) => void;
  path: string;
  query: URLSearchParams;
  actions: {
    addToCart: (productId: string, variantId?: string) => void;
    updateCartQuantity: (itemId: string, delta: number) => void;
    removeFromCart: (itemId: string) => void;
    saveForLater: (itemId: string) => void;
    toggleWishlist: (productId: string) => void;
    recordView: (productId: string) => void;
    addReview: (review: Omit<Review, 'id' | 'createdAt' | 'helpful' | 'verified'>) => void;
    applyCoupon: (code: string) => void;
    placeOrder: (payload: { address: string; pincode: string; paymentMethod: string; gift: any; couponCode?: string }) => Promise<Order | null>;
    updateCategories: (next: Category[]) => void;
    updateProducts: (next: Product[]) => void;
    updatePage: (slug: string, page: { title: string; body: string }) => void;
    pushNotification: (title: string, body: string) => void;
  };
  auth: {
    user: { name: string; email: string; phone: string } | null;
    signInDemo: (user: { name: string; email: string; phone: string }) => void;
    signOut: () => void;
  };
  quickView: Product | null;
  openQuickView: (product: Product) => void;
  closeQuickView: () => void;
};

const AppContext = createContext<AppContextValue | null>(null);

const money = (value: number) => `₹${Math.round(value).toLocaleString('en-IN')}`;
const pct = (value: number) => `${Math.round(value)}%`;
const slugify = (value: string) => value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
const range = (min: number, max: number) => `${money(min)} - ${money(max)}`;

const defaultPages = {
  about: {
    title: 'About Tulip',
    body: 'Tulip is a premium yet approachable Indian shopping destination for jewellery, accessories, gift items, home decoration, and elegant cute-fancy essentials. Our vision is to make thoughtful gifting and everyday sparkle feel luxurious, warm, and accessible.',
  },
  contact: {
    title: 'Contact Us',
    body: 'For support, product help, wholesale queries, or order updates, reach Tulip via WhatsApp, email, or the contact form. We respond with care and clarity.',
  },
  privacy: {
    title: 'Privacy Policy',
    body: 'Tulip stores only the data needed to process orders, support customers, and improve shopping experience. Payment details are handled securely by Razorpay and are never stored in Firebase.',
  },
  terms: {
    title: 'Terms & Conditions',
    body: 'By using Tulip, you agree to our product availability, pricing, offer, and service terms. Tulip may update policies, promotions, and catalogue information as needed.',
  },
  shipping: {
    title: 'Shipping Policy',
    body: 'Tulip ships pan-India. Orders above ₹499 qualify for free delivery. Delivery estimates are shown at product and checkout level using pin code aware calculations.',
  },
  returns: {
    title: 'Return / Refund Policy',
    body: 'Tulip keeps the return and refund policy editable because the final policy is not yet decided. Future admin updates can define category-specific rules and timelines.',
  },
  faq: {
    title: 'Frequently Asked Questions',
    body: 'Find answers on orders, delivery, payment methods, coupons, gifting, reviews, and account support. Tulip keeps checkout simple and secure.',
  },
  disclaimer: {
    title: 'Disclaimer',
    body: 'Product visuals are demo-grade and replaceable from Admin. Promotions, delivery windows, and availability are subject to operational updates.',
  },
};

const seedState = (): AppState => ({
  catalogVersion: 5,
  categories: defaultCategories,
  products: defaultProducts,
  reviews: defaultReviews,
  coupons: defaultCoupons,
  pages: defaultPages,
  cart: [],
  wishlist: ['prd-gold-twist-watch', 'prd-pearl-drop-earrings'],
  recentlyViewed: ['prd-pearl-drop-earrings', 'prd-gift-luxe-box', 'prd-luna-hair-band'],
  orders: [
    {
      id: 'ord-1001',
      placedAt: '2026-08-11',
      status: 'Delivered',
      items: [{ id: 'item-1', productId: 'prd-pearl-drop-earrings', quantity: 1 }],
      couponCode: 'TULIP10',
      subtotal: 999,
      discount: 100,
      deliveryFee: 0,
      tax: 0,
      total: 899,
      address: 'Kolkata, West Bengal',
      tracking: 'TLP-DEL-1001',
      paymentMethod: 'UPI',
      isGift: true,
    },
  ],
  notifications: [
    { id: 'n1', title: 'Welcome to Tulip', body: 'Enjoy a premium shopping experience with editable offers and gifts.', time: 'Today' },
    { id: 'n2', title: 'Free delivery unlocked', body: 'Orders above ₹499 qualify for free delivery.', time: 'Today' },
  ],
  settings: {
    tagline: brand.tagline,
    whatsappNumber: '919999999999',
    instagramUrl: 'https://www.instagram.com/tulip_7_4_6/',
    welcomeOffer: 'Get ₹200 off on your first order with WELCOME200.',
    supportEmail: 'support@tulip.in',
  },
});

const loadState = (): AppState => {
  const stored = storage.get<AppState | null>('tulip-state', null);
  const seed = seedState();
  if (!stored) return seed;
  return {
    ...seed,
    ...stored,
    categories: stored.catalogVersion === seed.catalogVersion && stored.categories?.length ? stored.categories : seed.categories,
    products: stored.catalogVersion === seed.catalogVersion && stored.products?.length ? stored.products : seed.products,
    catalogVersion: seed.catalogVersion,
    reviews: stored.reviews?.length ? stored.reviews : seed.reviews,
    coupons: stored.coupons?.length ? stored.coupons : seed.coupons,
    pages: stored.pages ?? seed.pages,
    cart: stored.cart ?? seed.cart,
    wishlist: stored.wishlist ?? seed.wishlist,
    recentlyViewed: stored.recentlyViewed ?? seed.recentlyViewed,
    orders: stored.orders ?? seed.orders,
    notifications: stored.notifications ?? seed.notifications,
    settings: { ...seed.settings, ...(stored.settings ?? {}) },
  };
};

const useApp = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('AppContext missing');
  return ctx;
};

const useRouter = () => {
  const [path, setPath] = useState(window.location.pathname + window.location.search);
  useEffect(() => {
    const onPop = () => setPath(window.location.pathname + window.location.search);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const navigate = (to: string) => {
    if (to === path) return;
    window.history.pushState({}, '', to);
    setPath(to);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  return { path, navigate, query: new URLSearchParams(window.location.search) };
};

const usePWA = () => {
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }
  }, []);
};

const App = () => {
  const [state, setState] = useState<AppState>(() => loadState());
  const [authUser, setAuthUser] = useState<{ name: string; email: string; phone: string } | null>(() => storage.get('tulip-auth', null));
  const [quickView, setQuickView] = useState<Product | null>(null);
  const router = useRouter();

  usePWA();

  useEffect(() => {
    storage.set('tulip-state', state);
  }, [state]);

  useEffect(() => {
    storage.set('tulip-auth', authUser);
  }, [authUser]);

  const productsById = useMemo(() => new Map(state.products.map((p) => [p.id, p])), [state.products]);
  const categoriesById = useMemo(() => new Map(state.categories.map((c) => [c.id, c])), [state.categories]);

  const pushNotification = (title: string, body: string) => {
    setState((prev) => ({
      ...prev,
      notifications: [{ id: crypto.randomUUID(), title, body, time: 'Just now' }, ...prev.notifications].slice(0, 8),
    }));
  };

  const addToCart = (productId: string, variantId?: string) => {
    setState((prev) => {
      const existing = prev.cart.find((item) => item.productId === productId && item.variantId === variantId && !item.saved);
      if (existing) {
        return { ...prev, cart: prev.cart.map((item) => (item.id === existing.id ? { ...item, quantity: item.quantity + 1 } : item)) };
      }
      return {
        ...prev,
        cart: [...prev.cart, { id: crypto.randomUUID(), productId, variantId, quantity: 1 }],
      };
    });
    const name = productsById.get(productId)?.name ?? 'Product';
    pushNotification('Added to cart', `${name} was added to your cart.`);
  };

  const updateCartQuantity = (itemId: string, delta: number) => {
    setState((prev) => ({
      ...prev,
      cart: prev.cart
        .map((item) => (item.id === itemId ? { ...item, quantity: item.quantity + delta } : item))
        .filter((item) => item.quantity > 0),
    }));
  };

  const removeFromCart = (itemId: string) => setState((prev) => ({ ...prev, cart: prev.cart.filter((item) => item.id !== itemId) }));
  const saveForLater = (itemId: string) => setState((prev) => ({ ...prev, cart: prev.cart.map((item) => (item.id === itemId ? { ...item, saved: !item.saved } : item)) }));
  const toggleWishlist = (productId: string) => setState((prev) => ({ ...prev, wishlist: prev.wishlist.includes(productId) ? prev.wishlist.filter((id) => id !== productId) : [productId, ...prev.wishlist] }));

  const recordView = (productId: string) => {
    setState((prev) => ({ ...prev, recentlyViewed: [productId, ...prev.recentlyViewed.filter((id) => id !== productId)].slice(0, 10) }));
  };

  const addReview = (review: Omit<Review, 'id' | 'createdAt' | 'helpful' | 'verified'>) => {
    setState((prev) => ({
      ...prev,
      reviews: [{ ...review, id: crypto.randomUUID(), createdAt: new Date().toISOString().slice(0, 10), helpful: 0, verified: true }, ...prev.reviews],
    }));
  };

  const applyCoupon = (code: string) => {
    const coupon = state.coupons.find((c) => c.code.toLowerCase() === code.toLowerCase());
    if (coupon) pushNotification('Coupon applied', `${coupon.code} is ready to use at checkout.`);
    else pushNotification('Coupon not found', 'Try TULIP10 or WELCOME200 for demo checkout.');
  };

  const updateCategories = (next: Category[]) => setState((prev) => ({ ...prev, categories: next }));
  const updateProducts = (next: Product[]) => setState((prev) => ({ ...prev, products: next }));
  const updatePage = (slug: string, page: { title: string; body: string }) => setState((prev) => ({ ...prev, pages: { ...prev.pages, [slug]: page } }));

  const placeOrder = async (payload: { address: string; pincode: string; paymentMethod: string; gift: any; couponCode?: string }) => {
    const cartItems = state.cart.filter((item) => !item.saved);
    if (!cartItems.length) return null;
    const subtotal = cartItems.reduce((sum, item) => sum + getItemTotal(item, productsById), 0);
    const discount = computeCouponDiscount(payload.couponCode ?? '', subtotal, state.coupons);
    const deliveryFee = subtotal - discount >= 499 ? 0 : 49;
    const tax = 0;
    const total = subtotal - discount + deliveryFee + tax;
    const order: Order = {
      id: `ord-${Math.floor(1000 + Math.random() * 9000)}`,
      placedAt: new Date().toISOString().slice(0, 10),
      status: 'Placed',
      items: cartItems,
      couponCode: payload.couponCode,
      subtotal,
      discount,
      deliveryFee,
      tax,
      total,
      address: `${payload.address} | ${payload.pincode}`,
      tracking: `TLP-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
      paymentMethod: payload.paymentMethod,
      isGift: Boolean(payload.gift?.isGift),
    };
    const paymentResult = await startRazorpayPayment(order);
    if (!paymentResult.success) return null;
    setState((prev) => ({
      ...prev,
      orders: [order, ...prev.orders],
      cart: prev.cart.filter((item) => item.saved),
    }));
    pushNotification('Order placed', `Your order ${order.id} is now being prepared.`);
    return order;
  };

  useEffect(() => {
    const current = router.path.split('?')[0];
    const meta = routeMeta(current, state);
    setSeo(meta);
  }, [router.path, state]);

  useEffect(() => {
    if (router.path === '/') recordView('prd-pearl-drop-earrings');
  }, [router.path]);

  const value = {
    state,
    navigate: router.navigate,
    path: router.path,
    query: router.query,
    actions: {
      addToCart,
      updateCartQuantity,
      removeFromCart,
      saveForLater,
      toggleWishlist,
      recordView,
      addReview,
      applyCoupon,
      placeOrder,
      updateCategories,
      updateProducts,
      updatePage,
      pushNotification,
    },
    auth: {
      user: authUser,
      signInDemo: setAuthUser,
      signOut: () => setAuthUser(null),
    },
    quickView,
    openQuickView: setQuickView,
    closeQuickView: () => setQuickView(null),
  } satisfies AppContextValue;

  return (
    <AppContext.Provider value={value}>
      <Shell />
    </AppContext.Provider>
  );
};

const routeMeta = (path: string, state: AppState) => {
  const clean = path.replace(/\/$/, '') || '/';
  if (clean === '/') return { title: 'Tulip | Premium Cute Luxury Shopping', description: brand.tagline, canonical: window.location.origin + '/' };
  if (clean === '/shop') return { title: 'Shop Tulip | Jewellery, Gifts & Accessories', description: 'Browse premium jewellery, accessories, gifts, and elegant home finds at Tulip.', canonical: window.location.origin + '/shop' };
  if (clean.startsWith('/product/')) {
    const slug = clean.split('/').pop() ?? '';
    const product = state.products.find((p) => p.slug === slug);
    return { title: product?.seoTitle ?? `${product?.name ?? 'Product'} | Tulip`, description: product?.seoDescription ?? product?.description ?? brand.tagline, canonical: window.location.origin + clean };
  }
  const page = state.pages[clean.replace('/', '') as keyof typeof state.pages];
  if (page) return { title: `${page.title} | Tulip`, description: page.body, canonical: window.location.origin + clean };
  return { title: `Tulip | ${clean.replace('/', '') || 'Store'}`, description: brand.tagline, canonical: window.location.origin + clean };
};

const Shell = () => {
  const { path } = useApp();
  const route = path.split('?')[0];
  return (
    <div className="app-shell">
      <Header />
      <main className="main-content">{renderRoute(route)}</main>
      <Footer />
      <MobileNav />
      <QuickAssist />
      <QuickViewSheet />
    </div>
  );
};

const renderRoute = (route: string) => {
  if (route === '/') return <HomePage />;
  if (route === '/shop') return <ShopPage />;
  if (route.startsWith('/product/')) return <ProductPage slug={route.split('/').pop() ?? ''} />;
  if (route === '/cart') return <CartPage />;
  if (route === '/wishlist') return <WishlistPage />;
  if (route === '/checkout') return <CheckoutPage />;
  if (route === '/account') return <AccountPage />;
  if (route === '/admin') return <AdminPage />;
  if (route === '/offers') return <OffersPage />;
  if (route.startsWith('/category/')) return <CategoryPage slug={route.split('/').pop() ?? ''} />;
  if (route.startsWith('/collection/')) return <CollectionPage slug={route.split('/').pop() ?? ''} />;
  const key = route.replace('/', '') as keyof typeof defaultPages;
  if (defaultPages[key]) return <StaticPage slug={key} />;
  return <NotFoundPage />;
};

const Header = () => {
  const { navigate, state, query } = useApp();
  const [search, setSearch] = useState(query.get('q') ?? '');
  const cartCount = useMemo(() => state.cart.filter((item) => !item.saved).reduce((sum, item) => sum + item.quantity, 0), [state.cart]);
  const wishCount = state.wishlist.length;
  useEffect(() => setSearch(query.get('q') ?? ''), [query.toString()]);
  return (
    <header className="header">
      <div className="utility-bar">
        <div className="container utility-bar-inner">
          <span className="utility-trust"><em>✦</em> 100% secure checkout · Gift-ready packaging · Pan-India delivery</span>
          <div className="utility-links">
            <button onClick={() => navigate('/faq')} title="Help & FAQ">Help &amp; FAQ</button>
            <button onClick={() => navigate('/contact')} title="Contact">Email us</button>
            <button onClick={() => navigate('/account?tab=orders')} title="Track order">Track order</button>
            <span className="utility-curr">INR ₹</span>
          </div>
        </div>
      </div>
      <div className="nav-bar container">
        <button className="brand" onClick={() => navigate('/')} aria-label="Tulip home">
          <TulipLogo />
          <span>
            <strong>Tulip</strong>
            <small>Premium cute luxury</small>
          </span>
        </button>
        <form
          className="search-bar"
          onSubmit={(e) => {
            e.preventDefault();
            navigate(`/shop?q=${encodeURIComponent(search)}`);
          }}
        >
          <input aria-label="Search Tulip" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search jewellery, gifts, accessories..." />
          <button type="submit">Search</button>
        </form>
        <nav className="desktop-nav">
          <NavButton label="Shop" onClick={() => navigate('/shop')} />
          <NavButton label="Offers" onClick={() => navigate('/offers')} />
          <NavButton label="Account" onClick={() => navigate('/account')} />
          <NavButton label="Admin" onClick={() => navigate('/admin')} />
        </nav>
        <div className="nav-actions">
          <IconButton label={`Wishlist ${wishCount}`} onClick={() => navigate('/wishlist')} icon="♡" badge={wishCount} />
          <IconButton label={`Cart ${cartCount}`} onClick={() => navigate('/cart')} icon="bag" badge={cartCount} />
        </div>
      </div>
    </header>
  );
};

const Footer = () => {
  const { navigate, state } = useApp();
  return (
    <footer className="footer">
      <div className="container footer-guarantee">
        <div className="guarantee-item"><strong>Gift-ready packing</strong><span>Keepsake packaging on every order</span></div>
        <div className="guarantee-item"><strong>Fast pan-India delivery</strong><span>Most cities in 2–6 business days</span></div>
        <div className="guarantee-item"><strong>Secure payments</strong><span>Razorpay-protected checkout</span></div>
        <div className="guarantee-item"><strong>Easy, caring returns</strong><span>Clear and simple return policy</span></div>
      </div>
      <div className="container footer-grid">
        <div>
          <div className="footer-brand">
            <TulipLogo />
            <div>
              <strong>Tulip</strong>
              <p>{state.settings.tagline}</p>
            </div>
          </div>
          <p>Premium jewellery, accessories, gifts, and elegant home details, built for warm gifting and polished daily style.</p>
          <div className="footer-help">
            <button onClick={() => navigate('/contact')}>✉ Email us</button>
            <button onClick={() => navigate('/faq')}>❓ Help &amp; FAQ</button>
          </div>
        </div>
        <FooterLinks title="Shop" links={[['Jewellery', '/category/jewellery'], ['Gift Items', '/category/gift-items'], ['Home Decor', '/category/home-decoration'], ['Cute Items', '/category/cute-items'], ['Fancy Items', '/category/fancy-items']]} navigate={navigate} />
        <FooterLinks title="Company" links={[['About', '/about'], ['Contact', '/contact'], ['FAQ', '/faq'], ['Offers & Coupons', '/offers'], ['Disclaimer', '/disclaimer']]} navigate={navigate} />
        <FooterLinks title="Policy" links={[['Privacy', '/privacy'], ['Terms', '/terms'], ['Shipping', '/shipping'], ['Returns', '/returns']]} navigate={navigate} />
      </div>
      <div className="container footer-bottom">
        <span>INR only · Pan-India delivery · Secure checkout</span>
        <span>Instagram: @tulip_7_4_6</span>
      </div>
    </footer>
  );
};

const FooterLinks = ({ title, links, navigate }: { title: string; links: [string, string][]; navigate: (path: string) => void }) => (
  <div>
    <h4>{title}</h4>
    <div className="footer-links">
      {links.map(([label, href]) => (
        <button key={href} onClick={() => navigate(href)}>{label}</button>
      ))}
    </div>
  </div>
);

const TulipLogo = () => (
  <svg className="logo" viewBox="0 0 64 64" aria-hidden="true">
    <defs>
      <linearGradient id="petal" x1="0" x2="1">
        <stop offset="0%" stopColor="#d9c5ff" />
        <stop offset="100%" stopColor="#b892ff" />
      </linearGradient>
    </defs>
    <path d="M32 10c5 8 12 9 12 20 0 9-6 16-12 24-6-8-12-15-12-24 0-11 7-12 12-20Z" fill="url(#petal)" />
    <path d="M18 18c4 1 6 4 8 10-5 1-10-1-13-5 1-3 2-4 5-5Zm28 0c-4 1-6 4-8 10 5 1 10-1 13-5-1-3-2-4-5-5Z" fill="#f8edf1" />
    <path d="M30 28h4v26h-4z" fill="#b88a2d" />
    <path d="M24 48c4-3 8-3 12 0" stroke="#b88a2d" strokeWidth="2" fill="none" strokeLinecap="round" />
  </svg>
);

const NavButton = ({ label, onClick }: { label: string; onClick: () => void }) => <button className="nav-btn" onClick={onClick}>{label}</button>;
const IconButton = ({ label, onClick, icon, badge }: { label: string; onClick: () => void; icon: string; badge?: number }) => (
  <button className="icon-btn" onClick={onClick} aria-label={label}>
    <span>{icon}</span>
    {badge ? <em>{badge}</em> : null}
  </button>
);

const SectionHeader = ({ eyebrow, title, action, onAction, trailing }: { eyebrow?: string; title: string; action?: string; onAction?: () => void; trailing?: React.ReactNode }) => (
  <div className="section-header">
    <div>
      {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
      <h2>{title}</h2>
    </div>
    <div className="section-header-side">
      {trailing ? trailing : null}
      {action ? <button className="text-link" onClick={onAction}>{action} <em>→</em></button> : null}
    </div>
  </div>
);

const pickDistinct = (items: Product[], used: Set<string>, n = 4) => {
  const out = items.filter((p) => !used.has(p.id)).slice(0, n);
  out.forEach((p) => used.add(p.id));
  return out;
};

const HomePage = () => {
  const { state, navigate } = useApp();
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'));
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('revealed');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [navigate]);
  const { newArrivals, best, editorPicks, clearance } = useMemo(() => {
    const used = new Set<string>();
    const all = state.products;
    const now = Date.now();
    const newArrivals = pickDistinct(all.filter((p) => p.isNewArrival), used);
    const best = pickDistinct(all.filter((p) => p.isBestSeller), used);
    const editorPicks = pickDistinct(all.filter((p) => p.isTrending || p.isFeatured), used);
    const flash = all.filter((p) => p.isFlashSale && new Date(p.flashEndsAt ?? '').getTime() > now);
    const clearance = pickDistinct([...flash, ...[...all].sort((a, b) => discountPct(b) - discountPct(a))], used);
    return { newArrivals, best, editorPicks, clearance };
  }, [state.products]);
  return (
    <div>
      <HeroBanner products={state.products} onShop={() => navigate('/shop')} onGifts={() => navigate('/category/gift-items')} onOffers={() => navigate('/offers')} />
      <OfferStrip onOffers={() => navigate('/offers')} />
      <PromoTiles onOpen={navigate} />
      <CategoryCarousel categories={state.categories} onOpen={(slug) => navigate(`/category/${slug}`)} />
      <ProductShelf eyebrow="Just dropped" title="New Arrivals" items={newArrivals} seeAll="/collection/new-arrivals" />
      <ProductShelf eyebrow="Loved by many" title="Best Sellers" items={best} seeAll="/collection/best-sellers" />
      <ProductShelf eyebrow="Curator's edit" title="Trending &amp; Featured" items={editorPicks} seeAll="/collection/trending" />
      <GiftSection products={state.products} onShop={() => navigate('/category/gift-items')} />
      <ClearanceSection items={clearance} />
      <ReviewsSection />
      <TrustBand />
      <NewsletterSection />
    </div>
  );
};

const ProductShelf = ({ eyebrow = 'Premium edit', title, items, seeAll = '/shop' }: { eyebrow?: string; title: string; items: Product[]; seeAll?: string }) => {
  const { navigate, actions, state } = useApp();
  if (!items.length) return null;
  return (
    <section className="container section-gap reveal" data-reveal>
      <SectionHeader eyebrow={eyebrow} title={title} action="See all" onAction={() => navigate(seeAll)} />
      <div className="product-grid">
        {items.map((product) => (
          <ProductCard key={product.id} product={product} category={state.categories.find((c) => c.id === product.categoryId)} onOpen={() => navigate(`/product/${product.slug}`)} onAdd={() => actions.addToCart(product.id)} onWish={() => actions.toggleWishlist(product.id)} wish={state.wishlist.includes(product.id)} />
        ))}
      </div>
    </section>
  );
};

const ProductCard = ({ product, category, onOpen, onAdd, onWish, wish }: { product: Product; category?: Category; onOpen: () => void; onAdd: () => void; onWish: () => void; wish?: boolean }) => {
  const { openQuickView } = useApp();
  const discount = Math.max(0, Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100));
  return (
    <article className="product-card">
      <button className={`product-media ${product.stock <= 0 ? 'sold-out' : ''}`} onClick={() => openQuickView(product)}>
        <img src={product.images[0]} alt={product.name} loading="lazy" className="media-main" />
        {product.images[1] ? <img src={product.images[1]} alt="" loading="lazy" className="media-hover" aria-hidden="true" /> : null}
        {product.stock <= 0 ? <span className="sold-out-tag">Out of stock</span> : null}
        <div className="product-badges">
          {product.badge ? <span>{product.badge}</span> : null}
          {category ? <span>{category.name}</span> : null}
        </div>
        <span className="media-quickview">Quick View</span>
      </button>
      <div className="product-body">
        <div className="product-head">
          <div>
            <h3 onClick={onOpen}>{product.name}</h3>
            <p>{product.description}</p>
          </div>
          <button className={`wish-btn ${wish ? 'active' : ''}`} onClick={onWish} aria-label="Wishlist">♡</button>
        </div>
        <div className="rating-row"><StarRating value={product.rating} /> <span>{product.rating.toFixed(1)}</span> <small>({product.reviewsCount})</small></div>
        <div className="price-row"><strong>{money(product.price)}</strong><del>{money(product.originalPrice)}</del><span>{pct(discount)} OFF</span></div>
        <div className="tag-row">{product.tags.slice(0, 3).map((tag) => <span key={tag} className="tag">{tag}</span>)}</div>
        <div className="card-actions">
          <button className="btn-secondary" onClick={() => openQuickView(product)}>Quick View</button>
          <button className="btn-primary" onClick={onAdd}>Add to Cart</button>
        </div>
      </div>
    </article>
  );
};

const StarRating = ({ value }: { value: number }) => (
  <div className="stars" aria-label={`${value} stars`}>
    {Array.from({ length: 5 }).map((_, i) => <span key={i} className={i < Math.round(value) ? 'filled' : ''}>★</span>)}
  </div>
);

const ReviewsSection = () => {
  const { state } = useApp();
  const avg = state.reviews.length ? state.reviews.reduce((sum, r) => sum + r.rating, 0) / state.reviews.length : 4.8;
  return (
    <section className="container section-gap reveal" data-reveal>
      <SectionHeader
        eyebrow="Trusted by shoppers"
        title="Customer Reviews"
        trailing={<span className="overall-chip"><span className="overall-chip-star">★</span> {avg.toFixed(1)}<small>· {state.reviews.length} reviews</small></span>}
      />
      <div className="reviews-grid">
        {state.reviews.slice(0, 3).map((review) => {
          const product = state.products.find((p) => p.id === review.productId);
          return (
            <article key={review.id} className="review-card">
              <StarRating value={review.rating} />
              <p>{review.comment}</p>
              <div className="review-footer">
                <div>
                  <strong>{review.name}</strong>
                  {product ? <span className="review-product">Purchased · {product.name}</span> : null}
                </div>
                {review.verified ? <span className="review-verified">✓ Verified</span> : null}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};

const NewsletterSection = () => (
  <section className="container section-gap reveal" data-reveal>
    <div className="newsletter">
      <span className="newsletter-orb" aria-hidden="true" />
      <div className="newsletter-copy">
        <p className="eyebrow">✦ Join Tulip</p>
        <h3>Get new drops, offers &amp; gift ideas first.</h3>
        <p>Gentle updates on fresh arrivals, seasonal styling picks, and subscriber-only offers like TULIP10.</p>
      </div>
      <form className="newsletter-form" onSubmit={(e) => e.preventDefault()}>
        <input type="email" placeholder="Your email address" aria-label="Email address" />
        <button className="btn-primary">Subscribe</button>
        <small>No spam ever. Unsubscribe anytime.</small>
      </form>
    </div>
  </section>
);

const ClearanceSection = ({ items }: { items: Product[] }) => {
  const { navigate, actions, state } = useApp();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  if (!items.length) return null;
  return (
    <section className="container section-gap reveal" data-reveal>
      <div className="clearance-card card">
        <div className="clearance-head">
          <div>
            <p className="eyebrow">Limited-time offers</p>
            <h2>Clearance Sale</h2>
            <p>Huge markdowns on elegant picks — while stock lasts.</p>
          </div>
          <div className="countdown" aria-live="polite">
            {countdownParts(now).map((part, index) => (
              <div key={index} className="countdown-cell">
                <strong>{part.value}</strong>
                <span>{part.label}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="product-grid">
          {items.map((product) => (
            <ProductCard key={product.id} product={product} category={state.categories.find((c) => c.id === product.categoryId)} onOpen={() => navigate(`/product/${product.slug}`)} onAdd={() => actions.addToCart(product.id)} onWish={() => actions.toggleWishlist(product.id)} wish={state.wishlist.includes(product.id)} />
          ))}
        </div>
        <div className="clearance-cta">
          <a className="btn-primary" onClick={() => navigate('/shop')} role="button">Shop Clearance Deals</a>
        </div>
      </div>
    </section>
  );
};

const ShopPage = () => {
  const { state, navigate, query, actions } = useApp();
  const searchParam = query.get('q') ?? '';
  const [search, setSearch] = useState(searchParam);
  const [sort, setSort] = useState('recommended');
  const [category, setCategory] = useState('all');
  const [availability, setAvailability] = useState('all');
  const [collection, setCollection] = useState('all');
  const [maxPrice, setMaxPrice] = useState(3500);
  const [page, setPage] = useState(1);
  const pageSize = 8;
  useEffect(() => setSearch(searchParam), [searchParam]);
  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    let items = [...state.products].filter((product) => {
      const matchesQuery = !q || [product.name, product.description, ...product.tags, ...product.collections].join(' ').toLowerCase().includes(q) || typoMatch(q, product.name);
      const cat = category === 'all' || product.categoryId === category;
      const col = collection === 'all' || product.collections.includes(collection);
      const avail = availability === 'all' || (availability === 'in' ? product.stock > 0 : product.stock === 0);
      const price = product.price <= maxPrice;
      return matchesQuery && cat && col && avail && price;
    });
    items.sort(sortProducts(sort));
    return items;
  }, [search, state.products, category, collection, availability, maxPrice, sort]);
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pageItems = filtered.slice((page - 1) * pageSize, page * pageSize);
  useEffect(() => setPage(1), [search, category, collection, availability, maxPrice, sort]);
  const popularSearches = ['pearl earrings', 'gift box', 'hair band', 'watch', 'bracelet'];
  const activeCategory = state.categories.find((c) => c.id === category);
  const filteredMeta = `${filtered.length} ${filtered.length === 1 ? 'piece' : 'pieces'} · ${activeCategory?.name ?? 'All categories'}`;
  const hasActiveFilters = category !== 'all' || collection !== 'all' || availability !== 'all' || maxPrice < 3500 || search;
  const clearFilters = () => {
    setCategory('all');
    setCollection('all');
    setAvailability('all');
    setMaxPrice(3500);
    setSearch('');
  };
  return (
    <section className="container shop-page">
      <header className="shop-page-head">
        <div>
          <p className="eyebrow">The Tulip collection</p>
          <h1>{activeCategory?.name ?? 'Shop Tulip'}</h1>
        </div>
        <p className="shop-page-count">{filteredMeta}</p>
      </header>
      <div className="shop-layout">
        <aside className="filters card">
          <div className="filters-head">
            <h3>Filters</h3>
            {hasActiveFilters ? <button className="text-link clear-filters" onClick={clearFilters}>Clear all</button> : null}
          </div>
          <FilterGroup label="Category" value={category} onChange={setCategory} options={[['all', 'All Categories'], ...state.categories.map((c) => [c.id, c.name] as [string, string])]} />
          <FilterGroup label="Collection" value={collection} onChange={setCollection} options={[['all', 'All Collections'], ...collections.map((c) => [c.id, c.name] as [string, string])]} />
          <div className="field price-field">
            <label>Max price <strong>{money(maxPrice)}</strong></label>
            <input type="range" min="199" max="4999" step="50" value={maxPrice} onChange={(e) => setMaxPrice(Number(e.target.value))} />
            <div className="price-scale"><span>₹199</span><span>₹4999</span></div>
          </div>
          <FilterGroup label="Availability" value={availability} onChange={setAvailability} options={[['all', 'All'], ['in', 'In stock'], ['out', 'Out of stock']]} />
          <FilterGroup label="Sort by" value={sort} onChange={setSort} options={[
            ['recommended', 'Recommended'], ['newest', 'Newest'], ['low', 'Price: low-high'], ['high', 'Price: high-low'], ['rated', 'Best rated'], ['selling', 'Best selling'],
          ]} />
        </aside>
        <div>
          {filtered.length ? (
            <>
              <div className="product-grid">
                {pageItems.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    category={state.categories.find((c) => c.id === product.categoryId)}
                    onOpen={() => navigate(`/product/${product.slug}`)}
                    onAdd={() => actions.addToCart(product.id)}
                    onWish={() => actions.toggleWishlist(product.id)}
                    wish={state.wishlist.includes(product.id)}
                  />
                ))}
              </div>
              <Pagination page={page} pages={pages} onPage={setPage} />
            </>
          ) : (
            <NoResults suggestions={popularSearches} onPick={(term) => setSearch(term)} />
          )}
        </div>
      </div>
    </section>
  );
};

const FilterGroup = ({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: [string, string][] }) => (
  <div className="field">
    <label>{label}</label>
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
    </select>
  </div>
);

const Pagination = ({ page, pages, onPage }: { page: number; pages: number; onPage: (value: number) => void }) => {
  const range = (current: number, total: number) => {
    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
    const pagesSet = new Set<number>([1, total, current - 1, current, current + 1]);
    const list = [...pagesSet].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
    const withGaps: number[] = [];
    list.forEach((p, i) => {
      if (i > 0 && p - list[i - 1] > 1) withGaps.push(-1);
      withGaps.push(p);
    });
    return withGaps;
  };
  const items = range(page, pages);
  return (
    <nav className="pagination" aria-label="Pagination">
      <button className="pg-btn pg-arrow" onClick={() => onPage(Math.max(1, page - 1))} disabled={page === 1} aria-label="Previous page">‹</button>
      {items.map((p) => (p === -1
        ? <span key={`gap-${Math.random()}`} className="pg-gap">…</span>
        : <button key={p} className={`pg-btn ${p === page ? 'active' : ''}`} onClick={() => onPage(p)}>{p}</button>
      ))}
      <button className="pg-btn pg-arrow" onClick={() => onPage(Math.min(pages, page + 1))} disabled={page === pages} aria-label="Next page">›</button>
    </nav>
  );
};

const NoResults = ({ suggestions, onPick }: { suggestions: string[]; onPick: (term: string) => void }) => {
  const { state, actions, navigate } = useApp();
  const best = topProducts(state.products, 'isBestSeller').slice(0, 4);
  return (
    <div className="empty-state card">
      <h3>No results yet</h3>
      <p>Try a broader phrase, browse a popular category, or pick a best seller below.</p>
      <div className="chip-row">{suggestions.map((term) => <button key={term} className="chip" onClick={() => onPick(term)}>{term}</button>)}</div>
      <div className="chip-row">{state.categories.slice(0, 5).map((cat) => <button key={cat.id} className="chip" onClick={() => navigate(`/category/${cat.slug}`)}>{cat.name}</button>)}</div>
      <div className="product-grid compact">{best.map((product) => <ProductCard key={product.id} product={product} category={state.categories.find((c) => c.id === product.categoryId)} onOpen={() => navigate(`/product/${product.slug}`)} onAdd={() => actions.addToCart(product.id)} onWish={() => actions.toggleWishlist(product.id)} wish={state.wishlist.includes(product.id)} />)}</div>
    </div>
  );
};

const ProductPage = ({ slug }: { slug: string }) => {
  const { state, actions, navigate } = useApp();
  const product = state.products.find((item) => item.slug === slug);
  const [imageIndex, setImageIndex] = useState(0);
  const [variantId, setVariantId] = useState('');
  const [pincode, setPincode] = useState('700001');
  const [zoom, setZoom] = useState(false);
  const [reviewName, setReviewName] = useState('');
  const [reviewText, setReviewText] = useState('');
  const [reviewStars, setReviewStars] = useState(5);
  useEffect(() => {
    if (product) actions.recordView(product.id);
  }, [product?.id]);
  useEffect(() => {
    if (!product) return;
    setImageIndex(0);
    setVariantId(product.variants?.[0]?.id ?? '');
  }, [product?.id]);
  if (!product) return <NotFoundPage />;
  const category = state.categories.find((c) => c.id === product.categoryId);
  const variant = product.variants?.find((v) => v.id === variantId);
  const price = variant?.price ?? product.price;
  const original = variant?.originalPrice ?? product.originalPrice;
  const discount = Math.max(0, Math.round(((original - price) / original) * 100));
  const delivery = deliveryEstimate(pincode, product.deliveryDays[0], product.deliveryDays[1]);
  const related = state.products.filter((item) => item.id !== product.id && (item.categoryId === product.categoryId || item.collections.some((c) => product.collections.includes(c)))).slice(0, 4);
  const recent = state.recentlyViewed.map((id) => state.products.find((item) => item.id === id)).filter(Boolean) as Product[];
  const buyNow = async () => {
    actions.addToCart(product.id, variant?.id);
    navigate('/checkout');
  };
  return (
    <section className="container product-page">
      <div className="product-gallery card">
        <div className={`main-image ${product.stock <= 0 ? 'sold-out' : ''}`} onClick={() => setZoom(true)}>
          <img src={product.images[imageIndex]} alt={product.name} />
          {product.stock <= 0 ? <span className="sold-out-tag">Out of stock</span> : null}
        </div>
        <div className="thumb-row">{product.images.map((image, index) => <button key={image} className={index === imageIndex ? 'active thumb' : 'thumb'} onClick={() => setImageIndex(index)}><img src={image} alt={`${product.name} ${index + 1}`} /></button>)}</div>
      </div>
      <div className="product-info card">
        <div className="breadcrumbs"><button onClick={() => navigate('/')}>Home</button> / <button onClick={() => navigate(`/category/${category?.slug ?? 'shop'}`)}>{category?.name ?? 'Shop'}</button></div>
        <p className="eyebrow">{product.badge ?? 'Tulip selection'}</p>
        <h1>{product.name}</h1>
        <div className="rating-row"><StarRating value={product.rating} /> <span>{product.rating.toFixed(1)}</span> <small>{product.reviewsCount} reviews</small></div>
        <div className="price-stack"><strong>{money(price)}</strong><del>{money(original)}</del><span>{pct(discount)} OFF</span><small>Inclusive of all taxes</small></div>
        <p>{product.description}</p>
        <ul className="feature-list">{product.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
        {product.variants?.length ? (
          <div className="variant-group">
            <label>Variants</label>
            <div className="chip-row">{product.variants.map((v) => <button key={v.id} className={v.id === variantId ? 'chip active' : 'chip'} onClick={() => setVariantId(v.id)}>{v.name}</button>)}</div>
          </div>
        ) : null}
        <div className="field-inline">
          <label>Pin code</label>
          <input value={pincode} onChange={(e) => setPincode(e.target.value)} maxLength={6} />
          <span>Delivery: {delivery}</span>
        </div>
        <div className="card-actions">
          <button className="btn-primary" onClick={() => actions.addToCart(product.id, variant?.id)}>Add to Cart</button>
          <button className="btn-secondary" onClick={buyNow}>Buy Now</button>
          <button className="btn-secondary" onClick={() => actions.toggleWishlist(product.id)}>Wishlist</button>
          <a className="btn-secondary" href={buildWhatsAppLink(buildProductWhatsAppMessage(product.name, window.location.href))} target="_blank" rel="noreferrer">WhatsApp Enquiry</a>
        </div>
        <div className="product-meta">{delivery}</div>
        <div className="tag-row">{product.tags.map((tag) => <span key={tag} className="tag">{tag}</span>)}</div>
      </div>
      <div className="product-detail-grid">
        <div className="card detail-card">
          <SectionHeader eyebrow="Product info" title="Details" />
          <p>{product.description}</p>
          <h4>Features</h4>
          <ul className="feature-list">{product.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
        </div>
        <div className="card detail-card">
            <SectionHeader eyebrow="Together" title="Frequently Bought Together" />
            <div className="mini-list">{bundleTogether(state.products, product.id).map((item) => <button key={item.id} className="mini-item" onClick={() => navigate(`/product/${item.slug}`)}>{item.name}</button>)}</div>
          </div>
        <div className="card detail-card">
          <SectionHeader eyebrow="Social" title="Share" />
          <div className="chip-row">
            <a className="chip" href={`https://wa.me/?text=${encodeURIComponent(product.name + ' ' + window.location.href)}`} target="_blank" rel="noreferrer">WhatsApp</a>
            <a className="chip" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(window.location.href)}`} target="_blank" rel="noreferrer">Facebook</a>
            <button className="chip" onClick={() => navigator.clipboard.writeText(window.location.href)}>Copy link</button>
          </div>
        </div>
      </div>
      <section className="container section-gap">
        <SectionHeader eyebrow="Reviews" title="Customer Reviews" />
        <div className="reviews-grid">
          {state.reviews.filter((review) => review.productId === product.id).map((review) => <ReviewCard key={review.id} review={review} />)}
        </div>
        <div className="card review-form">
          <h3>Write a review</h3>
          <div className="grid-2">
            <input placeholder="Your name" value={reviewName} onChange={(e) => setReviewName(e.target.value)} />
            <select value={reviewStars} onChange={(e) => setReviewStars(Number(e.target.value))}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} stars</option>)}</select>
          </div>
          <textarea rows={4} placeholder="Write your review" value={reviewText} onChange={(e) => setReviewText(e.target.value)} />
          <button className="btn-primary" onClick={() => { if (!reviewName || !reviewText) return; actions.addReview({ productId: product.id, name: reviewName, rating: reviewStars, comment: reviewText }); setReviewName(''); setReviewText(''); }}>Submit review</button>
        </div>
      </section>
      <ProductShelf eyebrow="Pairs beautifully" title="Related Products" items={related} />
      <ProductShelf eyebrow="Recently viewed" title="Back to Browse" items={recent.filter((item) => item.id !== product.id && !related.some((r) => r.id === item.id)).slice(0, 4)} />
      {zoom ? <ImageZoom src={product.images[imageIndex]} onClose={() => setZoom(false)} /> : null}
    </section>
  );
};

const ReviewCard = ({ review }: { review: Review }) => (
  <article className="review-card">
    <StarRating value={review.rating} />
    <p>{review.comment}</p>
    <strong>{review.name}</strong>
    <span>{review.verified ? 'Verified purchase' : 'Customer review'}</span>
  </article>
);

const ImageZoom = ({ src, onClose }: { src: string; onClose: () => void }) => (
  <div className="modal-backdrop" onClick={onClose}>
    <div className="modal-card" onClick={(e) => e.stopPropagation()}>
      <img src={src} alt="Zoomed product" />
      <button className="btn-secondary" onClick={onClose}>Close</button>
    </div>
  </div>
);

const QuickViewSheet = () => {
  const { quickView, closeQuickView, navigate, actions, state } = useApp();
  const [imageIndex, setImageIndex] = useState(0);
  const [variantId, setVariantId] = useState('');
  const [expanding, setExpanding] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const product = quickView;

  useEffect(() => {
    if (!product) return;
    setImageIndex(0);
    setVariantId(product.variants?.[0]?.id ?? '');
    setExpanding(false);
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeQuickView(); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [product?.id]);

  if (!product) return null;
  const category = state.categories.find((c) => c.id === product.categoryId);
  const variant = product.variants?.find((v) => v.id === variantId);
  const activePrice = variant?.price ?? product.price;
  const discount = Math.max(0, Math.round(((product.originalPrice - activePrice) / product.originalPrice) * 100));
  const wish = state.wishlist.includes(product.id);
  const buyNow = () => {
    actions.addToCart(product.id, variant?.id);
    closeQuickView();
    navigate('/checkout');
  };

  const expandToPage = () => {
    if (expanding) return;
    setExpanding(true);
    window.setTimeout(() => {
      navigate(`/product/${product.slug}`);
      closeQuickView();
    }, 520);
  };

  const onScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (el.scrollTop > 150) {
      requestAnimationFrame(expandToPage);
    }
  };

  return (
    <div className={`qview-backdrop ${expanding ? 'expanding' : ''}`} onClick={closeQuickView}>
      <aside className={`qview-sheet ${expanding ? 'expanding' : ''}`} onClick={(e) => e.stopPropagation()} role="dialog" aria-label={`Quick view: ${product.name}`}>
        <div className="qview-handle" aria-hidden="true" />
        <div className="qview-topbar">
          <span className="qview-hint">{expanding ? 'Opening product page…' : 'Swipe up to full details'}</span>
          <button className="qview-close" onClick={closeQuickView} aria-label="Close quick view">✕</button>
        </div>
        <div className="qview-scroll" ref={scrollRef} onScroll={onScroll}>
          <div className="qview-media">
            <div className="qview-media-frame">
              <img src={product.images[imageIndex]} alt={product.name} loading="eager" />
              <div className="qview-media-shine" aria-hidden="true" />
              {product.badge ? <span className="qview-badge">{product.badge}</span> : null}
              {discount > 0 ? <span className="qview-off">{pct(discount)} OFF</span> : null}
            </div>
            <div className="qview-grid">
              {product.images.map((image, index) => (
                <button key={image} className={`qview-thumb ${index === imageIndex ? 'active' : ''}`} onClick={() => setImageIndex(index)}>
                  <img src={image} alt={`${product.name} ${index + 1}`} loading="lazy" />
                </button>
              ))}
            </div>
          </div>
          <div className="qview-body">
            <div className="qview-body-head">
              <div>
                <p className="eyebrow">{category?.name ?? 'Tulip selection'}</p>
                <h3>{product.name}</h3>
              </div>
              <button className={`wish-btn ${wish ? 'active' : ''}`} onClick={() => actions.toggleWishlist(product.id)} aria-label="Wishlist">♡</button>
            </div>
            <div className="rating-row"><StarRating value={product.rating} /> <span>{product.rating.toFixed(1)}</span> <small>{product.reviewsCount} reviews</small></div>
            <div className="price-row"><strong>{money(product.price)}</strong><del>{money(product.originalPrice)}</del><span>{pct(discount)} OFF</span></div>
            <p>{product.description}</p>
            {product.variants?.length ? (
              <div className="variant-group">
                <label>Variants</label>
                <div className="chip-row">{product.variants.slice(0, 4).map((v) => <button key={v.id} className={v.id === variantId ? 'chip active' : 'chip'} onClick={() => setVariantId(v.id)}>{v.name}</button>)}</div>
              </div>
            ) : null}
            <ul className="feature-list">{product.features.slice(0, 3).map((feature) => <li key={feature}>{feature}</li>)}</ul>
            <div className="qview-trust">
              <span>⇢ Ships in {product.deliveryDays[0]}-{product.deliveryDays[1]} days</span>
              <span>✦ Gift-ready</span>
              <span>₹ Secure payment</span>
            </div>
            <div className="qview-expand-tip">↓ Keep scrolling to open the full product page</div>
          </div>
        </div>
        <div className="qview-footer">
          <div className="qview-footer-price">
            <strong>{money(activePrice)}</strong>
            <span>MRP <del>{money(product.originalPrice)}</del> · Free delivery above ₹499</span>
          </div>
          <button className="qview-buy" onClick={buyNow}>Buy Now</button>
          <button className="qview-add" onClick={() => { actions.addToCart(product.id, variantId || undefined); }}>Add to Cart</button>
        </div>
      </aside>
    </div>
  );
};

const CartPage = () => {
  const { state, actions, navigate } = useApp();
  const visible = state.cart.filter((item) => !item.saved);
  const saved = state.cart.filter((item) => item.saved);
  const productsById = new Map(state.products.map((p) => [p.id, p]));
  const subtotal = visible.reduce((sum, item) => sum + getItemTotal(item, productsById), 0);
  const savings = visible.reduce((sum, item) => {
    const p = productsById.get(item.productId);
    if (!p) return sum;
    const v = p.variants?.find((x) => x.id === item.variantId);
    return sum + ((v?.originalPrice ?? p.originalPrice) - (v?.price ?? p.price)) * item.quantity;
  }, 0);
  const freeLeft = Math.max(0, 499 - subtotal);
  const deliveryFee = subtotal >= 499 ? 0 : 49;
  const discount = 0;
  const total = subtotal - discount + deliveryFee;
  return (
    <section className="container section-gap">
      <SectionHeader eyebrow="Your basket" title="Shopping Cart" />
      <div className="cart-layout">
        <div>
          {visible.length ? (
            <>
              <div className="free-ship-bar card">
                <div className="progress"><div style={{ width: `${Math.min(100, (subtotal / 499) * 100)}%` }} /></div>
                <p>{freeLeft > 0 ? <>Add <strong>{money(freeLeft)}</strong> more to unlock FREE delivery.</> : <>✓ You have unlocked <strong>free delivery</strong>.</>}</p>
              </div>
              <div className="stack-list">{visible.map((item) => <CartRow key={item.id} item={item} />)}</div>
            </>
          ) : (
            <div className="card empty-state cart-empty">
              <span className="cart-empty-icon">♡</span>
              <h3>Your cart is empty</h3>
              <p>Explore elegant jewellery, accessories, and gift-ready finds.</p>
              <button className="btn-primary" onClick={() => navigate('/shop')}>Start Shopping</button>
            </div>
          )}
          {saved.length ? (
            <div className="section-gap">
              <SectionHeader eyebrow="Saved for later" title="Save for Later" />
              <div className="stack-list">{saved.map((item) => <CartRow key={item.id} item={item} />)}</div>
            </div>
          ) : null}
        </div>
        <aside className="card summary-card">
          <h3>Order Summary</h3>
          <SummaryLine label="Items" value={`${visible.reduce((sum, i) => sum + i.quantity, 0)} pcs`} />
          <SummaryLine label="Subtotal" value={money(subtotal)} />
          <SummaryLine label="MRP savings" value={`-${money(savings)}`} />
          <SummaryLine label="Delivery fee" value={deliveryFee === 0 ? 'FREE' : money(deliveryFee)} />
          <SummaryLine label="Final total" value={money(total)} strong />
          <div className="secure-note">Free delivery above ₹499 · Secure payment via Razorpay · Easy returns</div>
          <button className="btn-primary full" onClick={() => navigate('/checkout')} disabled={!visible.length}>Checkout Securely</button>
        </aside>
      </div>
    </section>
  );
};

const CartRow = ({ item }: { item: CartItem }) => {
  const { state, actions, navigate } = useApp();
  const product = state.products.find((p) => p.id === item.productId)!;
  const variant = product.variants?.find((v) => v.id === item.variantId);
  return (
    <article className="cart-row card">
      <img src={variant?.image ?? product.images[0]} alt={product.name} />
      <div className="grow">
        <h3 onClick={() => navigate(`/product/${product.slug}`)}>{product.name}</h3>
        <p>{variant?.name ?? 'Standard'} · {product.tags.slice(0, 2).join(' • ')}</p>
        <div className="qty-row">
          <button onClick={() => actions.updateCartQuantity(item.id, -1)}>-</button>
          <span>{item.quantity}</span>
          <button onClick={() => actions.updateCartQuantity(item.id, 1)}>+</button>
          <button className="text-link" onClick={() => actions.saveForLater(item.id)}>{item.saved ? 'Move to cart' : 'Save for later'}</button>
          <button className="text-link" onClick={() => actions.removeFromCart(item.id)}>Remove</button>
        </div>
      </div>
      <div className="right-price">{money(getItemTotal(item, new Map(state.products.map((p) => [p.id, p]))))}</div>
    </article>
  );
};

const WishlistPage = () => {
  const { state, actions, navigate } = useApp();
  const items = state.products.filter((product) => state.wishlist.includes(product.id));
  return (
    <section className="container section-gap">
      <div className="account-hero">
        <p className="account-hero-eyebrow">My Tulip · Saved</p>
        <h1>{items.length ? `Your Wishlist (${items.length})` : 'Your Wishlist'}</h1>
        <p>Pieces you love, neatly saved for the perfect moment.</p>
      </div>
      {items.length ? (
        <div className="product-grid">
          {items.map((product) => (
            <ProductCard key={product.id} product={product} category={state.categories.find((c) => c.id === product.categoryId)} onOpen={() => navigate(`/product/${product.slug}`)} onAdd={() => actions.addToCart(product.id)} onWish={() => actions.toggleWishlist(product.id)} wish />
          ))}
        </div>
      ) : (
        <div className="card empty-state cart-empty">
          <span className="cart-empty-icon">♡</span>
          <h3>Nothing saved yet</h3>
          <p>Tap the heart on any product to keep it here.</p>
          <button className="btn-primary" onClick={() => navigate('/shop')}>Explore the Shop</button>
        </div>
      )}
      {items.length ? (
        <div className="share-card card">
          <h3>Share your wishlist</h3>
          <div className="chip-row">
            <a className="chip" href={`https://wa.me/?text=${encodeURIComponent('Tulip wishlist: ' + window.location.href)}`} target="_blank" rel="noreferrer">WhatsApp share</a>
            <a className="chip" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(window.location.href)}`} target="_blank" rel="noreferrer">Facebook</a>
            <button className="chip" onClick={() => navigator.clipboard.writeText(window.location.href)}>Copy link</button>
          </div>
        </div>
      ) : null}
    </section>
  );
};

const CheckoutPage = () => {
  const { state, actions, navigate } = useApp();
  const items = state.cart.filter((item) => !item.saved);
  const subtotal = items.reduce((sum, item) => sum + getItemTotal(item, new Map(state.products.map((p) => [p.id, p]))), 0);
  const [address, setAddress] = useState('');
  const [pincode, setPincode] = useState('700001');
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [couponCode, setCouponCode] = useState('');
  const [gift, setGift] = useState({ isGift: false, wrapping: true, message: '', recipientName: '', recipientAddress: '', occasion: 'Birthday' });
  const [placing, setPlacing] = useState(false);
  const coupon = state.coupons.find((c) => c.code.toLowerCase() === couponCode.toLowerCase());
  const discount = computeCouponDiscount(couponCode, subtotal, state.coupons);
  const deliveryFee = subtotal - discount >= 499 ? 0 : 49;
  const total = subtotal - discount + deliveryFee;
  const delivery = deliveryEstimate(pincode, 3, 6);
  const submit = async () => {
    setPlacing(true);
    const order = await actions.placeOrder({ address, pincode, paymentMethod, gift, couponCode });
    setPlacing(false);
    if (order) navigate(`/account?tab=orders&order=${order.id}`);
  };
  return (
    <section className="container section-gap">
      <SectionHeader eyebrow="Secure checkout" title="Checkout" />
      <div className="checkout-steps">
        <span className="active">Bag</span><em>→</em><span className="active">Delivery & Payment</span><em>→</em><span>Confirmation</span>
      </div>
      <div className="checkout-grid">
        <div className="card checkout-form">
          <SectionHeader eyebrow="1 · Contact" title="Delivery details" />
          <div className="grid-2">
            <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Full delivery address" />
            <input value={pincode} onChange={(e) => setPincode(e.target.value)} placeholder="Pincode" maxLength={6} />
          </div>
          <div className="field-inline"><label>Delivery estimate</label><span>{delivery}</span></div>
          <SectionHeader eyebrow="2 · Payment" title="Pay with" />
          <div className="pay-methods">
            {[
              { id: 'UPI', label: 'UPI', note: 'GPay, PhonePe, Paytm' },
              { id: 'Credit / Debit Card', label: 'Card', note: 'Visa, Mastercard, RuPay' },
              { id: 'Cash on Delivery', label: 'COD', note: 'Pay when it arrives' },
            ].map((method) => (
              <button key={method.id} className={`pay-method ${paymentMethod === method.id ? 'active' : ''}`} onClick={() => setPaymentMethod(method.id)}>
                <strong>{method.label}</strong>
                <small>{method.note}</small>
                <span className="pay-radio" />
              </button>
            ))}
          </div>
          <SectionHeader eyebrow="3 · Coupon" title="Have a coupon?" />
          <div className="field">
            <div className="inline-row"><input value={couponCode} onChange={(e) => setCouponCode(e.target.value)} placeholder="Enter coupon" /><button className="btn-secondary" onClick={() => actions.applyCoupon(couponCode)}>Apply</button></div>
            {coupon ? <span className="help">Applied {coupon.code}</span> : <span className="help">Try TULIP10 or WELCOME200</span>}
          </div>
          <GiftOptionsForm gift={gift} setGift={setGift} />
          <button className="btn-primary full" onClick={submit} disabled={!items.length || placing}>{placing ? 'Placing order...' : 'Pay Securely · Razorpay'}</button>
        </div>
        <aside className="card summary-card">
          <h3>Order Summary</h3>
          {items.map((item) => {
            const product = state.products.find((p) => p.id === item.productId)!;
            return (
              <div key={item.id} className="summary-item summary-item-card">
                <img src={product.images[0]} alt={product.name} />
                <div className="grow"><span>{product.name}</span><small>Qty {item.quantity}</small></div>
                <strong>{money(getItemTotal(item, new Map(state.products.map((p) => [p.id, p]))))}</strong>
              </div>
            );
          })}
          <SummaryLine label="Subtotal" value={money(subtotal)} />
          <SummaryLine label="Discount" value={`-${money(discount)}`} />
          <SummaryLine label="Delivery charge" value={deliveryFee === 0 ? 'FREE' : money(deliveryFee)} />
          <SummaryLine label="Tax" value="Inclusive" />
          <SummaryLine label="Final payable" value={money(total)} strong />
          <div className="secure-note">🔒 Secure payment indicator · Sensitive payment data is never stored.</div>
        </aside>
      </div>
    </section>
  );
};

const GiftOptionsForm = ({ gift, setGift }: { gift: any; setGift: (value: any) => void }) => (
  <div className="card inner-card">
    <div className="field-inline"><label>This is a Gift</label><input type="checkbox" checked={gift.isGift} onChange={(e) => setGift({ ...gift, isGift: e.target.checked })} /></div>
    <div className="field-inline"><label>Gift wrap</label><input type="checkbox" checked={gift.wrapping} onChange={(e) => setGift({ ...gift, wrapping: e.target.checked })} /></div>
    <div className="grid-2"><input placeholder="Recipient name" value={gift.recipientName} onChange={(e) => setGift({ ...gift, recipientName: e.target.value })} /><input placeholder="Occasion" value={gift.occasion} onChange={(e) => setGift({ ...gift, occasion: e.target.value })} /></div>
    <textarea rows={3} placeholder="Gift message" value={gift.message} onChange={(e) => setGift({ ...gift, message: e.target.value })} />
    <textarea rows={3} placeholder="Recipient address" value={gift.recipientAddress} onChange={(e) => setGift({ ...gift, recipientAddress: e.target.value })} />
  </div>
);

const AccountPage = () => {
  const { state, auth, navigate } = useApp();
  const [tab, setTab] = useState('profile');
  const [name, setName] = useState('Aanya Jain');
  const [email, setEmail] = useState('aanya@example.com');
  const [phone, setPhone] = useState('9876543210');
  const [otp, setOtp] = useState('');
  useEffect(() => {
    const queryTab = new URLSearchParams(window.location.search).get('tab');
    if (queryTab) setTab(queryTab);
  }, []);
  const signedIn = Boolean(auth.user);
  const currentUser = auth.user ?? { name, email, phone };
  const myOrders = state.orders;
  const initials = currentUser.name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const orderCount = myOrders.length;
  const wishCount = state.wishlist.length;
  const tabMeta: Record<string, { icon: string; label: string }> = {
    profile: { icon: '✿', label: 'Profile' },
    orders: { icon: '◈', label: `Orders${orderCount ? ` (${orderCount})` : ''}` },
    wishlist: { icon: '♡', label: `Wishlist${wishCount ? ` (${wishCount})` : ''}` },
    addresses: { icon: '⌂', label: 'Addresses' },
    notifications: { icon: '❀', label: 'Notifications' },
    security: { icon: '♧', label: 'Security' },
    preferences: { icon: '❧', label: 'Preferences' },
    reviews: { icon: '★', label: 'Reviews' },
  };
  return (
    <section className="container account-page">
      <div className="account-hero">
        <p className="account-hero-eyebrow">My Tulip · Account</p>
        <h1>{signedIn ? `Welcome back, ${currentUser.name.split(' ')[0]}` : 'Your Tulip Account'}</h1>
        <p>Orders, wishlist, addresses, and preferences — all in one elegant place.</p>
      </div>

      <div className="account-grid">
        <aside className="account-panel card">
          <div className="account-user">
            <div className="account-avatar">{initials}</div>
            <div className="account-user-meta">
              <strong>{currentUser.name}</strong>
              <span>{signedIn ? 'Member' : 'Guest visitor'}</span>
            </div>
          </div>
          {!signedIn ? (
            <div className="account-signin">
              <p>Sign in to sync orders, wishlist, and offers across your devices.</p>
              <div className="stack-form">
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" />
                <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email address" />
                <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Mobile number" />
                <input value={otp} onChange={(e) => setOtp(e.target.value)} placeholder="OTP (demo)" />
                <button className="btn-primary" onClick={() => auth.signInDemo({ name, email, phone })}>Sign in securely</button>
              </div>
              <div className="account-social">
                <button className="chip" onClick={() => auth.signInDemo({ name, email, phone })}>Google</button>
                <button className="chip" onClick={() => auth.signInDemo({ name, email, phone })}>Mobile OTP</button>
                <button className="chip" onClick={() => auth.signInDemo({ name, email, phone })}>Email</button>
              </div>
            </div>
          ) : (
            <div className="profile-summary">
              <p><strong>{currentUser.email}</strong></p>
              <p>{currentUser.phone}</p>
              <div className="account-stats">
                <span><strong>{orderCount}</strong> orders</span>
                <span><strong>{wishCount}</strong> wishlist</span>
              </div>
              <button className="btn-secondary" onClick={auth.signOut}>Sign out</button>
            </div>
          )}
          <nav className="account-tabs">
            {Object.keys(tabMeta).map((key) => (
              <button key={key} className={tab === key ? 'active' : ''} onClick={() => setTab(key)}>
                <span className="tab-icon">{tabMeta[key].icon}</span>{tabMeta[key].label}
              </button>
            ))}
          </nav>
        </aside>
        <div className="card account-content">
          {tab === 'profile' && (
            <AccountPanelWrapper title="Profile" subtitle="Manage your personal details and contact information.">
              <div className="form-stack">
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" />
                <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email address" />
                <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Mobile number" />
                <button className="btn-primary">Save changes</button>
              </div>
            </AccountPanelWrapper>
          )}
          {tab === 'orders' ? <OrdersPanel orders={myOrders} /> : null}
          {tab === 'wishlist' ? <WishlistPanel /> : null}
          {tab === 'addresses' ? (
            <AccountPanelWrapper title="Saved addresses" subtitle="Keep multiple delivery addresses ready for quick checkout.">
              <div className="address-grid">
                <div className="address-card"><strong>Home</strong><p>Aanya Jain · 9876543210</p><p>14, Lily Lane, Salt Lake, Kolkata 700091</p><span className="address-tag">Default</span></div>
                <div className="address-card add-card"><button onClick={() => undefined}>+ Add new address</button></div>
              </div>
            </AccountPanelWrapper>
          ) : null}
          {tab === 'notifications' ? <NotificationsPanel /> : null}
          {tab === 'security' ? (
            <AccountPanelWrapper title="Security" subtitle="Email/password, mobile OTP, Google login, and future 2FA hardening.">
              <div className="form-stack">
                <input placeholder="Current password" type="password" />
                <input placeholder="New password" type="password" />
                <button className="btn-primary">Update password</button>
              </div>
            </AccountPanelWrapper>
          ) : null}
          {tab === 'preferences' ? (
            <AccountPanelWrapper title="Email preferences" subtitle="Control order alerts, promotions, festival campaigns, and wishlist alerts.">
              <div className="pref-grid">
                {['Order updates', 'Promotional offers', 'Festival campaigns', 'Wishlist alerts'].map((pref) => (
                  <label key={pref} className="pref-row"><input type="checkbox" defaultChecked />{pref}</label>
                ))}
              </div>
            </AccountPanelWrapper>
          ) : null}
          {tab === 'reviews' ? <AccountPanelWrapper title="Reviews" subtitle="Your submitted reviews and helpful feedback."><AccountBlock title="No reviews yet" text="Reviews you write will appear here." /></AccountPanelWrapper> : null}
        </div>
      </div>
    </section>
  );
};

const WishlistPanel = () => {
  const { state, navigate, actions } = useApp();
  const items = state.products.filter((product) => state.wishlist.includes(product.id));
  if (!items.length) return <AccountPanelWrapper title="Wishlist" subtitle="Pieces you love, saved for later."><AccountBlock title="Your wishlist is empty" text="Tap the heart on any product to save it here." /></AccountPanelWrapper>;
  return (
    <AccountPanelWrapper title="Wishlist" subtitle={`${items.length} saved ${items.length === 1 ? 'piece' : 'pieces'}.`}>
      <div className="wishlist-grid">
        {items.map((product) => (
          <article key={product.id} className="wish-card">
            <button className="wish-card-media" onClick={() => navigate(`/product/${product.slug}`)}>
              <img src={product.images[0]} alt={product.name} loading="lazy" />
            </button>
            <div className="wish-card-body">
              <h3 onClick={() => navigate(`/product/${product.slug}`)}>{product.name}</h3>
              <div className="price-row"><strong>{money(product.price)}</strong><del>{money(product.originalPrice)}</del></div>
              <div className="card-actions">
                <button className="btn-primary" onClick={() => actions.addToCart(product.id)}>Add to Cart</button>
                <button className="btn-secondary" onClick={() => navigate(`/product/${product.slug}`)}>View</button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </AccountPanelWrapper>
  );
};

const NotificationsPanel = () => {
  const { state } = useApp();
  if (!state.notifications.length) return <AccountPanelWrapper title="Notifications" subtitle="Order updates and exciting offers."><AccountBlock title="Nothing here yet" text="We'll keep you posted on orders and launches." /></AccountPanelWrapper>;
  return (
    <AccountPanelWrapper title="Notifications" subtitle="Activity and offers, in one place.">
      <div className="mini-stack">
        {state.notifications.map((item) => (
          <div key={item.id} className="mini-row notice-row">
            <div><strong>{item.title}</strong><p>{item.body}</p></div>
            <span>{item.time}</span>
          </div>
        ))}
      </div>
    </AccountPanelWrapper>
  );
};

const OrdersPanel = ({ orders }: { orders: Order[] }) => {
  const { state, navigate } = useApp();
  if (!orders.length) return <AccountPanelWrapper title="Orders" subtitle="Track your recent purchases."><AccountBlock title="No orders yet" text="Orders you place will appear here with live tracking." /></AccountPanelWrapper>;
  return (
    <AccountPanelWrapper title="Orders" subtitle={`${orders.length} recent ${orders.length === 1 ? 'order' : 'orders'}.`}>
      <div className="orders-list">
        {orders.map((order) => {
          const products = order.items.map((item) => state.products.find((p) => p.id === item.productId)).filter(Boolean) as Product[];
          return (
            <div key={order.id} className="order-card card inner-card">
              <div className="order-meta">
                <strong>{orderInvoiceNumber(order.id)}</strong>
                <span className={`order-status status-${order.status.toLowerCase().replace(/\s+/g, '-')}`}>{order.status}</span>
              </div>
              <p>{order.items.length} items · {money(order.total)} · {order.paymentMethod}</p>
              <div className="order-thumbs">{products.map((product) => <img key={product.id} src={product.images[0]} alt={product.name} loading="lazy" />)}</div>
              <div className="card-actions">
                <button className="btn-secondary" onClick={() => navigate(`/order/${order.id}`)}>Track order</button>
                <button className="text-link" onClick={() => window.print()}>Invoice</button>
              </div>
            </div>
          );
        })}
      </div>
    </AccountPanelWrapper>
  );
};

const AccountPanelWrapper = ({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) => (
  <div className="account-block">
    <SectionHeader eyebrow={title} title={subtitle} />
    {children}
  </div>
);

const AccountBlock = ({ title, text }: { title: string; text: string }) => <div className="account-block"><h3>{title}</h3><p>{text}</p></div>;

const AdminPage = () => {
  const { state, actions, navigate } = useApp();
  const [role, setRole] = useState('Super Admin');
  const [tab, setTab] = useState('dashboard');
  const [pageSlug, setPageSlug] = useState('returns');
  const metrics = useMemo(() => buildMetrics(state), [state]);
  return (
    <section className="container admin-grid">
      <aside className="card admin-sidebar">
        <SectionHeader eyebrow="Admin" title="Tulip Dashboard" />
        <select value={role} onChange={(e) => setRole(e.target.value)}>
          {['Super Admin', 'Product Manager', 'Order Manager', 'Support Staff', 'Analytics Viewer'].map((value) => <option key={value}>{value}</option>)}
        </select>
        <div className="tab-list compact">{['dashboard', 'products', 'categories', 'orders', 'coupons', 'media', 'reports', 'pages', 'ai'].map((name) => <button key={name} className={tab === name ? 'active' : ''} onClick={() => setTab(name)}>{titleCase(name)}</button>)}</div>
      </aside>
      <div className="card admin-main">
        {tab === 'dashboard' ? <AdminDashboard metrics={metrics} state={state} /> : null}
        {tab === 'products' ? <ProductManager /> : null}
        {tab === 'categories' ? <CategoryManager /> : null}
        {tab === 'orders' ? <OrdersManager /> : null}
        {tab === 'coupons' ? <CouponsManager /> : null}
        {tab === 'media' ? <MediaLibrary /> : null}
        {tab === 'reports' ? <ReportsPanel /> : null}
        {tab === 'pages' ? <PagesManager pageSlug={pageSlug} setPageSlug={setPageSlug} /> : null}
        {tab === 'ai' ? <AiTools /> : null}
      </div>
    </section>
  );
};

const AdminDashboard = ({ metrics, state }: { metrics: ReturnType<typeof buildMetrics>; state: AppState }) => (
  <div>
    <SectionHeader eyebrow="Live metrics" title="Overview" />
    <div className="metric-grid">{metrics.map((metric) => <MetricCard key={metric.label} {...metric} />)}</div>
    <div className="activity-feed card inner-card">
      <h3>Real-time activity</h3>
      {state.notifications.slice(0, 5).map((item) => <div key={item.id} className="mini-row"><strong>{item.title}</strong><span>{item.time}</span></div>)}
    </div>
  </div>
);

const MetricCard = ({ label, value, sub }: { label: string; value: string; sub: string }) => (
  <div className="metric-card"><span>{label}</span><strong>{value}</strong><small>{sub}</small></div>
);

const ProductManager = () => {
  const { state, actions, navigate } = useApp();
  const [form, setForm] = useState<Partial<Product>>(state.products[0]);
  const save = () => {
    const next = state.products.some((p) => p.id === form.id)
      ? state.products.map((p) => (p.id === form.id ? { ...p, ...(form as Product) } : p))
      : [{ ...(form as Product), id: `prd-${slugify(form.name ?? 'new-product')}`, slug: slugify(form.name ?? 'new-product'), images: form.images?.length ? form.images : state.products[0].images, tags: form.tags ?? [], collections: form.collections ?? [], colors: form.colors ?? [], features: form.features ?? [], price: form.price ?? 0, originalPrice: form.originalPrice ?? 0, rating: form.rating ?? 4.5, reviewsCount: form.reviewsCount ?? 0, stock: form.stock ?? 0, categoryId: form.categoryId ?? state.categories[0].id, deliveryDays: form.deliveryDays ?? [3, 6] }, ...state.products];
    actions.updateProducts(next as Product[]);
  };
  return (
    <div>
      <SectionHeader eyebrow="Catalog" title="Product Management" />
      <div className="grid-2">
        <div className="card inner-card form-stack">
          <input value={form.name ?? ''} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Product name" />
          <textarea rows={4} value={form.description ?? ''} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Description" />
          <div className="grid-2">
            <input type="number" value={form.price ?? ''} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} placeholder="Price" />
            <input type="number" value={form.originalPrice ?? ''} onChange={(e) => setForm({ ...form, originalPrice: Number(e.target.value) })} placeholder="Original price" />
          </div>
          <div className="grid-2">
            <input type="number" value={form.stock ?? ''} onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })} placeholder="Stock" />
            <input value={form.slug ?? ''} onChange={(e) => setForm({ ...form, slug: e.target.value })} placeholder="Slug" />
          </div>
          <input value={form.images?.[0] ?? ''} onChange={(e) => setForm({ ...form, images: [e.target.value] })} placeholder="Main image URL" />
          <button className="btn-primary" onClick={save}>Save product</button>
        </div>
        <div className="mini-stack">{state.products.map((product) => <div key={product.id} className="mini-row"><span onClick={() => navigate(`/product/${product.slug}`)}>{product.name}</span><div><button className="text-link" onClick={() => setForm(product)}>Edit</button><button className="text-link" onClick={() => actions.updateProducts(state.products.filter((p) => p.id !== product.id))}>Delete</button></div></div>)}</div>
      </div>
    </div>
  );
};

const CategoryManager = () => {
  const { state, actions } = useApp();
  const move = (index: number, dir: -1 | 1) => {
    const next = [...state.categories];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    actions.updateCategories(next.map((c, i) => ({ ...c, sortOrder: i + 1 })));
  };
  const add = () => actions.updateCategories([...state.categories, { id: `cat-${Date.now()}`, name: 'New Category', slug: `new-category-${Date.now()}`, description: 'Editable category', emoji: '✿', sortOrder: state.categories.length + 1 }]);
  return (
    <div>
      <SectionHeader eyebrow="Catalog" title="Category Management" action="Add category" onAction={add} />
      <div className="mini-stack">{state.categories.sort((a, b) => a.sortOrder - b.sortOrder).map((cat, index) => <div key={cat.id} className="mini-row"><span>{cat.name}</span><div><button className="text-link" onClick={() => move(index, -1)}>Up</button><button className="text-link" onClick={() => move(index, 1)}>Down</button></div></div>)}</div>
    </div>
  );
};

const OrdersManager = () => {
  const { state } = useApp();
  return <div>{state.orders.map((order) => <div key={order.id} className="card inner-card"><strong>{order.id}</strong><p>{order.status} · {money(order.total)} · {order.paymentMethod}</p><div className="timeline">{['Placed', 'Confirmed', 'Packed', 'Shipped', 'Out for Delivery', 'Delivered'].map((step) => <span key={step} className={step === order.status ? 'active' : ''}>{step}</span>)}</div></div>)}</div>;
};

const CouponsManager = () => {
  const { state } = useApp();
  return <div className="mini-stack">{state.coupons.map((coupon) => <div key={coupon.code} className="mini-row"><div><strong>{coupon.code}</strong><p>{coupon.type === 'percentage' ? `${coupon.value}%` : money(coupon.value)} off · Min {money(coupon.minOrder)}</p></div><span>Expires {coupon.expiry}</span></div>)}</div>;
};

const MediaLibrary = () => {
  const { state } = useApp();
  return <div className="product-grid">{state.products.slice(0, 8).map((product) => <article key={product.id} className="media-card"><img src={product.images[0]} alt={product.name} /><strong>{product.name}</strong></article>)}</div>;
};

const ReportsPanel = () => (
  <div className="card inner-card">
    <SectionHeader eyebrow="Exports" title="Analytics & Reports" />
    <div className="chip-row">
      <button className="chip">CSV</button>
      <button className="chip">Excel</button>
      <button className="chip">PDF</button>
    </div>
    <p>Daily, weekly, monthly, and yearly reporting is structured for future Firebase/BigQuery style exports.</p>
  </div>
);

const PagesManager = ({ pageSlug, setPageSlug }: { pageSlug: string; setPageSlug: (value: string) => void }) => {
  const { state, actions } = useApp();
  const page = state.pages[pageSlug as keyof typeof state.pages];
  const [title, setTitle] = useState(page?.title ?? '');
  const [body, setBody] = useState(page?.body ?? '');
  useEffect(() => {
    setTitle(page?.title ?? '');
    setBody(page?.body ?? '');
  }, [pageSlug]);
  return (
    <div>
      <SectionHeader eyebrow="CMS" title="Editable Legal Pages" />
      <select value={pageSlug} onChange={(e) => setPageSlug(e.target.value)}>
        {Object.keys(state.pages).map((slug) => <option key={slug} value={slug}>{titleCase(slug)}</option>)}
      </select>
      <div className="form-stack">
        <input value={title} onChange={(e) => setTitle(e.target.value)} />
        <textarea rows={8} value={body} onChange={(e) => setBody(e.target.value)} />
        <button className="btn-primary" onClick={() => actions.updatePage(pageSlug, { title, body })}>Save page</button>
      </div>
    </div>
  );
};

const AiTools = () => {
  const { state } = useApp();
  const [productId, setProductId] = useState(state.products[0].id);
  const product = state.products.find((item) => item.id === productId)!;
  const title = `${product.name} | Tulip`;
  const description = `Buy ${product.name} in India. ${product.description} Perfect for gifting, elegant styling, and premium everyday wear.`;
  const assistantReply = `I can help you find elegant products under your budget, suggest gifts, or pair ${product.name} with complementary Tulip items.`;
  return (
    <div className="grid-2">
      <div className="card inner-card">
        <SectionHeader eyebrow="AI tools" title="Content Generator" />
        <select value={productId} onChange={(e) => setProductId(e.target.value)}>{state.products.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
        <div className="ai-output"><h4>SEO title</h4><p>{title}</p><h4>SEO description</h4><p>{description}</p></div>
      </div>
      <div className="card inner-card">
        <SectionHeader eyebrow="Assistant" title="English-only Shopping Assistant" />
        <p>{assistantReply}</p>
        <div className="chip-row"><button className="chip">Find gifts by budget</button><button className="chip">Recommend products</button><button className="chip">Explain product</button></div>
      </div>
    </div>
  );
};

const OffersPage = () => {
  const { state, navigate, actions } = useApp();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const clearance = [...state.products].sort((a, b) => discountPct(b) - discountPct(a)).slice(0, 8);
  return (
    <section className="container section-gap">
      <div className="offers-hero">
        <p className="offers-eyebrow">Tulip · Exclusive</p>
        <h1>Offers & Coupons</h1>
        <p>Elegant perks, weekly deals, and gift-ready savings — curated for beautiful little moments.</p>
        <div className="countdown">
          <span className="countdown-label">Deals end in</span>
          {countdownParts(now).map((part, index) => (
            <div key={index} className="countdown-cell">
              <strong>{part.value}</strong>
              <span>{part.label}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="coupon-grid">
        {state.coupons.map((coupon) => (
          <article key={coupon.code} className="coupon-card card">
            <div className="coupon-value">
              <span>{coupon.type === 'percentage' ? `${coupon.value}%` : money(coupon.value)}</span>
              <small>OFF</small>
            </div>
            <div className="coupon-info">
              <strong>{coupon.code}</strong>
              <p>Valid on orders above {money(coupon.minOrder)}</p>
              <span className="coupon-expiry">Expires {coupon.expiry}</span>
            </div>
            <button className="btn-secondary coupon-copy" onClick={() => { navigator.clipboard.writeText(coupon.code).catch(() => undefined); actions.applyCoupon(coupon.code); }}>Copy Code</button>
          </article>
        ))}
      </div>

      <div className="offers-deals">
        <SectionHeader eyebrow="Weekly edit" title="Clearance Picks" />
        <div className="product-grid">
          {clearance.map((product) => (
            <ProductCard key={product.id} product={product} category={state.categories.find((c) => c.id === product.categoryId)} onOpen={() => navigate(`/product/${product.slug}`)} onAdd={() => actions.addToCart(product.id)} onWish={() => actions.toggleWishlist(product.id)} wish={state.wishlist.includes(product.id)} />
          ))}
        </div>
      </div>
    </section>
  );
};

const CategoryPage = ({ slug }: { slug: string }) => {
  const { state, navigate } = useApp();
  const category = state.categories.find((c) => c.slug === slug);
  const items = state.products.filter((product) => product.categoryId === category?.id);
  return <CategoryCollection title={category?.name ?? 'Category'} description={category?.description} emoji={category?.emoji} image={category?.image} items={items} onOpen={(product) => navigate(`/product/${product.slug}`)} />;
};

const CollectionPage = ({ slug }: { slug: string }) => {
  const { state, navigate } = useApp();
  const items = state.products.filter((product) => product.collections.includes(slug));
  const collection = collections.find((c) => c.id === slug);
  return <CategoryCollection title={titleCase(slug.replace(/-/g, ' '))} description={collection?.name ? `A hand-picked ${collection.name.toLowerCase()} edit from the Tulip catalogue.` : undefined} items={items} onOpen={(product) => navigate(`/product/${product.slug}`)} />;
};

const CategoryCollection = ({ title, items, onOpen, description, emoji, image }: { title: string; items: Product[]; onOpen: (product: Product) => void; description?: string; emoji?: string; image?: string }) => {
  const { state, actions, navigate } = useApp();
  const sorted = items.sort((a, b) => discountPct(b) - discountPct(a));
  return (
    <section className="collection-page">
      <div className="collection-hero" style={image ? { backgroundImage: `linear-gradient(100deg, rgba(250,247,255,0.96), rgba(250,247,255,0.72)), url(${image})` } : undefined}>
        <div className="container collection-hero-inner">
          <nav className="breadcrumbs"><button onClick={() => navigate('/')}>Home</button> / <button onClick={() => navigate('/shop')}>Shop</button></nav>
          <p className="collection-eyebrow">{emoji ?? '✦'} · Curated collection</p>
          <h1>{title}</h1>
          <p className="collection-sub">{description ?? 'Explore this curated Tulip edit — elegant, gift-ready, and made to sparkle.'}</p>
          <span className="collection-count">{items.length} {items.length === 1 ? 'piece' : 'pieces'}</span>
        </div>
      </div>
      <div className="container section-gap">
        <div className="product-grid">
          {sorted.map((product) => <ProductCard key={product.id} product={product} category={state.categories.find((c) => c.id === product.categoryId)} onOpen={() => onOpen(product)} onAdd={() => actions.addToCart(product.id)} onWish={() => actions.toggleWishlist(product.id)} wish={state.wishlist.includes(product.id)} />)}
        </div>
      </div>
    </section>
  );
};

const StaticPage = ({ slug }: { slug: keyof typeof defaultPages }) => {
  const { state, navigate } = useApp();
  const page = state.pages[slug];
  return (
    <section className="container section-gap legal-wrap">
      <div className="account-hero">
        <p className="account-hero-eyebrow">Tulip · {titleCase(slug)}</p>
        <h1>{page.title}</h1>
        <p>Clear, honest, and easy to understand.</p>
      </div>
      <div className="card legal-page">
        <p>{page.body}</p>
        <button className="btn-secondary" onClick={() => navigate('/contact')}>{'Need help? Contact us'}</button>
      </div>
    </section>
  );
};

const NotFoundPage = () => {
  const { navigate } = useApp();
  return (
    <section className="container section-gap">
      <div className="account-hero">
        <p className="account-hero-eyebrow">404 · Lost?</p>
        <h1>Page not found</h1>
        <p>The Tulip page you requested does not exist.</p>
      </div>
      <div className="notfound-actions">
        <button className="btn-primary" onClick={() => navigate('/')}>Back to Home</button>
        <button className="btn-secondary" onClick={() => navigate('/shop')}>Browse the Shop</button>
      </div>
    </section>
  );
};

const QuickAssist = () => {
  const { state, navigate } = useApp();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('gift under 1000');
  const result = useMemo(() => smartAssist(value, state.products, state.categories), [value, state.products, state.categories]);
  return (
    <div className="assistant-shell">
      {open ? (
        <div className="assistant-card card">
          <div className="assistant-head"><strong>Tulip Assistant</strong><button onClick={() => setOpen(false)}>×</button></div>
          <input value={value} onChange={(e) => setValue(e.target.value)} placeholder="Ask in English" />
          <p>{result.reply}</p>
          <div className="chip-row">{result.matches.map((product) => <button key={product.id} className="chip" onClick={() => navigate(`/product/${product.slug}`)}>{product.name}</button>)}</div>
        </div>
      ) : null}
      <button className="assistant-toggle" onClick={() => setOpen((v) => !v)}>AI</button>
    </div>
  );
};

const MobileNav = () => {
  const { navigate } = useApp();
  return (
    <nav className="mobile-nav">
      <button onClick={() => navigate('/')}>Home</button>
      <button onClick={() => navigate('/shop')}>Shop</button>
      <button onClick={() => navigate('/offers')}>Offers</button>
      <button onClick={() => navigate('/wishlist')}>Wishlist</button>
      <button onClick={() => navigate('/cart')}>Cart</button>
    </nav>
  );
};

const SummaryLine = ({ label, value, strong }: { label: string; value: string; strong?: boolean }) => <div className={`summary-line ${strong ? 'strong' : ''}`}><span>{label}</span><strong>{value}</strong></div>;

const buildMetrics = (state: AppState) => {
  const revenue = state.orders.reduce((sum, order) => sum + order.total, 0);
  const orders = state.orders.length;
  const aov = orders ? revenue / orders : 0;
  const customers = new Set(state.orders.map((order) => order.address)).size + (state.settings.supportEmail ? 1 : 0);
  const lowStock = state.products.filter((product) => product.stock <= 10).length;
  return [
    { label: 'Revenue', value: money(revenue), sub: 'Lifetime demo revenue' },
    { label: 'Orders', value: String(orders), sub: 'Order lifecycle tracked' },
    { label: 'Customers', value: String(customers), sub: 'Customer accounts' },
    { label: 'AOV', value: money(aov), sub: 'Average order value' },
    { label: 'Best sellers', value: String(topProducts(state.products, 'isBestSeller').length), sub: 'Top performing products' },
    { label: 'Low stock', value: String(lowStock), sub: 'Need restock attention' },
  ];
};

const topProducts = (items: Product[], key: keyof Pick<Product, 'isBestSeller' | 'isTrending' | 'isNewArrival' | 'isFeatured'>) => items.filter((item) => item[key]).slice(0, 4);

const bundleTogether = (products: Product[], excludeId?: string) => products.filter((product) => product.id !== excludeId).filter((product) => product.collections.includes('gift-favorites') || product.collections.includes('featured') || product.collections.includes('best-sellers')).slice(0, 4);

const smartAssist = (input: string, products: Product[], categories: Category[]) => {
  const q = input.toLowerCase();
  const budget = (input.match(/\d+/)?.[0] ? Number(input.match(/\d+/)?.[0]) : 1500) ?? 1500;
  const matches = products.filter((product) => product.price <= budget && (q.includes('gift') ? product.collections.includes('gift-favorites') || product.categoryId.includes('gift') : true)).slice(0, 4);
  let reply = `I found ${matches.length} elegant options under ${money(budget)}.`;
  if (q.includes('gift')) reply = `These Tulip picks work beautifully for gifting under ${money(budget)}.`;
  if (q.includes('jewellery') || q.includes('jewelry')) reply = `I can suggest jewellery, earrings, necklaces, or bracelets within your budget.`;
  return { reply, matches };
};

const computeCouponDiscount = (code: string, subtotal: number, coupons: any[]) => {
  const coupon = coupons.find((item) => item.code.toLowerCase() === code.toLowerCase());
  if (!coupon || subtotal < coupon.minOrder) return 0;
  return coupon.type === 'percentage' ? subtotal * (coupon.value / 100) : coupon.value;
};

const getItemTotal = (item: CartItem, productsById: Map<string, Product>) => {
  const product = productsById.get(item.productId);
  if (!product) return 0;
  const variant = product.variants?.find((v) => v.id === item.variantId);
  const price = variant?.price ?? product.price;
  return price * item.quantity;
};

const deliveryEstimate = (pincode: string, min: number, max: number) => {
  const valid = /^\d{6}$/.test(pincode);
  if (!valid) return `Estimated ${min}-${max} business days`;
  const remoteBoost = Number(pincode.slice(-1)) % 2 === 0 ? 0 : 1;
  return `Estimated ${min + remoteBoost}-${max + remoteBoost} business days`; 
};

const sortProducts = (sort: string) => (a: Product, b: Product) => {
  if (sort === 'newest') return Number(Boolean(b.isNewArrival)) - Number(Boolean(a.isNewArrival));
  if (sort === 'low') return a.price - b.price;
  if (sort === 'high') return b.price - a.price;
  if (sort === 'rated') return b.rating - a.rating;
  if (sort === 'selling') return Number(Boolean(b.isBestSeller)) - Number(Boolean(a.isBestSeller));
  return Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured)) || b.rating - a.rating;
};

const typoMatch = (query: string, value: string) => {
  if (!query) return false;
  const a = query.replace(/[^a-z0-9]/g, '');
  const b = value.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!a || !b) return false;
  if (b.includes(a)) return true;
  return levenshtein(a, b.slice(0, Math.max(a.length, 8))) <= 2;
};

const levenshtein = (a: string, b: string) => {
  const matrix: number[][] = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i += 1) matrix[i][0] = i;
  for (let j = 0; j <= b.length; j += 1) matrix[0][j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      matrix[i][j] = a[i - 1] === b[j - 1] ? matrix[i - 1][j - 1] : Math.min(matrix[i - 1][j - 1] + 1, matrix[i][j - 1] + 1, matrix[i - 1][j] + 1);
    }
  }
  return matrix[a.length][b.length];
};

const titleCase = (value: string) => value.replace(/\b\w/g, (char) => char.toUpperCase()).replace(/-/g, ' ');

const discountPct = (product: Product) => Math.max(0, Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100));

const countdownParts = (time: number) => {
  const target = new Date();
  target.setHours(23, 59, 59, 999);
  const diff = Math.max(0, target.getTime() - time);
  const h = Math.floor(diff / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  const s = Math.floor((diff % 60000) / 1000);
  return [
    { value: String(h).padStart(2, '0'), label: 'hrs' },
    { value: String(m).padStart(2, '0'), label: 'min' },
    { value: String(s).padStart(2, '0'), label: 'sec' },
  ];
};

export default App;
