import { useState, useRef, useEffect } from 'react';
import '../styles/AIChat.css';

const API = 'http://localhost:5000/api';

const MsgTable = ({ table }) => {
  if (!table || !table.headers || !table.rows || table.rows.length === 0) return null;
  return (
    <div className="aichat-table-wrap">
      <table className="aichat-table">
        <thead>
          <tr>
            {table.headers.map((h, i) => <th key={i}>{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, ri) => (
            <tr key={ri}>
              {row.map((cell, ci) => <td key={ci}>{cell}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

const SUGGESTED_QUESTIONS = [
  'ما هي المنتجات التي أوشكت على النفاد؟',
  'كم عدد المستخدمين النشطين؟',
  'ما هي أفضل الفئات من حيث المخزون؟',
  'من هم الموردون الأكثر تعاملاً؟',
  'كم عدد طلبات الأقسام المعلقة؟',
  'إجمالي قيمة المخزون الحالي',
];

const AIChat = () => {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: '👋 مرحباً! أنا مساعد GestMag الذكي. يمكنني مساعدتك في تحليل المخزون والمستخدمين والموردين والطلبات.\n\nاسألني أي سؤال أو اختر من الاقتراحات أدناه 👇',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [unread, setUnread] = useState(1);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (open) {
      setUnread(0);
      scrollToBottom();
    }
  }, [open, messages]);

  const handleSend = async () => {
    const text = input.trim();
    if (!text || loading) return;

    setInput('');
    setMessages(prev => [...prev, { role: 'user', content: text }]);
    setLoading(true);

    const token = localStorage.getItem('accessToken');
    if (!token) {
      setMessages(prev => [
        ...prev,
        { role: 'assistant', content: '⚠️ يرجى تسجيل الدخول أولاً.' },
      ]);
      setLoading(false);
      return;
    }

    const history = messages
      .filter(m => m.role !== 'system')
      .slice(-20)
      .map(m => ({ role: m.role, content: m.content }));

    try {
      const res = await fetch(`${API}/ai/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ message: text, history }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || `HTTP ${res.status}`);
      }

      const data = await res.json();

      setMessages(prev => [...prev, {
        role: 'assistant',
        content: data.message || 'عذراً، لم أتمكن من معالجة طلبك.',
        table: data.table || null,
      }]);
    } catch (err) {
      setMessages(prev => [
        ...prev,
        {
          role: 'assistant',
          content: `❌ خطأ: ${err.message}`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleClear = () => {
    setMessages([
      {
        role: 'assistant',
        content: '👋 مرحباً! كيف يمكنني مساعدتك في إدارة المخزون؟',
      },
    ]);
  };

  const renderMessage = (msg) => (
    <>
      <pre className="aichat-msg-text">{msg.content}</pre>
      {msg.table && <MsgTable table={msg.table} />}
    </>
  );

  return (
    <>
      <button
        className={`aichat-fab ${open ? 'aichat-fab-open' : ''}`}
        onClick={() => setOpen(o => !o)}
        title="المساعد الذكي"
      >
        {open ? '✕' : '🤖'}
        {!open && unread > 0 && <span className="aichat-fab-badge">{unread}</span>}
      </button>

      {open && (
        <div className="aichat-window">
          <div className="aichat-header">
            <div className="aichat-header-info">
              <span className="aichat-avatar">🧠</span>
              <div>
                <div className="aichat-title">AI Assistant</div>
                <div className="aichat-subtitle">GestMag الذكي</div>
              </div>
            </div>
            <button className="aichat-clear-btn" onClick={handleClear} title="مسح المحادثة">
              🗑️
            </button>
          </div>

          <div className="aichat-body">
            {messages.map((msg, i) => (
              <div key={i} className={`aichat-msg ${msg.role === 'user' ? 'aichat-msg-user' : 'aichat-msg-ai'}`}>
                {msg.role === 'ai' || msg.role === 'assistant' ? (
                  <div className="aichat-msg-avatar">🤖</div>
                ) : (
                  <div className="aichat-msg-avatar aichat-msg-avatar-user">👤</div>
                )}
                <div className="aichat-msg-bubble">
                  {renderMessage(msg)}
                </div>
              </div>
            ))}
            {loading && (
              <div className="aichat-msg aichat-msg-ai">
                <div className="aichat-msg-avatar">🤖</div>
                <div className="aichat-msg-bubble">
                  <div className="aichat-typing">
                    <span className="aichat-typing-dot" />
                    <span className="aichat-typing-dot" />
                    <span className="aichat-typing-dot" />
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {messages.length <= 2 && !loading && (
            <div className="aichat-suggestions">
              <div className="aichat-suggestions-title">💡 أسئلة مقترحة</div>
              <div className="aichat-suggestions-grid">
                {SUGGESTED_QUESTIONS.map((q, i) => (
                  <button key={i} className="aichat-suggestion-btn" onClick={() => {
                    setInput(q);
                  }}>
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="aichat-footer">
            <input
              className="aichat-input"
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="اكتب سؤالك هنا..."
              disabled={loading}
            />
            <button
              className="aichat-send-btn"
              onClick={handleSend}
              disabled={loading || !input.trim()}
            >
              {loading ? '⏳' : '➤'}
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export default AIChat;
