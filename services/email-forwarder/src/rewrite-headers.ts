const HEADER_END = Buffer.from('\r\n\r\n');
const REPLACED_FIELDS = ['from', 'reply-to', 'sender', 'return-path', 'dkim-signature'];

function unfoldFields(headerText: string): string[] {
  const fields: string[] = [];
  for (const line of headerText.split('\r\n')) {
    if (line.startsWith(' ') || line.startsWith('\t')) fields[fields.length - 1] += `\r\n${line}`;
    else fields.push(line);
  }
  return fields;
}

function fieldName(field: string): string {
  return field.slice(0, field.indexOf(':')).trim().toLowerCase();
}

function fieldValue(field: string): string {
  return field.slice(field.indexOf(':') + 1).trim();
}

function senderAddress(fromValue: string): string {
  return (fromValue.match(/<([^>]+)>/)?.[1] ?? fromValue).replace(/["\\\r\n]/g, '');
}

/**
 * SES only sends from verified identities, so the forwarded copy comes from the
 * forwarder address, names the original sender, and replies go back to them.
 */
export function rewriteHeaders(message: Buffer, forwarderAddress: string): Buffer {
  const headerEnd = message.indexOf(HEADER_END);
  const fields = unfoldFields(message.subarray(0, headerEnd).toString('latin1'));
  const from = fieldValue(fields.find((field) => fieldName(field) === 'from')!);
  const replyTo = fields.find((field) => fieldName(field) === 'reply-to');

  const rewritten = [
    ...fields.filter((field) => !REPLACED_FIELDS.includes(fieldName(field))),
    `From: "${senderAddress(from)} via ${forwarderAddress.split('@')[1]}" <${forwarderAddress}>`,
    `Reply-To: ${replyTo ? fieldValue(replyTo) : from}`,
  ];
  return Buffer.concat([Buffer.from(rewritten.join('\r\n'), 'latin1'), message.subarray(headerEnd)]);
}
