import { describe, expect, it } from "vitest";
import {
  MoneyError,
  ZERO_XOF,
  addXof,
  divideHalfEven,
  formatXof,
  subXof,
  sumXof,
  xof,
} from "./money";

describe("money.ts (arithmétique XOF)", () => {
  it("accepte les entiers sûrs et rejette les flottants ou NaN", () => {
    expect(xof(0)).toBe(0);
    expect(xof(2_205_000)).toBe(2_205_000);
    expect(xof(-50_000)).toBe(-50_000);
    expect(() => xof(10.5)).toThrow(MoneyError);
    expect(() => xof(Number.NaN)).toThrow(MoneyError);
    expect(() => xof(Number.POSITIVE_INFINITY)).toThrow(MoneyError);
  });

  it("additionne, soustrait et somme exactement en entiers", () => {
    expect(addXof(xof(1_000), xof(2_500))).toBe(3_500);
    expect(subXof(xof(1_000), xof(2_500))).toBe(-1_500);
    expect(sumXof([xof(100), xof(200), xof(300)])).toBe(600);
    expect(sumXof([])).toBe(ZERO_XOF);
  });

  it("applique l'arrondi demi-pair (half-even) sur les divisions", () => {
    // 0.5 -> 0 (pair)
    expect(divideHalfEven(xof(1), 2)).toBe(0);
    // 1.5 -> 2 (pair)
    expect(divideHalfEven(xof(3), 2)).toBe(2);
    // 2.5 -> 2 (pair)
    expect(divideHalfEven(xof(5), 2)).toBe(2);
    // 3.5 -> 4 (pair)
    expect(divideHalfEven(xof(7), 2)).toBe(4);
    // Négatifs symétriques : -2.5 -> -2, -3.5 -> -4
    expect(divideHalfEven(xof(-5), 2)).toBe(-2);
    expect(divideHalfEven(xof(-7), 2)).toBe(-4);
    // Cas non-demi
    expect(divideHalfEven(xof(10), 3)).toBe(3);
    expect(divideHalfEven(xof(11), 3)).toBe(4);
    // Division par zéro interdite
    expect(() => divideHalfEven(xof(100), 0)).toThrow(MoneyError);
  });

  it("formate les montants en XOF sans décimales", () => {
    expect(formatXof(xof(0))).toBe("0 XOF");
    expect(formatXof(xof(2_205_000))).toBe("2 205 000 XOF");
    expect(formatXof(xof(-13_505_000))).toBe("-13 505 000 XOF");
  });
});
