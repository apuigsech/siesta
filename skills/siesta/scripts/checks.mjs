export const demand = (condition, message) => { if (!condition) throw new Error(message); };
export const strings = x => Array.isArray(x) && x.every(v => typeof v === 'string' && v.trim());
