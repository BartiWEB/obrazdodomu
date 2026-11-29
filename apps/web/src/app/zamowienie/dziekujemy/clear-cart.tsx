'use client';

import { useEffect } from 'react';
import { useCart } from '@/lib/cart-store';

/** Po powrocie ze Stripe koszyk jest już zamówieniem — czyścimy go. */
export function ClearCartOnMount() {
  const clear = useCart((s) => s.clear);
  useEffect(() => clear(), [clear]);
  return null;
}
