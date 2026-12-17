// These keys and values are also used in the participant's locally saved order.
export const roles = [
  { id: 'Kérő', action: 'Kávét kérek', question: 'Milyen kávé esne most jól?' },
  { id: 'Adó', action: 'Kávét adok', question: 'Milyen kávét adnál neki?' },
  { id: 'Megfigyelő', action: 'Megfigyelek', question: 'Mit adnál a hallottak alapján?' }
];

export const categoryNames = ['Klasszikus', 'Tejes', 'Különleges'];
export const drinks = {
  ristretto: { name: 'Ristretto', category: 0, milk: 'optional' },
  espresso: { name: 'Espresso', category: 0, milk: 'optional' },
  doppio: { name: 'Doppio', category: 0, milk: 'optional' },
  lungo: { name: 'Lungo', category: 0, milk: 'optional' },
  americano: { name: 'Americano', category: 0, milk: 'optional' },
  'espresso-macchiato': { name: 'Espresso macchiato', category: 1, milk: 'required' },
  cortado: { name: 'Cortado', category: 1, milk: 'required' },
  cappuccino: { name: 'Cappuccino', category: 1, milk: 'required', syrup: true },
  latte: { name: 'Latte', category: 1, milk: 'required', syrup: true, scoop: true, cream: true },
  'latte-macchiato': { name: 'Latte macchiato', category: 1, milk: 'required', syrup: true, cream: true },
  'flat-white': { name: 'Flat white', category: 1, milk: 'required' },
  'espresso-tonik': { name: 'Espresso-tonik', category: 2, ice: true },
  'melange-becsi': { name: 'Bécsi melange', category: 2, milk: 'required' },
  'ir-kave': { name: 'Ír kávé', category: 2 }
};

const milkTypes = ['Normál tej', 'Laktózmentes tej', 'Szójaital', 'Mandulaital', 'Rizsital', 'Zabital', 'Kókuszital'];
export const fieldNames = {
  drink: 'Ital', caf: 'Koffein', bean: 'Kávébab', milk: 'Tej', temp: 'A tej hőmérséklete',
  sweet: 'Édesítés', qty: 'Cukor mennyisége', dust: 'Szórás', ice: 'Jég', syrup: 'Szirup',
  scoop: 'Fagylalt', cream: 'Tejszínhab', where: 'Fogyasztás', lid: 'Pohártető'
};
export const sugarTypes = ['Fehér cukor', 'Barna cukor'];

export function fields(order) {
  const values = { drink: Object.keys(drinks) };
  const drink = drinks[order.drink];
  if (!drink) return values;
  values.caf = ['Normál', 'Koffeinmentes'];
  if (order.caf === 'Normál') values.bean = ['Kolumbiai', 'Afrikai'];
  if (drink.milk) {
    values.milk = drink.milk === 'optional' ? ['Tej nélkül', ...milkTypes] : milkTypes;
    if (milkTypes.includes(order.milk)) {
      values.temp = ['Forró', 'Langyos', 'Hideg'];
      values.dust = ['Szórás nélkül', 'Fahéj', 'Kakaó'];
    }
  }
  values.sweet = ['Édesítés nélkül', ...sugarTypes, 'Méz', 'Pötyi'];
  if (sugarTypes.includes(order.sweet)) values.qty = ['1 adag', '2 adag'];
  if (drink.ice) values.ice = ['Jég nélkül', 'Jéggel'];
  if (drink.syrup) values.syrup = ['Szirup nélkül', 'Vanília', 'Karamell'];
  if (drink.scoop) values.scoop = ['Fagylalt nélkül', 'Egy gombóc vanília'];
  if (drink.cream) values.cream = ['Tejszínhab nélkül', 'Tejszínhabbal'];
  values.where = ['Helyben', 'Elvitelre'];
  if (order.where === 'Elvitelre') values.lid = ['Tető nélkül', 'Tetővel'];
  return values;
}

export function cleanOrder(order) {
  const clean = {};
  // Parents (drink, caffeine, milk, sugar, serving) precede their dependent fields.
  for (const key of Object.keys(fieldNames)) {
    if (fields(clean)[key]?.includes(order[key])) clean[key] = order[key];
  }
  return clean;
}

export const stepFields = {
  drink: ['drink'], brew: ['caf', 'bean'], milk: ['milk', 'temp'], sweet: ['sweet', 'qty'],
  extras: ['dust', 'ice', 'syrup', 'scoop', 'cream'], serve: ['where', 'lid']
};

export function stepsFor(order) {
  const available = fields(order);
  return Object.keys(stepFields).filter(step => stepFields[step].some(key => available[key]));
}

export function readyFor(step, order) {
  const available = fields(order);
  return stepFields[step].every(key => !available[key] || available[key].includes(order[key]));
}

export function sweetLine(order) {
  if (sugarTypes.includes(order.sweet)) return parseInt(order.qty, 10) + ' kocka ' + order.sweet.toLocaleLowerCase('hu');
  return order.sweet === 'Édesítés nélkül' ? 'Cukor nélkül' : order.sweet;
}

export function photoFor(order) {
  if (order.where !== 'Elvitelre') return order.drink || 'espresso';
  const cold = order.drink === 'espresso-tonik';
  if (order.lid === 'Tetővel') return cold ? 'hideg-teto' : 'papir-teto';
  return cold ? 'hideg-pohar' : 'papirpohar';
}
