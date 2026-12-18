import React, { useEffect, useRef, useState } from 'react';
import { Send, MessageSquareText, BookOpen, Bot, User, RefreshCw } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';

const STARTER_QUESTIONS = {
  en: [
    'What is the fee for filing an RTI and who gets BPL exemption?',
    'How many days does the PIO get to reply?',
    'What should I do if I get no reply within 30 days?',
    'Can I ask "why" in an RTI application?',
    'What exemptions apply under Section 8?',
    'How do I file an RTI online or offline?',
  ],
  hi: [
    'आरटीआई आवेदन शुल्क कितना है और BPL छूट किसे मिलती है?',
    'लोक सूचना अधिकारी को जवाब देने के लिए कितने दिन मिलते हैं?',
    '30 दिनों में जवाब न मिले तो क्या करें?',
    'धारा 8 की प्रमुख छूटें क्या हैं?',
  ],
};

function renderFormattedText(text) {
  return String(text || '')
    .split('\n')
    .map((line, idx) => {
      const parts = line.split(/(\*\*[^*]+\*\*)/g);
      return (
        <p key={idx} className={line.trim() ? 'mb-1.5 last:mb-0' : 'h-2'}>
          {parts.map((part, pIdx) => {
            if (part.startsWith('**') && part.endsWith('**')) {
              return <strong key={pIdx}>{part.slice(2, -2)}</strong>;
            }
            if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
              return <em key={pIdx} className="text-slate-500">{part.slice(1, -1)}</em>;
            }
            return <React.Fragment key={pIdx}>{part}</React.Fragment>;
          })}
        </p>
      );
    });
}

export default function ChatbotPage() {
  const { isAuthenticated, uiLang } = useAuth();
  const [language, setLanguage] = useState(uiLang || 'en');
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Hello! I am the **SMART RTI Chatbot**. Ask me any process question about the **RTI Act, 2005** — fees, 30-day & 48-hour timelines, exemptions, transfers, or First & Second Appeals. Answers use verified reference material.',
      references: ['RTI Act, 2005 (Verified Reference Guide)'],
    },
  ]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef(null);

  useEffect(() => {
    if (isAuthenticated) {
      apiRequest('/ai/chat/history')
        .then((res) => {
          if (res.messages?.length) {
            setMessages((prev) => [prev[0], ...res.messages]);
          }
        })
        .catch(() => {});
    }
  }, [isAuthenticated]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const sendQuestion = async (textToSend) => {
    const q = String(textToSend ?? input).trim();
    if (!q || sending) return;
    setError('');
    setInput('');
    const userMsg = { id: `u_${Date.now()}`, role: 'user', content: q };
    setMessages((prev) => [...prev, userMsg]);
    setSending(true);
    try {
      const res = await apiRequest('/ai/chat', {
        method: 'POST',
        body: { question: q, language },
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          content: res.answer,
          references: res.references || [],
          providerUsed: res.providerUsed,
        },
      ]);
    } catch (err) {
      setError(err.message || 'Chatbot unavailable. Please retry.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-12">
      {/* Main Chat Panel */}
      <div className="card flex h-[74vh] min-h-[520px] flex-col overflow-hidden lg:col-span-8">
        <div className="flex items-center justify-between border-b border-slate-200 bg-navy-900 px-5 py-3.5 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500/25 ring-1 ring-blue-300/30">
              <MessageSquareText className="h-5 w-5 text-blue-200" />
            </div>
            <div>
              <h2 className="text-sm font-bold">Smart RTI Chatbot</h2>
              <p className="text-[11px] text-blue-200/80">Grounded in verified RTI Act, 2005 reference material</p>
            </div>
          </div>
          <div className="inline-flex rounded-lg bg-white/10 p-0.5">
            {['en', 'hi'].map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => setLanguage(lang)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                  language === lang ? 'bg-white text-navy-900' : 'text-blue-100'
                }`}
              >
                {lang === 'en' ? 'EN' : 'हिंदी'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto bg-slate-50/70 p-4 sm:p-5">
          {messages.map((m) => (
            <div key={m.id} className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              {m.role === 'assistant' && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-navy-900 text-blue-200">
                  <Bot className="h-4 w-4" />
                </div>
              )}
              <div
                className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm ${
                  m.role === 'user'
                    ? 'bg-blue-600 text-white'
                    : 'border border-slate-200 bg-white text-slate-800'
                }`}
              >
                {renderFormattedText(m.content)}
                {m.references?.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-slate-100 pt-2">
                    {m.references.map((ref, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-semibold text-blue-700"
                      >
                        <BookOpen className="h-3 w-3" />
                        {ref}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              {m.role === 'user' && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
                  <User className="h-4 w-4" />
                </div>
              )}
            </div>
          ))}
          {sending && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <RefreshCw className="h-3.5 w-3.5 animate-spin text-blue-600" />
              Checking verified RTI Act reference material...
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {error && (
          <div className="border-t border-rose-200 bg-rose-50 px-4 py-2 text-xs text-rose-700">{error}</div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendQuestion();
          }}
          className="flex items-center gap-2 border-t border-slate-200 bg-white p-3.5"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className="input flex-1"
            placeholder={
              language === 'hi'
                ? 'आरटीआई शुल्क, समय-सीमा या अपील के बारे में पूछें...'
                : 'Ask about RTI fees, 30-day timeline, exemptions, appeals...'
            }
          />
          <button type="submit" disabled={sending || !input.trim()} className="btn-primary px-4 py-2.5">
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </div>

      {/* Starter Questions Side Panel */}
      <div className="space-y-4 lg:col-span-4">
        <div className="card p-5">
          <h3 className="text-sm font-bold text-navy-900">Quick Process Questions</h3>
          <p className="mt-1 text-xs text-slate-500">Click any question to ask immediately</p>
          <div className="mt-3 space-y-2">
            {(STARTER_QUESTIONS[language] || STARTER_QUESTIONS.en).map((q, i) => (
              <button
                key={i}
                type="button"
                onClick={() => sendQuestion(q)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-left text-xs font-medium text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-blue-100 bg-blue-50/70 p-4 text-xs text-blue-900">
          <p className="font-bold">Verified Reference Notice</p>
          <p className="mt-1 leading-relaxed text-blue-800">
            Responses cite specific sections of the Right to Information Act, 2005. This assistant provides general process guidance only and is not a substitute for official legal advice.
          </p>
        </div>
      </div>
    </div>
  );
}
