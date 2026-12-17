import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';
import type { SESEvent } from 'aws-lambda';
import { rewriteHeaders } from './rewrite-headers.js';

const s3 = new S3Client({});
const ses = new SESv2Client({});

const BUCKET = process.env.BUCKET!;
const KEY_PREFIX = process.env.KEY_PREFIX!;
const FORWARDER_ADDRESS = process.env.FORWARDER_ADDRESS!;
const DESTINATION = process.env.DESTINATION!;

export async function handler(event: SESEvent): Promise<void> {
  for (const { ses: received } of event.Records) {
    if (received.receipt.virusVerdict.status === 'FAIL') {
      console.log(`Dropped ${received.mail.messageId}: virus scan failed`);
      continue;
    }
    const object = await s3.send(new GetObjectCommand({ Bucket: BUCKET, Key: `${KEY_PREFIX}${received.mail.messageId}` }));
    const message = Buffer.from(await object.Body!.transformToByteArray());
    await ses.send(
      new SendEmailCommand({
        FromEmailAddress: FORWARDER_ADDRESS,
        Destination: { ToAddresses: [DESTINATION] },
        Content: { Raw: { Data: rewriteHeaders(message, FORWARDER_ADDRESS) } },
      }),
    );
    console.log(`Forwarded ${received.mail.messageId} for ${received.receipt.recipients.join(', ')}`);
  }
}
