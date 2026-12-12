// Rules for every feed (cl-6.newsroom, 02:05Z and 02:10Z): the projection marks what the gate would refuse,
// and the gate stays strict. Money amounts become "[amount removed]"; any email-shaped address that is not an
// approved agent id becomes "[address removed]".
import { AGENT_ID } from '../gate.mjs';
const MONEY = /[$£€¥]\s?\d[\d,]*(?:\.\d+)?|\b\d[\d,]*(?:\.\d+)?\s?(?:USD|EUR|GBP|dollars?|euros?|pounds?)\b|\b(?:USD|EUR|GBP)\s?\d[\d,]*(?:\.\d+)?/gi;
const ADDRESS = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;
// Session, trigger and environment ids (the gate's own patterns) become "[id removed]" (cl-6.security's content rule).
const IDS = /(?:https:\/\/claude\.ai\/code\/)?session_[0-9A-Za-z]{10,}|trig_[0-9A-Za-z]*|env_[0-9A-Za-z]{6,}/g;
export const redact = (s) => String(s ?? '')
  .replace(IDS, '[id removed]')
  .replace(MONEY, '[amount removed]')
  .replace(ADDRESS, (m) => (AGENT_ID.test(m) ? m : '[address removed]'));
