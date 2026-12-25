// Bill-to-savings maths. Pure functions, no DOM. Every constant arrives as an
// argument so the page can show and edit all of them.
export const YEARS = 25;
export const MIN_KW = 1;
export const LARGE_KW = 500;
export const INVERTER_YEAR = 12; // the one inverter replacement in 25 years
export const LOW_YIELD = 0.85; // the cautious case shown beside payback
// Upper bounds on the constants: beyond these the answer stops meaning anything.
export const LIMITS = { genPerKw: 8, costPerKw: 300000, tariff: 50, areaPerKw: 400 };
export const MAX_BILL = 10000000; // rupees a month
export const MAX_UNITS = 1000000; // kWh a month
export const MAX_AREA = 500000; // sq ft

export const BUILDING = {
  society: { label: 'Housing society', tariff: 10, costPerKw: 55000, fixedShare: 15, creditRate: 100 },
  factory: { label: 'Small factory', tariff: 9, costPerKw: 48000, fixedShare: 20, creditRate: 85 },
  home: { label: 'Large home', tariff: 11, costPerKw: 65000, fixedShare: 10, creditRate: 100 },
};

export const DEFAULTS = {
  mode: 'bill',
  bill: 45000,
  units: 3825,
  building: 'society',
  area: 4500,
  subsidy: 0,
  genPerKw: 4.0,
  costPerKw: BUILDING.society.costPerKw,
  tariff: BUILDING.society.tariff,
  fixedShare: BUILDING.society.fixedShare, // percent of the bill solar cannot offset
  tariffRise: 3,
  degradation: 0.6,
  areaPerKw: 100,
  creditRate: 100, // percent of the energy charge credited per generated unit
  upkeep: 1, // percent of system cost, every year
  inverterCost: 6000, // rupees per kW, once, in INVERTER_YEAR
};

export function estimate(s) {
  const problems = [];
  const bad = (v) => !Number.isFinite(v) || v <= 0;
  if (bad(s.genPerKw) || s.genPerKw > LIMITS.genPerKw) problems.push('genPerKw');
  if (bad(s.costPerKw) || s.costPerKw > LIMITS.costPerKw) problems.push('costPerKw');
  if (bad(s.tariff) || s.tariff > LIMITS.tariff) problems.push('tariff');
  if (bad(s.areaPerKw) || s.areaPerKw > LIMITS.areaPerKw) problems.push('areaPerKw');
  if (!Number.isFinite(s.tariffRise) || s.tariffRise < 0 || s.tariffRise > 15) problems.push('tariffRise');
  if (!Number.isFinite(s.degradation) || s.degradation < 0 || s.degradation > 5) problems.push('degradation');
  if (!Number.isFinite(s.fixedShare) || s.fixedShare < 0 || s.fixedShare > 60) problems.push('fixedShare');
  if (!Number.isFinite(s.creditRate) || s.creditRate < 0 || s.creditRate > 100) problems.push('creditRate');
  if (!Number.isFinite(s.upkeep) || s.upkeep < 0 || s.upkeep > 5) problems.push('upkeep');
  if (!Number.isFinite(s.inverterCost) || s.inverterCost < 0 || s.inverterCost > 50000) problems.push('inverterCost');
  if (problems.length) return { status: 'assumptions', problems };

  // The bill has two parts. Energy charges follow the units and can be
  // offset. Fixed charges, demand charges and taxes on them stay.
  const energyShare = 1 - s.fixedShare / 100;
  const monthlyUnits = s.mode === 'bill' ? (s.bill * energyShare) / s.tariff : s.units;
  const monthlyBill = s.mode === 'bill' ? s.bill : (s.units * s.tariff) / energyShare;
  if (!Number.isFinite(monthlyUnits) || monthlyUnits <= 0) return { status: 'empty' };

  const yearlyUnits = monthlyUnits * 12;
  const kwPerYear = s.genPerKw * 365;
  const neededKw = yearlyUnits / kwPerYear;
  const roofKw = Number.isFinite(s.area) && s.area > 0 ? s.area / s.areaPerKw : 0;

  if (roofKw < MIN_KW) {
    return { status: 'noroof', monthlyUnits, monthlyBill, neededKw, minArea: MIN_KW * s.areaPerKw };
  }
  if (neededKw < MIN_KW) {
    return { status: 'tiny', monthlyUnits, monthlyBill, neededKw, minBill: (MIN_KW * kwPerYear / 12 * s.tariff) / energyShare };
  }

  const limitedBy = roofKw < neededKw ? 'roof' : 'bill';
  const systemKw = Math.floor(Math.min(neededKw, roofKw) * 10) / 10;
  const gross = systemKw * s.costPerKw;
  const subsidy = Math.min(Math.max(Number.isFinite(s.subsidy) ? s.subsidy : 0, 0), gross);
  const cost = gross - subsidy;
  const gen1 = systemKw * kwPerYear;

  const upkeepYear = gross * (s.upkeep / 100);
  const inverter = systemKw * s.inverterCost;
  // One run of the 25 years. yieldFactor 1 is the stated case; LOW_YIELD is
  // the cautious one. Each row: bill reduction, less upkeep, less the
  // inverter in its year.
  const project = (yieldFactor) => {
    const out = [];
    let cumulative = -cost;
    let payback = cost === 0 ? 0 : null;
    for (let y = 1; y <= YEARS; y += 1) {
      const gen = gen1 * yieldFactor * Math.pow(1 - s.degradation / 100, y - 1);
      const tariff = s.tariff * Math.pow(1 + s.tariffRise / 100, y - 1);
      const saving = Math.min(gen, yearlyUnits) * tariff * (s.creditRate / 100);
      const costs = upkeepYear + (y === INVERTER_YEAR ? inverter : 0);
      const net = saving - costs;
      const before = cumulative;
      cumulative += net;
      if (payback === null && cumulative >= 0 && net > 0) payback = y - 1 + (0 - before) / net;
      out.push({ year: y, gen, tariff, saving, costs, net, cumulative });
    }
    return { rows: out, payback };
  };
  const { rows, payback } = project(1);
  const low = project(LOW_YIELD);

  return {
    status: 'ok',
    limitedBy,
    monthlyUnits,
    monthlyBill,
    yearlyUnits,
    neededKw,
    roofKw,
    systemKw,
    roofUsed: Math.min(1, (systemKw * s.areaPerKw) / s.area),
    areaUsed: systemKw * s.areaPerKw,
    gross,
    subsidy,
    subsidyCapped: Number.isFinite(s.subsidy) && s.subsidy > gross,
    cost,
    gen1,
    coverage: Math.min(1, gen1 / yearlyUnits),
    saving1: rows[0].net, // the headline: bill reduction less upkeep
    billCut1: rows[0].saving,
    upkeepYear,
    inverter,
    paybackLow: low.payback,
    yearBill: monthlyBill * 12,
    fixedYear: monthlyBill * 12 * (s.fixedShare / 100),
    remaining1: Math.max(0, monthlyBill * 12 - rows[0].saving),
    billShare: rows[0].saving / (monthlyBill * 12),
    payback,
    total25: rows[YEARS - 1].cumulative,
    large: systemKw > LARGE_KW,
    rows,
  };
}
