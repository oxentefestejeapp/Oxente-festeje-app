/**
 * Formata números de telefone durante a digitação/colagem,
 * mantendo a máscara brasileira `(DD) 9XXXX-XXXX` para números locais (até 11 dígitos)
 * e liberando automaticamente números internacionais (DDI com `+`, prefixo `00`, ou > 11 dígitos, até 15 dígitos E.164).
 */
export function formatPhoneInput(raw: string): string {
  if (!raw) return '';

  const trimmedStart = raw.trimStart();
  const digits = raw.replace(/\D/g, '');

  // Modo internacional explícito com '+' (ex: +351 914 006 432, +1 555 123 4567)
  if (trimmedStart.startsWith('+')) {
    let result = '+';
    let digitCount = 0;
    let lastWasSeparator = true; // evita espaço/hífen logo após o '+'

    for (let i = 1; i < trimmedStart.length; i++) {
      const ch = trimmedStart[i];
      if (ch >= '0' && ch <= '9') {
        if (digitCount < 15) {
          result += ch;
          digitCount++;
          lastWasSeparator = false;
        }
      } else if ((ch === ' ' || ch === '-') && !lastWasSeparator && digitCount < 15) {
        result += ch;
        lastWasSeparator = true;
      }
    }

    return result;
  }

  // Prefixo internacional europeu '00' (nenhum DDD brasileiro começa com 00)
  if (trimmedStart.startsWith('00') && digits.length > 2) {
    return `+${digits.slice(2, 17)}`;
  }

  // Mais de 11 dígitos sem '+' (ex: usuário colou ou digitou 351914006432 ou 5583988859302)
  if (digits.length > 11) {
    return `+${digits.slice(0, 15)}`;
  }

  // Modo local brasileiro (até 11 dígitos)
  if (digits.length === 0) return '';
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
}

/**
 * Normaliza um telefone salvo (brasileiro ou internacional) para o formato numérico E.164
 * exigido pelos links do WhatsApp (`whatsapp://send?phone=...` e `https://wa.me/...`).
 *
 * Exemplos:
 * - "(83) 98885-9302" -> "5583988859302"
 * - "+351 914 006 432" -> "351914006432"
 * - "351914006432" -> "351914006432"
 * - "+1 555 123 4567" -> "15551234567"
 */
export function formatWhatsAppPhone(phoneStr?: string | null): string {
  const trimmed = (phoneStr || '').trim();
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';

  // Se foi informado com '+' (ex: +351..., +1..., +55...), respeita exatamente o DDI digitado
  if (trimmed.startsWith('+')) {
    return digits.slice(0, 15);
  }

  // Prefixo internacional '00'
  if (trimmed.startsWith('00') && digits.length > 11) {
    return digits.slice(2, 17);
  }

  // Número local brasileiro (DDD + 8 ou 9 dígitos)
  if (!digits.startsWith('55') && (digits.length === 10 || digits.length === 11)) {
    return `55${digits}`;
  }

  return digits.slice(0, 15);
}
