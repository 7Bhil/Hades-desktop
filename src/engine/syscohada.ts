import { type Ledger } from "./ledger";
import { ZERO_XOF, addXof, subXof, xof, type Xof } from "./money";

export type ProductRubric =
  | "TA"
  | "TB"
  | "TC"
  | "TD"
  | "TE"
  | "TF"
  | "TG"
  | "TH"
  | "TI"
  | "TJ"
  | "TK"
  | "TL"
  | "TM"
  | "TN"
  | "TO";

export type ChargeRubric =
  | "RA"
  | "RB"
  | "RC"
  | "RD"
  | "RE"
  | "RF"
  | "RG"
  | "RH"
  | "RI"
  | "RJ"
  | "RK"
  | "RL"
  | "RM"
  | "RN"
  | "RO"
  | "RP"
  | "RQ"
  | "RS";

export type SigCode = "XA" | "XB" | "XC" | "XD" | "XE" | "XF" | "XG" | "XH" | "XI";

export type IncomeStatementCascade = Record<ProductRubric | ChargeRubric | SigCode, Xof>;

export interface BalanceSheet {
  readonly fixedAssetsGross: Xof;
  readonly fixedAssetsDepreciation: Xof;
  readonly fixedAssetsNet: Xof;
  readonly inventory: Xof;
  readonly receivables: Xof;
  readonly currentAssetsTotal: Xof;
  readonly cashAssets: Xof;
  readonly totalAssets: Xof;
  readonly equity: Xof;
  readonly netIncome: Xof;
  readonly financialDebt: Xof;
  readonly currentLiabilities: Xof;
  readonly cashLiabilities: Xof;
  readonly totalLiabilitiesAndEquity: Xof;
  readonly isBalanced: boolean;
}

const PRODUCT_PREFIXES: Record<ProductRubric, readonly string[]> = {
  TA: ["701"],
  TB: ["702", "703", "704"],
  TC: ["705", "706"],
  TD: ["707"],
  TE: ["73"],
  TF: ["72"],
  TG: ["71"],
  TH: ["75"],
  TI: ["781"],
  TJ: ["791", "798", "799"],
  TK: ["77"],
  TL: ["797"],
  TM: ["787"],
  TN: ["82"],
  TO: ["84", "86", "88"],
};

const CHARGE_PREFIXES: Record<ChargeRubric, readonly string[]> = {
  RA: ["601"],
  RB: ["6031"],
  RC: ["602"],
  RD: ["6032"],
  RE: ["604", "605", "608"],
  RF: ["6033"],
  RG: ["61"],
  RH: ["62", "63"],
  RI: ["64"],
  RJ: ["65"],
  RK: ["66"],
  RL: ["681", "691"],
  RM: ["67"],
  RN: ["697"],
  RO: ["81"],
  RP: ["83", "85"],
  RQ: ["87"],
  RS: ["89"],
};

/**
 * Calcule le solde net (débit - crédit) par compte.
 * Positif = solde débiteur ; Négatif = solde créditeur.
 */
export function computeAccountNetBalances(ledger: Ledger): Map<string, Xof> {
  const balances = new Map<string, Xof>();
  for (const entry of ledger.entries) {
    for (const line of entry.lines) {
      const prev = balances.get(line.accountCode) ?? ZERO_XOF;
      const next = addXof(prev, subXof(line.debit, line.credit));
      balances.set(line.accountCode, next);
    }
  }
  return balances;
}

function sumByPrefixes(
  balances: ReadonlyMap<string, Xof>,
  prefixes: readonly string[],
  creditPositive: boolean,
): Xof {
  let total = 0;
  for (const [account, balance] of balances.entries()) {
    if (prefixes.some((p) => account.startsWith(p))) {
      total += creditPositive ? -balance : balance;
    }
  }
  return xof(total);
}

/**
 * Calcule la cascade complète du compte de résultat SYSCOHADA révisé (XA..XI).
 */
export function computeIncomeStatementCascade(
  balances: ReadonlyMap<string, Xof>,
): IncomeStatementCascade {
  const p = {} as Record<ProductRubric, Xof>;
  for (const code of Object.keys(PRODUCT_PREFIXES) as ProductRubric[]) {
    p[code] = sumByPrefixes(balances, PRODUCT_PREFIXES[code], true);
  }

  const c = {} as Record<ChargeRubric, Xof>;
  for (const code of Object.keys(CHARGE_PREFIXES) as ChargeRubric[]) {
    c[code] = sumByPrefixes(balances, CHARGE_PREFIXES[code], false);
  }

  const XA = xof(p.TA - (c.RA + c.RB));
  const XB = xof(p.TA + p.TB + p.TC + p.TD);
  const XC = xof(
    XA +
      (p.TE + p.TF + p.TG + p.TH + p.TI) -
      (c.RC + c.RD + c.RE + c.RF + c.RG + c.RH + c.RI + c.RJ),
  );
  const XD = xof(XC - c.RK);
  const XE = xof(XD + p.TJ - c.RL);
  const XF = xof(p.TK + p.TL + p.TM - (c.RM + c.RN));
  const XG = xof(XE + XF);
  const XH = xof(p.TN + p.TO - (c.RO + c.RP));
  const XI = xof(XG + XH - c.RQ - c.RS);

  return {
    ...p,
    ...c,
    XA,
    XB,
    XC,
    XD,
    XE,
    XF,
    XG,
    XH,
    XI,
  };
}

function startsWithAny(code: string, prefixes: readonly string[]): boolean {
  return prefixes.some((p) => code.startsWith(p));
}

/**
 * Calcule le bilan SYSCOHADA révisé (Actif / Passif) avec contrôle d'équilibre.
 */
export function computeBalanceSheet(
  balances: ReadonlyMap<string, Xof>,
  netIncome: Xof,
): BalanceSheet {
  let fixedAssetsGross = 0;
  let fixedAssetsDepreciation = 0;
  let inventory = 0;
  let receivables = 0;
  let cashAssets = 0;
  let equityBeforeResult = 0;
  let financialDebt = 0;
  let currentLiabilities = 0;
  let cashLiabilities = 0;

  for (const [account, balance] of balances.entries()) {
    if (account.startsWith("2")) {
      if (startsWithAny(account, ["28", "29"])) {
        fixedAssetsDepreciation += -balance;
      } else {
        fixedAssetsGross += balance;
      }
    } else if (account.startsWith("3")) {
      inventory += balance;
    } else if (startsWithAny(account, ["41", "44", "47"]) && balance > 0) {
      receivables += balance;
    } else if (account.startsWith("5") && balance > 0) {
      cashAssets += balance;
    }

    if (startsWithAny(account, ["10", "11", "12", "14"])) {
      equityBeforeResult += -balance;
    } else if (startsWithAny(account, ["16", "17", "18"])) {
      financialDebt += -balance;
    } else if (startsWithAny(account, ["40", "42", "43", "44", "47"]) && balance < 0) {
      currentLiabilities += -balance;
    } else if (account.startsWith("5") && balance < 0) {
      cashLiabilities += -balance;
    }
  }

  const fixedAssetsNet = fixedAssetsGross - fixedAssetsDepreciation;
  const currentAssetsTotal = inventory + receivables;
  const totalAssets = fixedAssetsNet + currentAssetsTotal + cashAssets;
  const equity = equityBeforeResult + netIncome;
  const totalLiabilitiesAndEquity = equity + financialDebt + currentLiabilities + cashLiabilities;

  return {
    fixedAssetsGross: xof(fixedAssetsGross),
    fixedAssetsDepreciation: xof(fixedAssetsDepreciation),
    fixedAssetsNet: xof(fixedAssetsNet),
    inventory: xof(inventory),
    receivables: xof(receivables),
    currentAssetsTotal: xof(currentAssetsTotal),
    cashAssets: xof(cashAssets),
    totalAssets: xof(totalAssets),
    equity: xof(equity),
    netIncome,
    financialDebt: xof(financialDebt),
    currentLiabilities: xof(currentLiabilities),
    cashLiabilities: xof(cashLiabilities),
    totalLiabilitiesAndEquity: xof(totalLiabilitiesAndEquity),
    isBalanced: totalAssets === totalLiabilitiesAndEquity,
  };
}
