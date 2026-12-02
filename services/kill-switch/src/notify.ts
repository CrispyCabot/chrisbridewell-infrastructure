import { PublishCommand, SNSClient } from '@aws-sdk/client-sns';

const sns = new SNSClient({});

export async function notify(subject: string, lines: string[]): Promise<void> {
  const topicArn = process.env.ALERT_TOPIC_ARN;
  if (!topicArn) throw new Error('ALERT_TOPIC_ARN is not set');
  await sns.send(new PublishCommand({ TopicArn: topicArn, Subject: subject, Message: lines.join('\n') }));
}
