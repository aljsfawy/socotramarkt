import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { CartItem } from '../types/database';
import { useToast } from './ToastContext';

const CART_STORAGE_KEY = 'socotra_market_cart_v1';

interface CartContextValue {
  items: CartItem[];
  totalCount: number;
  drawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  addToCart: (item: Omit<CartItem, 'key'>) => void;
  updateQuantity: (key: string, quantity: number) => void;
  removeFromCart: (key: string) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const toast = useToast();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore storage errors
    }
  }, [items]);

  const addToCart = useCallback(
    (incoming: Omit<CartItem, 'key'>) => {
      const id =
        incoming.itemType === 'store_product'
          ? incoming.productId
          : incoming.listingId;
      const key = `${incoming.itemType}:${id}`;

      if (incoming.maxQuantity <= 0) {
        toast.error('هذا المنتج نفد من المخزون حالياً');
        return;
      }

      setItems((prev) => {
        const idx = prev.findIndex((i) => i.key === key);
        if (idx >= 0) {
          const existing = prev[idx];
          const nextQty = Math.min(
            existing.maxQuantity,
            existing.quantity + incoming.quantity
          );
          if (nextQty === existing.quantity) {
            toast.info('وصلت إلى الحد الأقصى للكمية المتوفرة');
            return prev;
          }
          const copy = [...prev];
          copy[idx] = { ...existing, quantity: nextQty };
          toast.success('تم تحديث الكمية في السلة', incoming.title);
          return copy;
        }
        toast.success('تمت الإضافة إلى السلة', incoming.title);
        return [...prev, { ...incoming, key }];
      });
    },
    [toast]
  );

  const updateQuantity = useCallback((key: string, quantity: number) => {
    setItems((prev) =>
      prev
        .map((it) =>
          it.key === key
            ? { ...it, quantity: Math.min(it.maxQuantity, Math.max(0, quantity)) }
            : it
        )
        .filter((it) => it.quantity > 0)
    );
  }, []);

  const removeFromCart = useCallback((key: string) => {
    setItems((prev) => prev.filter((it) => it.key !== key));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const totalCount = useMemo(
    () => items.reduce((sum, it) => sum + it.quantity, 0),
    [items]
  );

  return (
    <CartContext.Provider
      value={{
        items,
        totalCount,
        drawerOpen,
        openDrawer: () => setDrawerOpen(true),
        closeDrawer: () => setDrawerOpen(false),
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
