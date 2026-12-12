"use client";

/**
 * StoreProvider — poori site ka shared client state:
 *   - kaun signed in hai (user)
 *   - bag (cart) aur uska drawer khula hai ya nahi
 *   - wishlist mein kaunsi books hain
 *
 * Asli data hamesha backend mein hai; yeh sirf uski taaza copy rakhta hai taaki
 * header ka bag count, heart icon wagairah turant update ho sakein.
 */
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ApiError, api, errorMessage } from "@/services/api";
import type { Cart, User, Wishlist } from "@/types/api";
import { useToast } from "./ToastProvider";

interface StoreValue {
  user: User | null;
  /** true jab tak pehli baar /auth/me ka jawab nahi aaya. */
  authLoading: boolean;
  setUser: (user: User | null) => void;
  signOut: () => Promise<void>;

  cart: Cart | null;
  setCart: (cart: Cart) => void;
  refreshCart: () => Promise<void>;
  addToCart: (bookId: string, quantity?: number) => Promise<boolean>;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;

  wishlistIds: Set<string>;
  toggleWishlist: (bookId: string) => Promise<void>;
  setWishlist: (wishlist: Wishlist) => void;

  /** Login na ho to login page par bhejta hai aur false lautata hai. */
  requireSignIn: (message?: string) => boolean;
}

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const toast = useToast();
  const [user, setUserState] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [cart, setCart] = useState<Cart | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [wishlistIds, setWishlistIds] = useState<Set<string>>(new Set());

  const setWishlist = useCallback((wishlist: Wishlist) => {
    setWishlistIds(new Set(wishlist.items.map((item) => item.book.id)));
  }, []);

  const loadUserData = useCallback(async () => {
    const [cartData, wishlistData] = await Promise.all([api.get<Cart>("/cart"), api.get<Wishlist>("/wishlist")]);
    setCart(cartData);
    setWishlist(wishlistData);
  }, [setWishlist]);

  // Page khulte hi: "kya koi signed in hai?"
  useEffect(() => {
    let cancelled = false;
    api
      .get<{ user: User | null }>("/auth/me")
      .then(async ({ user: me }) => {
        if (cancelled) return;
        setUserState(me);
        if (me) await loadUserData();
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setAuthLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loadUserData]);

  const setUser = useCallback(
    (next: User | null) => {
      setUserState(next);
      if (next) {
        loadUserData().catch(() => undefined);
      } else {
        setCart(null);
        setWishlistIds(new Set());
      }
    },
    [loadUserData],
  );

  const signOut = useCallback(async () => {
    await api.post("/auth/logout").catch(() => undefined);
    setUser(null);
    setCartOpen(false);
    router.push("/");
    router.refresh();
    toast("You have signed out.", "info");
  }, [router, setUser, toast]);

  const requireSignIn = useCallback(
    (message = "Sign in to continue.") => {
      if (user) return true;
      toast(message, "info");
      const next = typeof window === "undefined" ? "/" : window.location.pathname + window.location.search;
      router.push(`/login?next=${encodeURIComponent(next)}`);
      return false;
    },
    [router, toast, user],
  );

  const refreshCart = useCallback(async () => {
    if (!user) return;
    setCart(await api.get<Cart>("/cart"));
  }, [user]);

  const addToCart = useCallback(
    async (bookId: string, quantity = 1) => {
      if (!requireSignIn("Sign in to add books to your bag.")) return false;
      try {
        const updated = await api.post<Cart>("/cart/items", { bookId, quantity });
        setCart(updated);
        setCartOpen(true);
        return true;
      } catch (error) {
        toast(errorMessage(error), "error");
        if (error instanceof ApiError && error.status === 401) setUser(null);
        return false;
      }
    },
    [requireSignIn, setUser, toast],
  );

  const toggleWishlist = useCallback(
    async (bookId: string) => {
      if (!requireSignIn("Sign in to save books for later.")) return;
      const saved = wishlistIds.has(bookId);
      // Turant UI badlo (optimistic), galti ho to wapas.
      setWishlistIds((ids) => {
        const next = new Set(ids);
        if (saved) next.delete(bookId);
        else next.add(bookId);
        return next;
      });
      try {
        const updated = saved
          ? await api.delete<Wishlist>(`/wishlist/items/${bookId}`)
          : await api.post<Wishlist>("/wishlist/items", { bookId });
        setWishlist(updated);
        toast(saved ? "Removed from your wishlist." : "Saved to your wishlist.");
      } catch (error) {
        setWishlistIds((ids) => {
          const next = new Set(ids);
          if (saved) next.add(bookId);
          else next.delete(bookId);
          return next;
        });
        toast(errorMessage(error), "error");
      }
    },
    [requireSignIn, setWishlist, toast, wishlistIds],
  );

  const value = useMemo<StoreValue>(
    () => ({
      user,
      authLoading,
      setUser,
      signOut,
      cart,
      setCart,
      refreshCart,
      addToCart,
      cartOpen,
      setCartOpen,
      wishlistIds,
      toggleWishlist,
      setWishlist,
      requireSignIn,
    }),
    [user, authLoading, setUser, signOut, cart, refreshCart, addToCart, cartOpen, wishlistIds, toggleWishlist, setWishlist, requireSignIn],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const context = useContext(StoreContext);
  if (!context) throw new Error("useStore must be used inside StoreProvider");
  return context;
}
