import { GetObjectCommand, NoSuchKey, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import type { CostSnapshot } from './CostSnapshot.js';

const KEY = 'snapshot.json';
const s3 = new S3Client({});

function bucket(): string {
  const name = process.env.BUCKET_NAME;
  if (!name) throw new Error('BUCKET_NAME is not set');
  return name;
}

export async function loadSnapshot(): Promise<CostSnapshot | null> {
  try {
    const object = await s3.send(new GetObjectCommand({ Bucket: bucket(), Key: KEY }));
    return JSON.parse(await object.Body!.transformToString()) as CostSnapshot;
  } catch (err) {
    if (err instanceof NoSuchKey) return null;
    throw err;
  }
}

export async function saveSnapshot(snapshot: CostSnapshot): Promise<void> {
  await s3.send(
    new PutObjectCommand({
      Bucket: bucket(),
      Key: KEY,
      Body: JSON.stringify(snapshot),
      ContentType: 'application/json',
    }),
  );
}
