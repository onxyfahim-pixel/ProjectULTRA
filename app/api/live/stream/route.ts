import { NextRequest } from 'next/server';
import { erpStore } from '@/lib/db/store';
import { requireAuth } from '@/lib/auth/server-auth';
import { filterLiveEventForUser } from '@/lib/auth/live-event-guard';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = requireAuth(req);
  if (auth.errorResponse) return auth.errorResponse;
  const subscriberUser = auth.user;
  const subscriberJti = auth.jti;
  const encoder = new TextEncoder();

  let unsubscribe: (() => void) | null = null;

  const stream = new ReadableStream({
    start(controller) {
      // Send initial heartbeat
      controller.enqueue(
        encoder.encode(`data: ${JSON.stringify({ type: 'CONNECTED', timestamp: new Date().toISOString() })}\n\n`)
      );

      unsubscribe = erpStore.subscribe((event) => {
        try {
          const safeEvent = filterLiveEventForUser(event, subscriberUser, subscriberJti);
          if (!safeEvent) return;
          const payload = `data: ${JSON.stringify(safeEvent)}\n\n`;
          controller.enqueue(encoder.encode(payload));
        } catch {
          // Stream might be closed
        }
      });
    },
    cancel() {
      if (unsubscribe) {
        unsubscribe();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
