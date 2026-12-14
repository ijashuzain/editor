// Unit converter data. Every unit is defined by how many of the category's base
// unit one of it is (exact values from the international definitions), except
// temperature and fuel economy, which aren't simple multiples and have their own
// formulas.

export interface Unit {
  id: string;
  name: string;
  symbol: string;
  /** Base units in one of this unit. */
  factor?: number;
  /** For units that aren't a plain multiple: to and from the base unit. */
  toBase?: (v: number) => number;
  fromBase?: (v: number) => number;
}

export interface UnitCategory {
  id: string;
  name: string;
  units: Unit[];
  /** Units chosen when the category opens. */
  from: string;
  to: string;
}

const u = (id: string, name: string, symbol: string, factor: number): Unit => ({ id, name, symbol, factor });

const INCH = 0.0254;
const FOOT = 0.3048;
const YARD = 0.9144;
const MILE = 1609.344;
const POUND = 0.45359237;
const GALLON_US = 3.785411784; // litres
const GALLON_UK = 4.54609;
const ACRE = 4046.8564224; // m²

export const CATEGORIES: UnitCategory[] = [
  {
    id: 'length',
    name: 'Length',
    from: 'm',
    to: 'ft',
    units: [
      u('mm', 'Millimetre', 'mm', 0.001),
      u('cm', 'Centimetre', 'cm', 0.01),
      u('m', 'Metre', 'm', 1),
      u('km', 'Kilometre', 'km', 1000),
      u('in', 'Inch', 'in', INCH),
      u('ft', 'Foot', 'ft', FOOT),
      u('yd', 'Yard', 'yd', YARD),
      u('mi', 'Mile', 'mi', MILE),
      u('nmi', 'Nautical mile', 'nmi', 1852),
      u('um', 'Micrometre', 'µm', 1e-6),
      u('nm', 'Nanometre', 'nm', 1e-9),
    ],
  },
  {
    id: 'area',
    name: 'Area',
    from: 'm2',
    to: 'ft2',
    units: [
      u('mm2', 'Square millimetre', 'mm²', 1e-6),
      u('cm2', 'Square centimetre', 'cm²', 1e-4),
      u('m2', 'Square metre', 'm²', 1),
      u('ha', 'Hectare', 'ha', 10_000),
      u('km2', 'Square kilometre', 'km²', 1e6),
      u('in2', 'Square inch', 'in²', INCH * INCH),
      u('ft2', 'Square foot', 'ft²', FOOT * FOOT),
      u('yd2', 'Square yard', 'yd²', YARD * YARD),
      u('cent', 'Cent', 'cent', ACRE / 100),
      u('acre', 'Acre', 'ac', ACRE),
      u('mi2', 'Square mile', 'mi²', MILE * MILE),
    ],
  },
  {
    id: 'volume',
    name: 'Volume',
    from: 'l',
    to: 'gal',
    units: [
      u('ml', 'Millilitre', 'ml', 0.001),
      u('l', 'Litre', 'l', 1),
      u('m3', 'Cubic metre', 'm³', 1000),
      u('tsp', 'Teaspoon (US)', 'tsp', GALLON_US / 768),
      u('tbsp', 'Tablespoon (US)', 'tbsp', GALLON_US / 256),
      u('floz', 'Fluid ounce (US)', 'fl oz', GALLON_US / 128),
      u('cup', 'Cup (US)', 'cup', GALLON_US / 16),
      u('pt', 'Pint (US)', 'pt', GALLON_US / 8),
      u('qt', 'Quart (US)', 'qt', GALLON_US / 4),
      u('gal', 'Gallon (US)', 'gal', GALLON_US),
      u('ptuk', 'Pint (UK)', 'pt UK', GALLON_UK / 8),
      u('galuk', 'Gallon (UK)', 'gal UK', GALLON_UK),
      u('in3', 'Cubic inch', 'in³', 0.016387064),
      u('ft3', 'Cubic foot', 'ft³', 28.316846592),
    ],
  },
  {
    id: 'mass',
    name: 'Weight',
    from: 'kg',
    to: 'lb',
    units: [
      u('mg', 'Milligram', 'mg', 1e-6),
      u('g', 'Gram', 'g', 0.001),
      u('kg', 'Kilogram', 'kg', 1),
      u('t', 'Tonne', 't', 1000),
      u('oz', 'Ounce', 'oz', POUND / 16),
      u('lb', 'Pound', 'lb', POUND),
      u('st', 'Stone', 'st', POUND * 14),
      u('ton', 'Short ton (US)', 'ton', POUND * 2000),
      u('ct', 'Carat', 'ct', 0.0002),
      u('tola', 'Tola', 'tola', 0.0116638038),
    ],
  },
  {
    id: 'temperature',
    name: 'Temperature',
    from: 'c',
    to: 'f',
    units: [
      { id: 'c', name: 'Celsius', symbol: '°C', toBase: (v) => v, fromBase: (v) => v },
      { id: 'f', name: 'Fahrenheit', symbol: '°F', toBase: (v) => ((v - 32) * 5) / 9, fromBase: (v) => (v * 9) / 5 + 32 },
      { id: 'k', name: 'Kelvin', symbol: 'K', toBase: (v) => v - 273.15, fromBase: (v) => v + 273.15 },
    ],
  },
  {
    id: 'speed',
    name: 'Speed',
    from: 'kmh',
    to: 'mph',
    units: [
      u('ms', 'Metre per second', 'm/s', 1),
      u('kmh', 'Kilometre per hour', 'km/h', 1000 / 3600),
      u('mph', 'Mile per hour', 'mph', MILE / 3600),
      u('fts', 'Foot per second', 'ft/s', FOOT),
      u('kn', 'Knot', 'kn', 1852 / 3600),
    ],
  },
  {
    id: 'time',
    name: 'Time',
    from: 'h',
    to: 'min',
    units: [
      u('ms', 'Millisecond', 'ms', 0.001),
      u('s', 'Second', 's', 1),
      u('min', 'Minute', 'min', 60),
      u('h', 'Hour', 'h', 3600),
      u('d', 'Day', 'd', 86_400),
      u('wk', 'Week', 'wk', 604_800),
      u('mo', 'Month (average)', 'mo', 2_629_746),
      u('yr', 'Year (average)', 'yr', 31_556_952),
    ],
  },
  {
    id: 'data',
    name: 'Data',
    from: 'MB',
    to: 'MiB',
    units: [
      u('b', 'Bit', 'bit', 0.125),
      u('B', 'Byte', 'B', 1),
      u('kB', 'Kilobyte', 'kB', 1e3),
      u('MB', 'Megabyte', 'MB', 1e6),
      u('GB', 'Gigabyte', 'GB', 1e9),
      u('TB', 'Terabyte', 'TB', 1e12),
      u('KiB', 'Kibibyte', 'KiB', 1024),
      u('MiB', 'Mebibyte', 'MiB', 1024 ** 2),
      u('GiB', 'Gibibyte', 'GiB', 1024 ** 3),
      u('TiB', 'Tebibyte', 'TiB', 1024 ** 4),
      u('Mbit', 'Megabit', 'Mbit', 1e6 / 8),
      u('Gbit', 'Gigabit', 'Gbit', 1e9 / 8),
    ],
  },
  {
    id: 'pressure',
    name: 'Pressure',
    from: 'bar',
    to: 'psi',
    units: [
      u('pa', 'Pascal', 'Pa', 1),
      u('kpa', 'Kilopascal', 'kPa', 1000),
      u('bar', 'Bar', 'bar', 100_000),
      u('atm', 'Atmosphere', 'atm', 101_325),
      u('psi', 'Pound per square inch', 'psi', (POUND * 9.80665) / (INCH * INCH)),
      u('mmhg', 'Millimetre of mercury', 'mmHg', 133.322387415),
    ],
  },
  {
    id: 'energy',
    name: 'Energy',
    from: 'kcal',
    to: 'kj',
    units: [
      u('j', 'Joule', 'J', 1),
      u('kj', 'Kilojoule', 'kJ', 1000),
      u('cal', 'Calorie', 'cal', 4.184),
      u('kcal', 'Kilocalorie', 'kcal', 4184),
      u('wh', 'Watt-hour', 'Wh', 3600),
      u('kwh', 'Kilowatt-hour', 'kWh', 3.6e6),
      u('btu', 'British thermal unit', 'BTU', 1055.05585262),
    ],
  },
  {
    id: 'power',
    name: 'Power',
    from: 'kw',
    to: 'hp',
    units: [
      u('w', 'Watt', 'W', 1),
      u('kw', 'Kilowatt', 'kW', 1000),
      u('hp', 'Horsepower (mechanical)', 'hp', 745.69987158227022),
      u('ps', 'Horsepower (metric)', 'PS', 735.49875),
    ],
  },
  {
    id: 'angle',
    name: 'Angle',
    from: 'deg',
    to: 'rad',
    units: [u('deg', 'Degree', '°', Math.PI / 180), u('rad', 'Radian', 'rad', 1), u('grad', 'Gradian', 'gon', Math.PI / 200), u('turn', 'Turn', 'turn', 2 * Math.PI)],
  },
  {
    id: 'fuel',
    name: 'Fuel economy',
    from: 'kml',
    to: 'mpg',
    // Base: kilometres per litre. L/100 km is the inverse kind, so it has formulas.
    units: [
      u('kml', 'Kilometre per litre', 'km/l', 1),
      u('mpg', 'Mile per gallon (US)', 'mpg', MILE / 1000 / GALLON_US),
      u('mpguk', 'Mile per gallon (UK)', 'mpg UK', MILE / 1000 / GALLON_UK),
      { id: 'l100', name: 'Litre per 100 km', symbol: 'l/100 km', toBase: (v) => 100 / v, fromBase: (v) => 100 / v },
    ],
  },
];

export const categoryById = (id: string) => CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[0];
export const unitById = (c: UnitCategory, id: string) => c.units.find((x) => x.id === id) ?? c.units[0];

export function convert(value: number, from: Unit, to: Unit): number {
  const base = from.toBase ? from.toBase(value) : value * from.factor!;
  return to.fromBase ? to.fromBase(base) : base / to.factor!;
}

/**
 * A result for people to read: up to 10 significant digits, no trailing zeros,
 * no floating-point noise (0.1 + 0.2 shows as 0.3), and plain digits rather than
 * exponents for everyday sizes.
 */
export function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return '—';
  if (n === 0) return '0';
  const abs = Math.abs(n);
  if (abs >= 1e15 || abs < 1e-7) return n.toPrecision(8).replace(/\.?0+e/, 'e').replace('e+', 'e');
  const fixed = Number(n.toPrecision(10));
  return fixed.toLocaleString('en-US', { maximumFractionDigits: 10, useGrouping: true });
}

/** Read what someone typed: allows commas as thousands separators and a leading "+". */
export function parseNumber(s: string): number | null {
  const t = s.trim().replace(/,/g, '').replace(/^\+/, '');
  if (!t || !/^-?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(t)) return null;
  return Number(t);
}
