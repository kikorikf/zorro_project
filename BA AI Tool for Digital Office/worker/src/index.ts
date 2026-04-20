import amqp, { Channel, Connection } from 'amqplib';
import { handleValidateAi } from './handlers/validateAi';
import { handleCreateJira } from './handlers/createJira';

const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://demo:demo@rabbitmq:5672/';

const QUEUES: Record<string, (job: any) => Promise<void>> = {
  'zorrobpm.jobs.ba_validate_ai': handleValidateAi,
  'zorrobpm.jobs.ba_create_jira': handleCreateJira,
};

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

async function connectWithRetry(url: string, retries = 10, delayMs = 5000): Promise<Connection> {
  for (let i = 0; i < retries; i++) {
    try {
      const conn = await amqp.connect(url);
      console.log('[worker] connected to RabbitMQ');
      return conn;
    } catch (err) {
      console.warn(`[worker] RabbitMQ not ready (attempt ${i + 1}/${retries}), retrying in ${delayMs / 1000}s...`);
      await sleep(delayMs);
    }
  }
  throw new Error('Could not connect to RabbitMQ');
}

async function startConsumer(ch: Channel, queue: string, handler: (job: any) => Promise<void>) {
  await ch.assertQueue(queue, { durable: true });
  ch.consume(queue, async (msg) => {
    if (!msg) return;
    let job: unknown;
    try {
      job = JSON.parse(msg.content.toString());
      await handler(job);
      ch.ack(msg);
      console.log(`[worker] ✓ ${queue}`);
    } catch (err) {
      console.error(`[worker] ✗ ${queue}:`, err);
      ch.nack(msg, false, false);
    }
  });
  console.log(`[worker] consuming ${queue}`);
}

async function main() {
  const conn = await connectWithRetry(RABBITMQ_URL);

  conn.on('error', (err) => {
    console.error('[worker] connection error:', err.message);
    setTimeout(() => main(), 5000);
  });

  conn.on('close', () => {
    console.warn('[worker] connection closed, reconnecting...');
    setTimeout(() => main(), 5000);
  });

  const ch = await conn.createChannel();
  ch.prefetch(1);

  for (const [queue, handler] of Object.entries(QUEUES)) {
    await startConsumer(ch, queue, handler);
  }
}

main().catch(console.error);
