import { processProcurementChat } from '../server/chatHandler';
import type { ChatHandlerInput } from '../server/chatHandler';

interface ServerlessReq {
  method?: string;
  body?: ChatHandlerInput | string;
}

interface ServerlessRes {
  status: (code: number) => ServerlessRes;
  json: (payload: unknown) => void;
  setHeader?: (name: string, value: string) => void;
}

/**
 * Vercel Serverless Function entrypoint for POST /api/chat.
 * Uses the exact same shared Gemini handler as the Express server (server.ts).
 */
export default async function handler(req: ServerlessReq, res: ServerlessRes): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader?.('Allow', 'POST');
    res.status(405).json({
      error: 'METHOD_NOT_ALLOWED',
      message: 'الطريقة غير مدعومة. يرجى استخدام POST.',
    });
    return;
  }

  let parsedBody: ChatHandlerInput = {};
  if (typeof req.body === 'string') {
    try {
      parsedBody = JSON.parse(req.body) as ChatHandlerInput;
    } catch {
      res.status(400).json({
        error: 'INVALID_JSON',
        message: 'صيغة البيانات المرسلة غير صالحة.',
      });
      return;
    }
  } else if (req.body && typeof req.body === 'object') {
    parsedBody = req.body;
  }

  const result = await processProcurementChat(parsedBody);
  res.status(result.status).json(result.body);
}
