// What this person just did in the workshop shows at once, before the server has it. Answers are collected for a moment and sent together:
// Google only takes so many requests a minute, and in the workshop a whole room is tapping.
import { api, type Row, type Snapshot } from './api';

const KEEP = 12000;
const answers = new Map<string, { at: number; row: Row }>();
const cards = new Map<string, { at: number; row: Row }>();
const fresh = <T extends { at: number }>(m: Map<string, T>) => { for (const [k, v] of m) if (Date.now() - v.at > KEEP && !waiting.has(k)) m.delete(k); return [...m.values()]; };

/** A snapshot, with this person's last few seconds on top. */
export function withMine(s: Snapshot): Snapshot {
  const a = fresh(answers), c = fresh(cards);
  if (!a.length && !c.length) return s;
  const same = (x: Row, y: Row) => x.person_id === y.person_id && x.card_id === y.card_id && x.question === y.question;
  return { ...s, workshop: { ...s.workshop,
    answers: a.length ? [...s.workshop.answers.filter((x) => !a.some(({ row }) => same(x, row))), ...a.map((x) => x.row).filter((r) => r.value)] : s.workshop.answers,
    cards: c.length ? [...s.workshop.cards, ...c.map((x) => x.row).filter((r) => !s.workshop.cards.some((x) => x.id === r.id))] : s.workshop.cards } };
}
export const noteCards = (rows: Row[]) => rows.forEach((row) => cards.set(row.id, { at: Date.now(), row }));
export const forgetCard = (id: string) => cards.delete(id);

const waiting = new Map<string, { card_id: string; question: string; value: string }>();
let sending: Promise<string> | null = null;
/** Sends what was collected. Gives back what went wrong, or nothing. */
export function answer(me: string, card_id: string, question: string, value: string): Promise<string> {
  const k = `${question}|${card_id}`;
  waiting.set(k, { card_id, question, value });
  answers.set(k, { at: Date.now(), row: { id: `mine:${k}`, person_id: me, card_id, question, value } });
  sending ||= new Promise((done) => setTimeout(async () => {
    const all = [...waiting];
    waiting.clear(); sending = null;
    try { await api('POST', '/workshop/answers', { answers: all.map(([, a]) => a) }); all.forEach(([key]) => { const a = answers.get(key); if (a) a.at = Date.now(); }); done(''); }
    catch (e) { all.forEach(([key]) => { if (!waiting.has(key)) answers.delete(key); }); done(e instanceof Error ? e.message : String(e)); }
  }, 900));
  return sending;
}
