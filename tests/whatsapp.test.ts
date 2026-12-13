import { describe, it, expect } from 'vitest';
import { whatsappLink } from '../src/lib/whatsapp';

describe('WhatsApp link (FEATURE-066 AC-8)', () => {
  it('extracts digits and url-encodes the message', () => {
    expect(whatsappLink({ country: '', number: '+91 98765-43210', message: 'Hi there & welcome' }))
      .toEqual({ link: 'https://wa.me/919876543210?text=Hi%20there%20%26%20welcome', error: null });
  });
  it('joins a separate country code and drops a trunk 0 or a 00 prefix', () => {
    expect(whatsappLink({ country: '+91', number: '098765 43210', message: '' }).link).toBe('https://wa.me/919876543210');
    expect(whatsappLink({ country: '', number: '00919876543210', message: '   ' }).link).toBe('https://wa.me/919876543210');
    expect(whatsappLink({ country: '(00) 44', number: '7911 123456', message: '' }).link).toBe('https://wa.me/447911123456');
  });
  it('does not add the country code twice when the whole number is typed too', () => {
    expect(whatsappLink({ country: '91', number: '+91 98765 43210', message: '' }).link).toBe('https://wa.me/919876543210');
    expect(whatsappLink({ country: '91', number: '0091 98765 43210', message: '' }).link).toBe('https://wa.me/919876543210');
    expect(whatsappLink({ country: '39', number: '06 1234 5678', message: '' }).link).toBe('https://wa.me/39612345678'); // trunk 0 dropped
    expect(whatsappLink({ country: '1', number: '1 555 123 4567', message: '' }).link).toBe('https://wa.me/15551234567'); // a US number starting 1 is not "1" twice
  });
  it('keeps non-Latin and multi-line messages intact when encoded', () => {
    const { link } = whatsappLink({ country: '91', number: '9876543210', message: 'नमस्ते\nline 2' });
    expect(decodeURIComponent(link!.split('?text=')[1])).toBe('नमस्ते\nline 2');
  });
  it('rejects fewer than 7 or more than 15 digits, and is quiet while empty', () => {
    expect(whatsappLink({ country: '', number: '123456', message: '' })).toMatchObject({ link: null, error: expect.stringContaining('7') });
    expect(whatsappLink({ country: '91', number: '9876543210123456', message: '' }).link).toBeNull();
    expect(whatsappLink({ country: '', number: '', message: 'hi' })).toEqual({ link: null, error: null });
    expect(whatsappLink({ country: '', number: '12345678', message: '' }).link).toBe('https://wa.me/12345678');
  });
});
