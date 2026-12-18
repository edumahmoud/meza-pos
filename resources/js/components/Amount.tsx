import React from 'react';
import {money, moneyParts} from '../format';

/**
 * One money value that never wraps and never breaks a card: the currency stays on the same line,
 * digits are tabular, and very large amounts switch to a short form (1.23م ج.م) with the full value on hover.
 */
export default function Amount({value, cents = false, className = ''}: {value: number | string; cents?: boolean; className?: string}) {
  const plain = cents ? Number(value ?? 0) / 100 : Number(value ?? 0);
  const parts = moneyParts(plain);
  return <span title={money(plain)} className={`inline-flex items-baseline gap-1 whitespace-nowrap ${className}`}>
    <bdi dir="ltr" className="tabular-nums">{parts.n}</bdi><span>{parts.u}</span>
  </span>;
}
