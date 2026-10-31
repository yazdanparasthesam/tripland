import { fromISODate, toISODate } from './dates.js';

export const travelStyles = ['تاریخی', 'طبیعت‌گردی', 'ماجراجویی', 'غذا و کافه', 'شکم‌چرانی', 'فرهنگی و هنری', 'زیارتی', 'خانوادگی', 'خرید و بازار'];

/** Divide returned suggestions over the inclusive trip dates without inventing places. */
export function buildTripDays(start, count, places) {
  const startDate = fromISODate(start);
  if (!startDate || !Number.isInteger(count) || count < 1 || count > 30) return [];
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(startDate);
    date.setDate(date.getDate() + index);
    // At most three per day; distribute a short list rather than duplicating it.
    const first = Math.floor(index * Math.min(places.length, count * 3) / count);
    const last = Math.floor((index + 1) * Math.min(places.length, count * 3) / count);
    return { date: toISODate(date), places: places.slice(first, last) };
  });
}
