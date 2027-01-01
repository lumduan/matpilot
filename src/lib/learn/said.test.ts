import { describe, expect, it } from 'vitest';
import { say, sayAll, type Namer, type Said } from './said';

const THAI: Namer = {
  locale: 'th',
  label: (english) =>
    ({ 'Yellow house': 'บ้านสีเหลือง', 'blue parcel': 'พัสดุสีน้ำเงิน' })[english] ?? english,
  version: (index, english) => ['การ์ดสีน้ำเงิน', 'การ์ดสีเขียว'][index] ?? english,
};

const SPANISH: Namer = {
  locale: 'es',
  label: (english) =>
    ({ 'Yellow house': 'Casa amarilla', 'blue parcel': 'paquete azul' })[english] ?? english,
  version: (index, english) => ['Tarjeta azul', 'Tarjeta verde'][index] ?? english,
};

describe('what a run’s check says, in each language (ADR 0029 step 2b)', () => {
  const stopped: Said = {
    key: 'check.robotFrom',
    values: { zone: { label: 'Yellow house' }, far: { mm: 123 } },
  };

  it('says it in English by default, as the check always has', () => {
    expect(say(stopped)).toBe('The robot stopped 12 cm from the Yellow house.');
    expect(
      say({
        key: 'check.parcelMoved',
        values: { parcel: { label: 'blue parcel' }, far: { mm: 40.4 } },
      }),
    ).toBe('The robot moved the blue parcel 40 mm: leave it where it is.');
  });

  it('says it in Thai, with the mat’s things and the units in Thai', () => {
    expect(say(stopped, THAI)).toBe('หุ่นหยุดห่างจากบ้านสีเหลือง 12 ซม.');
    expect(say({ key: 'check.touched', values: { at: { ms: 2840 } } }, THAI)).toContain('2.8 วินาที');
  });

  it('says it in Spanish, with the mat’s things and the units in Spanish (ADR 0061)', () => {
    expect(say(stopped, SPANISH)).toBe('El robot se detuvo a 12 cm de “Casa amarilla”.');
    expect(say({ key: 'check.touched', values: { at: { ms: 2840 } } }, SPANISH)).toContain('2.8');
    expect(say({ ...stopped, who: 'B' }, SPANISH)).toContain('robot B');
    const onGreen: Said = { ...stopped, version: { index: 1, label: 'Green card' } };
    expect(say(onGreen, SPANISH)).toMatch(/^Tarjeta verde: /);
  });

  it('puts a space between a name that ends in a number and the Thai word after it', () => {
    const passed = (label: string): Said => ({ key: 'check.passed', values: { zone: { label } } });
    const thai: Namer = { ...THAI, label: (name) => (name === 'flag 1' ? 'ธง 1' : 'บ้านสีแดง') };
    expect(say(passed('flag 1'), thai)).toBe('หุ่นผ่านธง 1 แล้ว');
    expect(say(passed('Red house'), thai)).toBe('หุ่นผ่านบ้านสีแดงแล้ว');
  });

  it('names the robot in a team, and the version of the mat', () => {
    const robotB: Said = { ...stopped, who: 'B' };
    expect(say(robotB)).toBe('Robot B stopped 12 cm from the Yellow house.');
    expect(say(robotB, THAI)).toBe('หุ่น B หยุดห่างจากบ้านสีเหลือง 12 ซม.');
    const onGreen: Said = { ...stopped, version: { index: 1, label: 'Green card' } };
    expect(say(onGreen)).toBe('Green card: The robot stopped 12 cm from the Yellow house.');
    expect(say(onGreen, THAI)).toBe('การ์ดสีเขียว: หุ่นหยุดห่างจากบ้านสีเหลือง 12 ซม.');
  });

  it('says a sentence inside a sentence, and several in a row', () => {
    const inside: Said = { key: 'check.robotSays', values: { who: 'A', said: { said: stopped } } };
    expect(say(inside)).toBe('Robot A: The robot stopped 12 cm from the Yellow house.');
    expect(say(inside, THAI)).toBe('หุ่น A: หุ่นหยุดห่างจากบ้านสีเหลือง 12 ซม.');
    expect(
      sayAll([
        { key: 'check.score', values: { points: 50, most: 50 } },
        { key: 'check.fullMarks' },
      ]),
    ).toBe('Score: 50 of 50 points. Full marks!');
  });

  it('keeps a thing’s English name when the language has none (a made level)', () => {
    expect(say({ key: 'check.robotIn', values: { zone: { label: 'My garden' } } }, THAI)).toBe(
      'หุ่นหยุดใน My garden',
    );
  });
});
