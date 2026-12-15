// The everyday percentage questions. Each returns null when the answer would
// mean dividing by zero.

/** What is p% of x? */
export const percentOf = (p: number, x: number) => (p * x) / 100;

/** a is what percent of b? */
export const whatPercent = (a: number, b: number) => (b === 0 ? null : (a / b) * 100);

/** The percentage change going from a to b (positive is an increase). */
export const percentChange = (a: number, b: number) => (a === 0 ? null : ((b - a) / Math.abs(a)) * 100);

/** a is p% of what? */
export const wholeFrom = (a: number, p: number) => (p === 0 ? null : (a * 100) / p);

/** x increased (or, with a negative p, decreased) by p%. */
export const changeBy = (x: number, p: number) => x * (1 + p / 100);
