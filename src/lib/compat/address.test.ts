import { describe, expect, it } from 'vitest';
import { addressReach, plainAddress } from './address';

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

describe('an address where browsers take Bluetooth and the rest away', () => {
  it('is one the browser itself calls not secure, never a guess', () => {
    expect(plainAddress({ isSecureContext: false })).toBe(true);
    expect(plainAddress({ isSecureContext: true })).toBe(false);
    expect(plainAddress({})).toBe(false);
  });
});
