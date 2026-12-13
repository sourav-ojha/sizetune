// WhatsApp click-to-chat link builder (FEATURE-066). Pure: it only builds text, it never contacts WhatsApp.

export interface WhatsAppInput { country: string; number: string; message: string }
export interface WhatsAppResult { link: string | null; error: string | null }

const digitsOf = (s: string) => s.replace(/\D/g, '');

/**
 * https://wa.me/<digits>?text=<encoded message>. The number is digits only, country code first, with no +, 00 or spaces.
 * A leading 00 on either box is dropped. When a country code is given, a number that already starts with that code is not given it twice
 * (the phone box may hold the whole international number), and otherwise a trunk 0 at the start of the national number is dropped.
 * Nothing typed in the number boxes gives no link and no error. The message is omitted from the link when it is blank.
 */
export function whatsappLink(w: WhatsAppInput): WhatsAppResult {
  const cc = digitsOf(w.country).replace(/^00+/, '');
  let nat = digitsOf(w.number).replace(/^00+/, '');
  if (!cc && !nat) return { link: null, error: null };
  // A number typed in full ("+91 98765 43210") with the code also in the country box: only a national part of 8 or more digits is long enough to hold both.
  if (cc && nat.startsWith(cc) && nat.length - cc.length >= 6 && !nat.startsWith('0')) nat = nat.slice(cc.length);
  else if (cc) nat = nat.replace(/^0+/, '');
  const digits = cc + nat;
  if (digits.length < 7 || digits.length > 15) {
    return { link: null, error: `A phone number with its country code has 7 to 15 digits, and this one has ${digits.length}. Check the country code and the number.` };
  }
  const msg = w.message.trim() === '' ? '' : `?text=${encodeURIComponent(w.message)}`;
  return { link: `https://wa.me/${digits}${msg}`, error: null };
}
