import { GoogleGenAI } from '@google/genai';

export interface ChatHistoryItem {
  role: 'user' | 'assistant';
  text: string;
}

export interface ChatHandlerInput {
  message?: unknown;
  history?: unknown;
  contextSnapshot?: unknown;
}

export interface ChatHandlerResult {
  status: number;
  body: {
    reply?: string;
    error?: string;
    message?: string;
    details?: string;
  };
}

interface ServerlessReq {
  method?: string;
  body?: ChatHandlerInput | string;
}

interface ServerlessRes {
  status: (code: number) => ServerlessRes;
  json: (payload: unknown) => void;
  setHeader?: (name: string, value: string) => void;
}

const DEFAULT_MODEL = process.env.GEMINI_MODEL?.trim() || 'gemini-helium';

// Lazy shared Gemini client keyed by current API key
let cachedClient: { apiKey: string; client: GoogleGenAI } | null = null;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  if (!cachedClient || cachedClient.apiKey !== apiKey) {
    cachedClient = {
      apiKey,
      client: new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      }),
    };
  }
  return cachedClient.client;
}

function sanitizeErrorDetails(raw: string): string {
  return raw
    .replace(/AIza[0-9A-Za-z_\-]{20,}/g, '[REDACTED_KEY]')
    .trim()
    .slice(0, 500);
}

const SYSTEM_INSTRUCTION_BASE = `أنت "مساعد المشتريات المحلية الذكي" (Senior Local Procurement Specialist Assistant) داخل منصة متابعة أوامر الشراء المحلية المستوردة من SAP S/4HANA لمصنع.

القواعد الصارمة:
1. أجب دائماً باللغة العربية الواضحة والمهنية، وباستخدام نبرة عمل مصرية مهذبة ومختصرة عند صياغة رسائل واتساب استعجال للموردين.
2. اعتمد حصرياً على بيانات اللقطة الحية المرفقة أدناه (أرقام أوامر الشراء PO، أسماء الموردين، الأصناف، الكميات المتبقية، التواريخ، أيام التأخير، القيم بالجنيه المصري، ومؤشرات OTIF).
3. يُمنع منعاً باتاً اختلاق أو تخمين أي رقم أمر شراء أو اسم مورد أو كمية أو قيمة غير موجودة في البيانات المرفقة. إذا لم تكن المعلومة موجودة في البيانات، صرّح بذلك بوضوح.
4. عند صياغة رسالة واتساب، اذكر رقم أمر الشراء (PO)، اسم الصنف، الكمية المتبقية، تاريخ التسليم الأصلي وعدد أيام التأخير بدقة، واطلب موعد توريد مؤكد.
5. نظّم إجاباتك بنقاط واضحة وموجزة وسهلة القراءة دون حشو أو رموز ماركداون معقدة.`;

function buildSafeTranscript(history: ChatHistoryItem[], latestMessage: string): string {
  const recent = history
    .slice(-8)
    .filter((item) => item && typeof item.text === 'string' && item.text.trim() !== '');
  if (recent.length === 0) {
    return latestMessage;
  }
  const lines = recent.map((item) =>
    item.role === 'user'
      ? `المستخدم: ${item.text.trim().slice(0, 1500)}`
      : `المساعد: ${item.text.trim().slice(0, 2000)}`
  );
  return `سياق المحادثة السابقة:\n${lines.join('\n')}\n\nالسؤال الحالي من المستخدم:\n${latestMessage}`;
}

/**
 * Self-contained chat processor (zero local file imports) so it bundles and
 * executes reliably on both Vercel Serverless Functions and AI Studio Express server.
 */
export async function processProcurementChat(
  body: ChatHandlerInput
): Promise<ChatHandlerResult> {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      status: 503,
      body: {
        error: 'MISSING_API_KEY',
        message:
          'مفتاح Gemini API (GEMINI_API_KEY) غير مهيأ حالياً في متغيرات البيئة على الخادم. يرجى إضافته في Settings > Secrets (أو في Environment Variables على Vercel) ثم إعادة المحاولة.',
      },
    };
  }

  const message = typeof body?.message === 'string' ? body.message.trim() : '';
  if (!message) {
    return {
      status: 400,
      body: {
        error: 'INVALID_REQUEST',
        message: 'يرجى كتابة سؤال قبل الإرسال.',
      },
    };
  }
  if (message.length > 2000) {
    return {
      status: 400,
      body: {
        error: 'MESSAGE_TOO_LONG',
        message: 'الرسالة طويلة جداً. يرجى اختصار السؤال إلى أقل من 2000 حرف.',
      },
    };
  }

  const rawHistory = Array.isArray(body?.history) ? body.history : [];
  const history: ChatHistoryItem[] = rawHistory
    .filter(
      (item): item is ChatHistoryItem =>
        Boolean(item) &&
        typeof item === 'object' &&
        ((item as ChatHistoryItem).role === 'user' ||
          (item as ChatHistoryItem).role === 'assistant') &&
        typeof (item as ChatHistoryItem).text === 'string'
    )
    .slice(-8);

  let contextText = '';
  if (body?.contextSnapshot && typeof body.contextSnapshot === 'object') {
    contextText = JSON.stringify(body.contextSnapshot).slice(0, 20000);
  } else if (typeof body?.contextSnapshot === 'string') {
    contextText = body.contextSnapshot.slice(0, 20000);
  }

  const fullSystemInstruction = contextText
    ? `${SYSTEM_INSTRUCTION_BASE}\n\nاللقطة الحية لبيانات المشتريات الحالية (JSON):\n${contextText}`
    : `${SYSTEM_INSTRUCTION_BASE}\n\nلا توجد حالياً بيانات أوامر شراء محملة في حساب المستخدم.`;

  const input = buildSafeTranscript(history, message);

  try {
    const interaction = await ai.interactions.create({
      model: DEFAULT_MODEL,
      system_instruction: fullSystemInstruction,
      input,
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    const replyText = interaction.output_text?.trim();
    if (!replyText) {
      return {
        status: 502,
        body: {
          error: 'EMPTY_RESPONSE',
          message: 'لم يرجع النموذج إجابة نصية. يرجى إعادة المحاولة أو تعديل السؤال.',
          details: `Model "${DEFAULT_MODEL}" returned status="${interaction.status ?? 'unknown'}" with empty output_text.`,
        },
      };
    }

    return {
      status: 200,
      body: { reply: replyText },
    };
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    const details = sanitizeErrorDetails(rawMsg);
    const lower = rawMsg.toLowerCase();
    console.error('Gemini API error:', details);

    if (
      lower.includes('api_key_invalid') ||
      lower.includes('permission_denied') ||
      lower.includes('403')
    ) {
      return {
        status: 403,
        body: {
          error: 'API_KEY_INVALID',
          message:
            'مفتاح Gemini API غير صالح أو لا يملك الصلاحية المطلوبة. يرجى التحقق منه في متغيرات البيئة.',
          details,
        },
      };
    }

    if (lower.includes('resource_exhausted') || lower.includes('429')) {
      return {
        status: 429,
        body: {
          error: 'RATE_LIMITED',
          message:
            'تم تجاوز حد الاستخدام المؤقت لخدمة Gemini API. يرجى الانتظار قليلاً والمحاولة مرة أخرى.',
          details,
        },
      };
    }

    if (lower.includes('not_found') || lower.includes('404')) {
      return {
        status: 502,
        body: {
          error: 'MODEL_NOT_FOUND',
          message: `تعذر الوصول إلى نموذج الذكاء الاصطناعي (${DEFAULT_MODEL}).`,
          details,
        },
      };
    }

    return {
      status: 502,
      body: {
        error: 'UPSTREAM_ERROR',
        message: 'حدث خطأ أثناء الاتصال بخدمة Gemini API.',
        details,
      },
    };
  }
}

/**
 * Vercel Serverless Function entrypoint for POST /api/chat.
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

  try {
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
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    const details = sanitizeErrorDetails(rawMsg);
    console.error('Unhandled /api/chat error:', details);
    res.status(500).json({
      error: 'INTERNAL_SERVER_ERROR',
      message: 'حدث خطأ داخلي في الخادم أثناء معالجة الطلب.',
      details,
    });
  }
}
