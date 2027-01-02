import { describe, expect, it } from 'vitest';
import {
  addressAtItsComputer,
  addressReach,
  plainAddress,
  servedNearby,
  typedAddress,
} from './address';

describe('who can open an address', () => {
  it('is anybody where it is https', () => {
    expect(addressReach('https://matpilot.org/blocks#share=1.x.z')).toBe('everywhere');
    expect(addressReach('https://192.168.1.20/learn')).toBe('everywhere');
  });

  it('is the devices of the room where a computer there gives it over http', () => {
    for (const address of [
      'http://192.168.1.20:8000/blocks',
      'http://10.0.0.7/',
      'http://teacher-pc:8000/',
      'http://teacher-pc.local:8000/',
      'http://127.0.0.1.example.org/',
      'http://localhost.example.org/',
    ]) {
      expect(addressReach(address), address).toBe('room');
    }
  });

  it('is this computer alone for localhost and its like', () => {
    for (const address of [
      'http://localhost:8000/learn',
      'http://127.0.0.1:3399/',
      'http://127.8.0.1/',
      'http://[::1]:8000/',
      'http://school.localhost:8000/',
    ]) {
      expect(addressReach(address), address).toBe('computer');
    }
  });
});

describe('a page that came from a computer near by', () => {
  it('is one from the room or from this computer, never the site itself', () => {
    expect(servedNearby('http://192.168.1.20:8000/learn')).toBe(true);
    expect(servedNearby('http://localhost:8000/learn')).toBe(true);
    expect(servedNearby('https://matpilot.org/learn')).toBe(false);
    expect(servedNearby(undefined)).toBe(false);
  });
});

describe('an address where browsers take Bluetooth and the rest away', () => {
  it('is one the browser itself calls not secure, never a guess', () => {
    expect(plainAddress({ isSecureContext: false })).toBe(true);
    expect(plainAddress({ isSecureContext: true })).toBe(false);
    expect(plainAddress({})).toBe(false);
  });
});

describe('the address at the computer that gives the site', () => {
  it('has the same number, and the browser allows all of it there', () => {
    expect(addressAtItsComputer('http://192.168.1.23:8000')).toBe('http://localhost:8000');
    expect(addressAtItsComputer('http://teacher-pc.local')).toBe('http://localhost');
    expect(addressReach(addressAtItsComputer('http://192.168.1.23:8000'))).toBe('computer');
  });
});

describe('an address as a class types it (/room)', () => {
  it('has http:// in front where nobody else would put it right', () => {
    expect(typedAddress('http://192.168.1.23:8000')).toEqual({
      scheme: 'http://',
      rest: '192.168.1.23:8000',
    });
    expect(typedAddress('http://teacher-pc.local')).toEqual({
      scheme: 'http://',
      rest: 'teacher-pc.local',
    });
  });

  it('is the name alone at the site’s own address', () => {
    expect(typedAddress('https://matpilot.org')).toEqual({ scheme: '', rest: 'matpilot.org' });
  });
});
