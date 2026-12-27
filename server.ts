import dotenv from 'dotenv';
import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

// Lazy shared Gemini client so the server starts cleanly even before a key is configured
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

interface ChatHistoryItem {
  role: 'user' | 'assistant';
  text: string;
}

const SYSTEM_INSTRUCTION_BASE = `أنت "مساعد المشتريات المحلية الذكي" (Senior Local Procurement Specialist Assistant) داخل منصة متابعة أوامر الشراء المحلية المستوردة من SAP S/4HANA لمصنع.

القواعد الصارمة:
1. أجب دائماً باللغة العربية الواضحة والمهنية، وباستخدام نبرة عمل مصرية مهذبة ومختصرة عند صياغة رسائل واتساب استعجال للموردين.
2. اعتمد حصرياً على بيانات اللقطة الحية المرفقة أدناه (أرقام أوامر الشراء PO، أسماء الموردين، الأصناف، الكميات المتبقية، التواريخ، أيام التأخير، القيم بالجنيه المصري، ومؤشرات OTIF).
3. يُمنع منعاً باتاً اختلاق أو تخمين أي رقم أمر شراء أو اسم مورد أو كمية أو قيمة غير موجودة في البيانات المرفقة. إذا لم تكن المعلومة موجودة في البيانات، صرّح بذلك بوضوح.
4. عند صياغة رسالة واتساب، اذكر رقم أمر الشراء (PO)، اسم الصنف، الكمية المتبقية، تاريخ التسليم الأصلي وعدد أيام التأخير بدقة، واطلب موعد توريد مؤكد.
5. نظّم إجاباتك بنقاط واضحة وموجزة وسهلة القراءة دون حشو أو رموز ماركداون معقدة.`;

function buildSafeTranscript(history: ChatHistoryItem[], latestMessage: string): string {
  const recent = history.slice(-8).filter((item) => item && typeof item.text === 'string' && item.text.trim() !== '');
  if (recent.length === 0) {
    return latestMessage;
  }
  const lines = recent.map((item) =>
    item.role === 'user' ? `المستخدم: ${item.text.trim().slice(0, 1500)}` : `المساعد: ${item.text.trim().slice(0, 2000)}`
  );
  return `سياق المحادثة السابقة:\n${lines.join('\n')}\n\nالسؤال الحالي من المستخدم:\n${latestMessage}`;
}

async function handleProcurementChat(req: Request, res: Response): Promise<void> {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'MISSING_API_KEY',
      message:
        'مفتاح واجهة Gemini API (GEMINI_API_KEY) غير مهيأ حالياً في إعدادات البيئة الخاصة بالخادم. يرجى إضافته في Settings > Secrets (أو كمتغير بيئة على الخادم) لتفعيل مساعد المشتريات الذكي.',
    });
    return;
  }

  const body = req.body as {
    message?: unknown;
    history?: unknown;
    contextSnapshot?: unknown;
  };

  const message = typeof body?.message === 'string' ? body.message.trim() : '';
  if (!message) {
    res.status(400).json({
      error: 'INVALID_REQUEST',
      message: 'يرجى كتابة سؤال قبل الإرسال.',
    });
    return;
  }
  if (message.length > 2000) {
    res.status(400).json({
      error: 'MESSAGE_TOO_LONG',
      message: 'الرسالة طويلة جداً. يرجى اختصار السؤال إلى أقل من 2000 حرف.',
    });
    return;
  }

  const rawHistory = Array.isArray(body?.history) ? body.history : [];
  const history: ChatHistoryItem[] = rawHistory
    .filter(
      (item): item is ChatHistoryItem =>
        Boolean(item) &&
        typeof item === 'object' &&
        (item as ChatHistoryItem).role in { user: true, assistant: true } &&
        typeof (item as ChatHistoryItem).text === 'string'
    )
    .slice(-8);

  let contextText = '';
  if (body?.contextSnapshot && typeof body.contextSnapshot === 'object') {
    const serialized = JSON.stringify(body.contextSnapshot);
    contextText = serialized.slice(0, 20000);
  } else if (typeof body?.contextSnapshot === 'string') {
    contextText = body.contextSnapshot.slice(0, 20000);
  }

  const fullSystemInstruction = contextText
    ? `${SYSTEM_INSTRUCTION_BASE}\n\nاللقطة الحية لبيانات المشتريات الحالية (JSON):\n${contextText}`
    : `${SYSTEM_INSTRUCTION_BASE}\n\nلا توجد حالياً بيانات أوامر شراء محملة في حساب المستخدم.`;

  const input = buildSafeTranscript(history, message);

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-2.5-flash',
      system_instruction: fullSystemInstruction,
      input,
      store: false,
    });

    const replyText = interaction.output_text?.trim();
    if (!replyText) {
      res.status(502).json({
        error: 'EMPTY_RESPONSE',
        message: 'لم يرجع النموذج إجابة نصية. يرجى إعادة المحاولة أو تعديل صياغة السؤال.',
      });
      return;
    }

    res.json({ reply: replyText });
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    const lower = rawMsg.toLowerCase();
    console.error('Gemini API error:', rawMsg);

    if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
      res.status(403).json({
        error: 'API_KEY_INVALID',
        message:
          'مفتاح Gemini API غير صالح أو لا يملك الصلاحية المطلوبة. يرجى التحقق منه في Settings > Secrets.',
      });
      return;
    }

    if (lower.includes('resource_exhausted') || lower.includes('429')) {
      res.status(429).json({
        error: 'RATE_LIMITED',
        message:
          'تم تجاوز حد الاستخدام المؤقت لخدمة Gemini API. يرجى الانتظار قليلاً والمحاولة مرة أخرى.',
      });
      return;
    }

    if (lower.includes('not_found') || lower.includes('404')) {
      res.status(502).json({
        error: 'MODEL_NOT_FOUND',
        message:
          'تعذر الوصول إلى نموذج الذكاء الاصطناعي المحدد. يرجى المحاولة لاحقاً.',
      });
      return;
    }

    res.status(502).json({
      error: 'UPSTREAM_ERROR',
      message: 'حدث خطأ أثناء الاتصال بخدمة Gemini API. يرجى المحاولة مرة أخرى بعد قليل.',
    });
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.post('/api/chat', (req, res) => {
    void handleProcurementChat(req, res);
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexHtml = path.join(distDir, 'index.html');
    app.use(express.static(distDir));
    app.get(/^(?!\/api(?:\/|$)).*/, (_req, res) => {
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Local Supply Tracker server running on http://localhost:${PORT}`);
  });
}

void startServer();
