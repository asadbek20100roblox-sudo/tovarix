import type { RefObject } from 'react';
import { ShoppingCart } from 'lucide-react';

export function CartJump({ panel, label, count, amount }: {
  panel: RefObject<HTMLElement | null>;
  label: string;
  count: number;
  amount: string;
}) {
  function jump() {
    panel.current?.focus({ preventScroll: true });
    panel.current?.scrollIntoView({ block: 'start' });
  }
  return <button className="cart-jump primary-button no-print" type="button" onClick={jump}>
    <ShoppingCart size={18} aria-hidden />{label} · {count}<strong key={amount}>{amount}</strong>
  </button>;
}
