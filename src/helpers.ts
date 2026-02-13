import fs from 'fs';

export const listToNum = (list: Array<string | number>): number => {
  if (!Array.isArray(list) || list.length === 0) {
    throw new Error('Empty list');
  }
  const numbers = String(list.join('')).match(/-?\d+\.?\d*/g);
  if (!numbers || numbers.length === 0) {
    throw new Error('No numbers');
  }
  return Math.trunc(parseFloat(numbers[0]));
};

export const formatRating = (items: string[]): number => {
  if (!Array.isArray(items) || items.length === 0) {
    return 0;
  }
  const value = items.join('').replace(',', '.');
  const number = parseFloat(value);
  return Number.isNaN(number) ? 0 : number;
};

export const writeJsonTxt = (result: unknown, file: string): void => {
  fs.writeFileSync(file, JSON.stringify(result, null, 4), { encoding: 'utf-8' });
};

export const formDate = (dateString: string): number => {
  const ms = Date.parse(dateString);
  if (Number.isNaN(ms)) {
    return 0;
  }
  return ms / 1000;
};

export const getCountStar = (classNames: string[]): number => {
  let starCount = 0;
  if (!Array.isArray(classNames)) {
    return starCount;
  }
  for (const className of classNames) {
    if (className.includes('_empty')) {
      continue;
    }
    if (className.includes('_half')) {
      starCount += 0.5;
      continue;
    }
    starCount += 1;
  }
  return starCount;
};
