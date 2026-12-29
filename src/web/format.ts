/** "120", "120.5", "1 200,50" -> cents. Anything unclear gives null. */
export function parseEuro(s: string): number | null {
  const v = s.replace(/[\s€]/g, '').replace(',', '.');
  return /^\d{1,7}(\.\d{1,2})?$/.test(v) ? Math.round(Number(v) * 100) : null;
}
export const plainEuro = (cents: number) => (cents / 100).toFixed(cents % 100 ? 2 : 0);
export const ref = (id: number) => `B-${1000 + id}`;

/** For searching: "zolc" also finds "Żółć". */
export const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/ł/g, 'l');

export function saveFile(name: string, type: string, content: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
