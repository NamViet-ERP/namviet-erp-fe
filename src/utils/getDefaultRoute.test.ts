import { describe, it, expect } from 'vitest';
import { getDefaultRoute } from './getDefaultRoute';

describe('getDefaultRoute', () => {
  it('should redirect undefined role to /home', () => {
    expect(getDefaultRoute(undefined)).toBe('/home');
  });

  it('should redirect admin role to /home', () => {
    expect(getDefaultRoute('admin')).toBe('/home');
  });

  it('should redirect employee role to /home', () => {
    expect(getDefaultRoute('employee')).toBe('/home');
  });

  it('should redirect empty string role to /home', () => {
    expect(getDefaultRoute('')).toBe('/home');
  });
});
