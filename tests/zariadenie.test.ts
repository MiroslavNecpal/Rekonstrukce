import { describe, expect, it } from 'vitest';
import { jeMobil } from '../src/zariadenie';

const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/26.0 Safari/605.1.15';
const WIN = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36';
const LINUX = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36';

describe('appka iba na počítači', () => {
  it.each([
    ['iPhone', { ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) Mobile/15E148', dotykov: 5, ibaDotyk: true }],
    ['Android', { ua: 'Mozilla/5.0 (Linux; Android 16) Chrome/140 Mobile Safari/537.36', mobil: true, dotykov: 5, ibaDotyk: true }],
    ['iPad hlásiaci sa ako Mac', { ua: MAC, dotykov: 5, ibaDotyk: false }],
    ['Android s verziou pre počítač', { ua: LINUX, mobil: false, dotykov: 5, ibaDotyk: true }],
  ])('%s je zablokovaný', (_, z) => expect(jeMobil(z)).toBe(true));
  it.each([
    ['Mac', { ua: MAC, dotykov: 0, ibaDotyk: false }],
    ['Windows', { ua: WIN, mobil: false, dotykov: 0, ibaDotyk: false }],
    ['notebook s dotykovým displejom', { ua: WIN, mobil: false, dotykov: 10, ibaDotyk: false }],
  ])('%s funguje', (_, z) => expect(jeMobil(z)).toBe(false));
});
