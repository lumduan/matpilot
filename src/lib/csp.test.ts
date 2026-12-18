import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CONTENT_SECURITY_POLICY, CSP_DIRECTIVES, HEADER_CONTENT_SECURITY_POLICY } from './csp';

const headers = readFileSync('docker/security-headers.conf', 'utf8');
const nginx = readFileSync('docker/nginx.conf', 'utf8');

describe('the Content Security Policy', () => {
  it('is sent as a header equal to the meta tag’s, with frame-ancestors', () => {
    const sent = /add_header Content-Security-Policy "([^"]*)" always;/.exec(headers)?.[1];
    expect(sent).toBe(HEADER_CONTENT_SECURITY_POLICY);
    expect(HEADER_CONTENT_SECURITY_POLICY).toBe(
      `${CONTENT_SECURITY_POLICY}; frame-ancestors 'none'`,
    );
  });

  it('keeps the directives that do not fall back to default-src', () => {
    expect(CSP_DIRECTIVES).toEqual(
      expect.arrayContaining(["object-src 'none'", "base-uri 'self'", "form-action 'none'"]),
    );
  });

  it('comes with every response: each nginx location includes the headers', () => {
    const locations = nginx.match(/^\s*location\s/gm) ?? [];
    const includes = nginx.match(/^\s*include \/etc\/nginx\/matpilot-security-headers\.conf;/gm);
    expect(locations.length).toBeGreaterThan(0);
    expect(includes?.length).toBe(locations.length);
    expect(readFileSync('Dockerfile', 'utf8')).toContain(
      'COPY docker/security-headers.conf /etc/nginx/matpilot-security-headers.conf',
    );
  });

  it('lets media come only from this site and the blob: addresses the page makes of its clips', () => {
    expect(CSP_DIRECTIVES.filter((directive) => directive.startsWith('media-src'))).toEqual([
      "media-src 'self' blob:",
    ]);
  });

  it('lets only this site use the USB cable, and no other site frame it', () => {
    expect(headers).toMatch(/Permissions-Policy "serial=\(self\),/);
    expect(headers).toContain('X-Frame-Options "DENY"');
    expect(HEADER_CONTENT_SECURITY_POLICY).toContain("frame-ancestors 'none'");
    expect(headers).toContain('X-Content-Type-Options "nosniff"');
  });
});
