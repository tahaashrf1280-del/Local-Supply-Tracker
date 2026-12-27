import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Sparkles,
  X,
  Send,
  Trash2,
  Copy,
  Check,
  AlertCircle,
  Loader2,
  Bot,
} from 'lucide-react';
import {
  DashboardKPIs,
  PurchaseOrder,
  VendorContact,
  VendorKPI,
} from '../types/supply';
import { buildProcurementContextSnapshot } from '../utils/procurementContext';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  isError?: boolean;
  timestamp: string;
}

interface ProcurementChatWidgetProps {
  orders: PurchaseOrder[];
  vendors: VendorContact[];
  kpis: DashboardKPIs;
  vendorKPIs: VendorKPI[];
  userKey: string;
}

const STARTER_PROMPTS = [
  'لخصلي الموقف الحالي للتوريدات',
  'مين أكتر 5 موردين متأخرين؟',
  'اكتب رسالة واتساب استعجال لأكتر أمر متأخر',
  'رتبلي أهم 5 أوامر متأخرة حسب الأولوية',
];

function formatTimeArabic(): string {
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toTimeString().slice(0, 5);
  }
}

export const ProcurementChatWidget: React.FC<ProcurementChatWidgetProps> = ({
  orders,
  vendors,
  kpis,
  vendorKPIs,
  userKey,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const endRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Reset conversation when authenticated user changes
  useEffect(() => {
    setMessages([]);
    setInputValue('');
    setIsOpen(false);
  }, [userKey]);

  useEffect(() => {
    if (isOpen) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
      const timer = window.setTimeout(() => {
        textareaRef.current?.focus();
      }, 150);
      return () => window.clearTimeout(timer);
    }
  }, [isOpen, messages, isSending]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen]);

  const contextSnapshot = useMemo(
    () => buildProcurementContextSnapshot(orders, vendors, kpis, vendorKPIs),
    [orders, vendors, kpis, vendorKPIs]
  );

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleClearChat = () => {
    if (isSending) return;
    setMessages([]);
  };

  const sendMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || isSending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
      timestamp: formatTimeArabic(),
    };

    const historyForApi = messages
      .filter((m) => !m.isError)
      .slice(-8)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setInputValue('');
    setIsSending(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history: historyForApi,
          contextSnapshot,
        }),
      });

      const rawText = await response.text();
      let data: {
        reply?: string;
        message?: string;
        details?: string;
        error?: string;
      } = {};
      try {
        data = rawText ? (JSON.parse(rawText) as typeof data) : {};
      } catch {
        data = {};
      }

      if (!response.ok || !data.reply) {
        const parts: string[] = [];
        if (data.message) {
          parts.push(data.message);
        } else {
          parts.push(`تعذر الحصول على رد من الخادم (HTTP ${response.status}).`);
        }
        if (data.details) {
          parts.push(`التفاصيل: ${data.details}`);
        } else if (!data.message && rawText.trim()) {
          const snippet = rawText.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 220);
          if (snippet) parts.push(`الرد: ${snippet}`);
        }
        if (data.error) {
          parts.push(`الكود: ${data.error}`);
        }

        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'assistant',
            text: parts.join('\n'),
            isError: true,
            timestamp: formatTimeArabic(),
          },
        ]);
        return;
      }

      const replyText = data.reply;
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: replyText,
          timestamp: formatTimeArabic(),
        },
      ]);
    } catch (err) {
      const errDetail = err instanceof Error ? err.message : String(err);
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: `تعذر الاتصال بخادم المساعد الذكي.\nالتفاصيل: ${errDetail}`,
          isError: true,
          timestamp: formatTimeArabic(),
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(inputValue);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage(inputValue);
    }
  };

  return (
    <div className="print:hidden">
      {/* Floating Chat Button (bottom-left corner) */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          title="مساعد المشتريات الذكي"
          aria-label="مساعد المشتريات الذكي"
          className="group fixed bottom-5 left-5 z-40 flex h-13 w-13 cursor-pointer items-center justify-center rounded-full bg-slate-900 text-white shadow-lg shadow-slate-900/25 ring-2 ring-white transition-all duration-200 hover:scale-105 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-900/30"
        >
          <Sparkles className="h-5.5 w-5.5 text-emerald-300 transition-transform group-hover:rotate-12" />
          <span className="pointer-events-none absolute left-full ml-3 hidden whitespace-nowrap rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white shadow-md sm:group-hover:block">
            مساعد المشتريات الذكي
          </span>
        </button>
      )}

      {/* Slide-over Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/25 backdrop-blur-[1px] transition-opacity"
          onClick={() => setIsOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Responsive RTL Slide-over Chat Panel */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="مساعد المشتريات المحلية (AI)"
        className={`fixed inset-y-0 left-0 z-50 flex w-full max-w-[430px] flex-col border-r border-slate-200 bg-white shadow-2xl transition-transform duration-300 ease-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full pointer-events-none'
        }`}
      >
        {/* Header */}
        <header className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-900 px-4 py-3.5 text-white">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-emerald-300">
              <Sparkles className="h-4.5 w-4.5" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold">
                مساعد المشتريات المحلية (AI)
              </h2>
              <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                <span className="tabular-nums">
                  متصل بـ {orders.length} بند شراء
                </span>
                {kpis.overdueCount > 0 && (
                  <>
                    <span className="text-slate-500">·</span>
                    <span className="text-rose-300 tabular-nums">
                      {kpis.overdueCount} متأخر
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleClearChat}
                disabled={isSending}
                title="مسح المحادثة"
                aria-label="مسح المحادثة"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-40"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              title="إغلاق"
              aria-label="إغلاق المساعد"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Live KPI micro-strip */}
        <div className="grid grid-cols-4 divide-x divide-x-reverse divide-slate-200 border-b border-slate-200 bg-slate-50 px-2 py-2 text-center">
          <div>
            <div className="text-[10px] font-medium text-slate-500">مفتوحة</div>
            <div className="text-xs font-bold text-slate-900 tabular-nums">
              {kpis.openPOs}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-medium text-slate-500">متأخرة</div>
            <div className="text-xs font-bold text-rose-700 tabular-nums">
              {kpis.overdueCount}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-medium text-slate-500">جودة QC</div>
            <div className="text-xs font-bold text-amber-700 tabular-nums">
              {kpis.underQCCount}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-medium text-slate-500">OTIF</div>
            <div className="text-xs font-bold text-emerald-700 tabular-nums">
              {kpis.overallOTIF}%
            </div>
          </div>
        </div>

        {/* Messages Area */}
        <div className="flex-1 space-y-3 overflow-y-auto bg-[#F7F9FB] px-4 py-4">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col justify-center gap-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4 text-center shadow-xs">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-800">
                  <Bot className="h-5.5 w-5.5" />
                </div>
                <h3 className="mt-3 text-sm font-bold text-slate-900">
                  أهلاً بك في مساعد المشتريات الذكي
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  أستطيع قراءة أوامر الشراء الحالية ومؤشرات الموردين لمساعدتك في
                  تحليل التأخيرات وصياغة رسائل الاستعجال بسرعة ودقة.
                </p>
              </div>

              <div className="space-y-2">
                <p className="px-1 text-[11px] font-semibold text-slate-500">
                  أسئلة سريعة للبدء:
                </p>
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    disabled={isSending}
                    className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-right text-xs font-semibold text-slate-700 transition-all hover:border-slate-400 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50"
                  >
                    <span>{prompt}</span>
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex ${isUser ? 'justify-start' : 'justify-end'}`}
                  >
                    <div
                      className={`group relative max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-xs tabular-nums ${
                        isUser
                          ? 'rounded-tr-sm bg-slate-900 text-white'
                          : msg.isError
                          ? 'rounded-tl-sm border border-amber-200 bg-amber-50 text-amber-900'
                          : 'rounded-tl-sm border border-slate-200 bg-white text-slate-800'
                      }`}
                    >
                      {msg.isError && (
                        <div className="mb-1 flex items-center gap-1.5 text-[11px] font-bold text-amber-800">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                          <span>تنبيه</span>
                        </div>
                      )}
                      <div className="whitespace-pre-wrap break-words">
                        {msg.text}
                      </div>
                      <div
                        className={`mt-1.5 flex items-center justify-between gap-3 text-[10px] ${
                          isUser
                            ? 'text-slate-400'
                            : msg.isError
                            ? 'text-amber-700'
                            : 'text-slate-400'
                        }`}
                      >
                        <span className="tabular-nums">{msg.timestamp}</span>
                        {!isUser && !msg.isError && (
                          <button
                            type="button"
                            onClick={() => void handleCopy(msg.id, msg.text)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                          >
                            {copiedId === msg.id ? (
                              <>
                                <Check className="h-3 w-3 text-emerald-600" />
                                <span className="text-emerald-700">تم النسخ</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                <span>نسخ</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {isSending && (
                <div className="flex justify-end">
                  <div className="flex items-center gap-2 rounded-2xl rounded-tl-sm border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-600 shadow-xs">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600" />
                    <span>جارٍ تحليل بيانات التوريدات...</span>
                  </div>
                </div>
              )}

              {/* Compact starter chips after conversation starts */}
              {!isSending && messages.length > 0 && messages.length < 4 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {STARTER_PROMPTS.slice(0, 3).map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendMessage(prompt)}
                      className="cursor-pointer rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[10.5px] font-semibold text-slate-600 transition-colors hover:border-slate-400 hover:text-slate-900"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
          <div ref={endRef} />
        </div>

        {/* Input Composer */}
        <form
          onSubmit={handleSubmit}
          className="border-t border-slate-200 bg-white p-3"
        >
          <div className="flex items-end gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 focus-within:border-slate-400 focus-within:bg-white focus-within:ring-2 focus-within:ring-slate-900/10">
            <textarea
              ref={textareaRef}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="اسأل عن أوامر الشراء أو الموردين المتأخرين..."
              rows={1}
              maxLength={2000}
              disabled={isSending}
              className="max-h-28 flex-1 resize-none bg-transparent text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:outline-none disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={!inputValue.trim() || isSending}
              title="إرسال"
              aria-label="إرسال الرسالة"
              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-slate-900 text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              <Send className="h-3.5 w-3.5 -scale-x-100" />
            </button>
          </div>
          <p className="mt-1.5 text-center text-[10px] text-slate-400">
            يعتمد المساعد على بياناتك الحالية المحمّلة من حسابك فقط
          </p>
        </form>
      </aside>
    </div>
  );
};
