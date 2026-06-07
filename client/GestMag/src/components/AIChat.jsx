import { useState, useRef, useEffect } from 'react';
import '../styles/AIChat.css';
import { API_BASE } from '../services/config.js';

const API = API_BASE;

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

const AIChat = ({ embedded, pageContext }) => {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [unread, setUnread] = useState(0);
  const [suggestions, setSuggestions] = useState([]);
  const messagesEndRef = useRef(null);
  const autoSentRef = useRef(false);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (open) {
      setUnread(0);
      scrollToBottom();
    }
  }, [open, messages]);

  useEffect(() => {
    if (pageContext === 'Dashboard' && !autoSentRef.current) {
      setSuggestions([]);
      setMessages([
        {
          role: 'assistant',
          content: '🧠 Analyse du système en cours...',
        },
      ]);
      autoSentRef.current = true;
      setLoading(true);

      const token = localStorage.getItem('accessToken');
      if (!token) {
        setMessages([{ role: 'assistant', content: '⚠️ Veuillez vous connecter d\'abord.' }]);
        setLoading(false);
        return;
      }

      fetch(`${API}/ai/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ message: '__AUTO_ANALYZE__', history: [], context: 'Dashboard' }),
      })
        .then(r => r.json())
        .then(data => {
          setMessages([{
            role: 'assistant',
            content: data.message || 'Désolé, je n\'ai pas pu analyser le système.',
            table: data.table || null,
          }]);
          setSuggestions(data.suggestions || []);
        })
        .catch(err => {
          setMessages([{ role: 'assistant', content: `❌ Erreur: ${err.message}` }]);
        })
        .finally(() => setLoading(false));
    }
  }, [pageContext]);

  const handleSend = async (textOverride) => {
    const text = (textOverride || input).trim();
    if (!text || loading) return;

    if (!textOverride) setInput('');
    setMessages(prev => [...prev, { role: 'user', content: text }]);
    setLoading(true);

    const token = localStorage.getItem('accessToken');
    if (!token) {
      setMessages(prev => [...prev, { role: 'assistant', content: '⚠️ Veuillez vous connecter d\'abord.' }]);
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
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ message: text, history, context: pageContext || null }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || `HTTP ${res.status}`);
      }

      const data = await res.json();

      setMessages(prev => [...prev, {
        role: 'assistant',
        content: data.message || 'Désolé, je n\'ai pas pu traiter votre demande.',
        table: data.table || null,
      }]);
      if (data.suggestions) setSuggestions(data.suggestions);
    } catch (err) {
      setMessages(prev => [...prev, { role: 'assistant', content: `❌ Erreur: ${err.message}` }]);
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
    setMessages([]);
    setSuggestions([]);
    autoSentRef.current = false;
  };

  const handleSuggestionClick = (q) => {
    if (embedded) {
      handleSend(q);
    } else {
      setInput(q);
    }
  };

  const renderMessage = (msg) => (
    <>
      <pre className="aichat-msg-text">{msg.content}</pre>
      {msg.table && <MsgTable table={msg.table} />}
    </>
  );

  if (embedded) {
    return (
      <div className="aichat-embedded">
        <div className="aichat-embedded-header">
          <span className="aichat-embedded-avatar">🧠</span>
          <div>
            <div className="aichat-embedded-title">Assistant Intelligent</div>
            <div className="aichat-embedded-subtitle">GestMag AI — Analyse, prévisions et conseils</div>
          </div>
            <button className="aichat-clear-btn" onClick={handleClear} title="Effacer la conversation">🗑️</button>
        </div>
        <div className="aichat-embedded-body">
          {messages.length === 0 && !loading && (
            <div className="aichat-embedded-placeholder">
              <span className="aichat-embedded-placeholder-icon">🧠</span>
              <p>Posez-moi des questions sur le stock, les utilisateurs et les fournisseurs</p>
              <div className="aichat-suggestions-grid">
                {(suggestions.length > 0 ? suggestions : [
                  'Analyse complète du système',
                  'Produits proches de la rupture',
                  'Nombre d\'utilisateurs actifs',
                  'Top 5 des produits les plus demandés',
                ]).map((q, i) => (
                  <button key={i} className="aichat-suggestion-btn" onClick={() => handleSuggestionClick(q)}>{q}</button>
                ))}
              </div>
            </div>
          )}
          {messages.map((msg, i) => (
            <div key={i} className={`aichat-msg ${msg.role === 'user' ? 'aichat-msg-user' : 'aichat-msg-ai'}`}>
              <div className={`aichat-msg-avatar ${msg.role === 'user' ? 'aichat-msg-avatar-user' : ''}`}>
                {msg.role === 'user' ? '👤' : '🤖'}
              </div>
              <div className="aichat-msg-bubble">{renderMessage(msg)}</div>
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

          {messages.length > 0 && suggestions.length > 0 && !loading && (
            <div className="aichat-embedded-suggestions">
              <div className="aichat-suggestions-title">💡 Suggestions</div>
              <div className="aichat-suggestions-grid">
                {suggestions.map((q, i) => (
                  <button key={i} className="aichat-suggestion-btn" onClick={() => handleSuggestionClick(q)}>{q}</button>
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="aichat-embedded-footer">
          <input
            className="aichat-input"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Posez votre question..."
            disabled={loading}
          />
          <button className="aichat-send-btn" onClick={() => handleSend()} disabled={loading || !input.trim()}>
            {loading ? '⏳' : '➤'}
          </button>
        </div>
      </div>
    );
  }

  if (pageContext === 'Dashboard') return null;

  return (
    <>
      <button
        className={`aichat-fab ${open ? 'aichat-fab-open' : ''}`}
        onClick={() => setOpen(o => !o)}
        title="Assistant Intelligent"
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
                <div className="aichat-title">Assistant IA</div>
                <div className="aichat-subtitle">GestMag Intelligent</div>
              </div>
            </div>
          <button className="aichat-clear-btn" onClick={handleClear} title="Effacer la conversation">🗑️</button>
          </div>

          <div className="aichat-body">
            {messages.length === 0 && (
              <div className="aichat-empty-state">
                <p>👋 Bonjour ! Je suis l'assistant GestMag.<br />Posez-moi des questions sur le stock, les utilisateurs et les fournisseurs.</p>
              </div>
            )}
            {messages.map((msg, i) => (
              <div key={i} className={`aichat-msg ${msg.role === 'user' ? 'aichat-msg-user' : 'aichat-msg-ai'}`}>
                <div className={`aichat-msg-avatar ${msg.role === 'user' ? 'aichat-msg-avatar-user' : ''}`}>
                  {msg.role === 'user' ? '👤' : '🤖'}
                </div>
                <div className="aichat-msg-bubble">{renderMessage(msg)}</div>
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

          {messages.length === 0 && !loading && (
            <div className="aichat-suggestions">
              <div className="aichat-suggestions-title">💡 Questions suggérées</div>
              <div className="aichat-suggestions-grid">
                {(suggestions.length > 0 ? suggestions : [
                  'Produits proches de la rupture',
                  'Nombre d\'utilisateurs actifs',
                  'Meilleures catégories par stock',
                  'Demandes en attente',
                  'Valeur totale du stock actuel',
                ]).map((q, i) => (
                  <button key={i} className="aichat-suggestion-btn" onClick={() => handleSuggestionClick(q)}>{q}</button>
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
            placeholder="Posez votre question..."
              disabled={loading}
            />
            <button className="aichat-send-btn" onClick={() => handleSend()} disabled={loading || !input.trim()}>
              {loading ? '⏳' : '➤'}
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export default AIChat;
