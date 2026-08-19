export type Category = {
  id: string;
  name: string;
  slug: string;
  description: string;
  emoji: string;
  sortOrder: number;
  image?: string;
};

export type Variant = {
  id: string;
  name: string;
  color?: string;
  size?: string;
  design?: string;
  price?: number;
  originalPrice?: number;
  stock: number;
  image?: string;
};

export type Product = {
  id: string;
  slug: string;
  name: string;
  description: string;
  features: string[];
  categoryId: string;
  tags: string[];
  collections: string[];
  price: number;
  originalPrice: number;
  rating: number;
  reviewsCount: number;
  stock: number;
  images: string[];
  colors: string[];
  isNewArrival?: boolean;
  isBestSeller?: boolean;
  isTrending?: boolean;
  isFeatured?: boolean;
  isFlashSale?: boolean;
  flashEndsAt?: string;
  badge?: string;
  deliveryDays: [number, number];
  variants?: Variant[];
  seoTitle?: string;
  seoDescription?: string;
  whatsappNote?: string;
};

export type CartItem = {
  id: string;
  productId: string;
  quantity: number;
  variantId?: string;
  saved?: boolean;
  gift?: GiftOptions;
};

export type GiftOptions = {
  isGift: boolean;
  wrapping: boolean;
  message: string;
  recipientName: string;
  recipientAddress: string;
  occasion: string;
};

export type Review = {
  id: string;
  productId: string;
  name: string;
  rating: number;
  comment: string;
  verified: boolean;
  helpful: number;
  createdAt: string;
};

export type Coupon = {
  code: string;
  type: 'percentage' | 'fixed';
  value: number;
  minOrder: number;
  expiry: string;
  usageLimit?: number;
  customerLimit?: number;
  firstOrderOnly?: boolean;
  categoryIds?: string[];
  productIds?: string[];
};

export type OrderStatus = 'Placed' | 'Confirmed' | 'Packed' | 'Shipped' | 'Out for Delivery' | 'Delivered';

export type Order = {
  id: string;
  placedAt: string;
  status: OrderStatus;
  items: CartItem[];
  couponCode?: string;
  subtotal: number;
  discount: number;
  deliveryFee: number;
  tax: number;
  total: number;
  address: string;
  tracking: string;
  paymentMethod: string;
  isGift?: boolean;
};

export type AppState = {
  catalogVersion?: number;
  categories: Category[];
  products: Product[];
  reviews: Review[];
  coupons: Coupon[];
  pages: Record<string, { title: string; body: string }>;
  cart: CartItem[];
  wishlist: string[];
  recentlyViewed: string[];
  orders: Order[];
  notifications: { id: string; title: string; body: string; time: string }[];
  settings: {
    tagline: string;
    whatsappNumber: string;
    instagramUrl: string;
    welcomeOffer: string;
    supportEmail: string;
  };
};
