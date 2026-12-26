/**
 * Arithmétique monétaire XOF (unité mineure = 1 XOF, entiers stricts, zéro flottant).
 * Conforme au contrat docs/specs/comptabilite-syscohada.md §1.1.
 */

export type Xof = number & { readonly __brand: "Xof" };

export class MoneyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MoneyError";
  }
}

export function xof(value: number): Xof {
  if (!Number.isSafeInteger(value)) {
    throw new MoneyError(`Montant XOF invalide (entier sûr requis) : ${String(value)}`);
  }
  return (value === 0 ? 0 : value) as Xof;
}

export const ZERO_XOF: Xof = xof(0);

export function addXof(a: Xof, b: Xof): Xof {
  return xof(a + b);
}

export function subXof(a: Xof, b: Xof): Xof {
  return xof(a - b);
}

export function sumXof(values: readonly Xof[]): Xof {
  let total = 0;
  for (const v of values) {
    total += v;
    if (!Number.isSafeInteger(total)) {
      throw new MoneyError("Dépassement de capacité lors de la somme XOF");
    }
  }
  return xof(total);
}

/**
 * Division entière avec arrondi demi-pair (half-even / banker's rounding).
 * Implémentée en BigInt pour éviter toute imprécision flottante.
 */
export function divideHalfEven(numerator: Xof, denominator: number): Xof {
  if (!Number.isSafeInteger(denominator) || denominator === 0) {
    throw new MoneyError(`Dénominateur invalide : ${String(denominator)}`);
  }

  let num = BigInt(numerator);
  let den = BigInt(denominator);

  if (den < 0n) {
    num = -num;
    den = -den;
  }

  const sign = num < 0n ? -1n : 1n;
  const absNum = num < 0n ? -num : num;

  const quotient = absNum / den;
  const remainder = absNum % den;
  const twiceRemainder = remainder * 2n;

  let roundedAbs = quotient;
  if (twiceRemainder > den) {
    roundedAbs = quotient + 1n;
  } else if (twiceRemainder === den && quotient % 2n !== 0n) {
    roundedAbs = quotient + 1n;
  }

  const result = Number(sign * roundedAbs);
  return xof(result);
}

/**
 * Formate un montant XOF avec séparateur d'espace et devise XOF, sans décimales.
 * Exemple : 2205000 -> "2 205 000 XOF"
 */
export function formatXof(amount: Xof): string {
  const sign = amount < 0 ? "-" : "";
  const digits = Math.abs(amount).toString();
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${sign}${grouped} XOF`;
}
