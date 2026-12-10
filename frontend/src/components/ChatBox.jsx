import { useEffect, useRef, useState } from 'react';
import { useMatch } from 'react-router-dom';
import { useAuth } from '../AuthContext';

const GREETING = 'Hi! Ask me about anything you are studying. I can explain an idea, give an example, or help you see why a quiz answer is right or wrong.';

export default function ChatBox() {
  const { token, request } = useAuth();
  const courseMatch = useMatch('/courses/:id');
  const courseId = courseMatch ? Number(courseMatch.params.id) : undefined;

  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]); // { role: 'user' | 'model', text, error? }
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const inputRef = useRef(null);
  const endRef = useRef(null);
  const buttonRef = useRef(null);

  // Focus the box when the panel opens, and put focus back on the button when it closes
  const wasOpen = useRef(false);
  useEffect(() => {
    if (open) inputRef.current?.focus();
    else if (wasOpen.current) buttonRef.current?.focus();
    wasOpen.current = open;
  }, [open]);
  useEffect(() => { endRef.current?.scrollIntoView?.({ block: 'end' }); }, [messages, sending, open]);

  // Escape closes the panel and gives focus back to the button
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  if (!token) return null; // only signed-in students see the helper

  async function send(e) {
    e.preventDefault();
    const question = text.trim();
    if (!question || sending) return;
    // Send only real messages as history (not the greeting or error notes)
    const history = messages.filter(m => !m.error).map(({ role, text: t }) => ({ role, text: t }));
    setMessages(prev => [...prev, { role: 'user', text: question }]);
    setText('');
    setSending(true);
    try {
      const data = await request('/api/chat', { method: 'POST', body: { message: question, history, courseId } });
      setMessages(prev => [...prev, { role: 'model', text: data.reply }]);
    } catch (err) {
      setMessages(prev => [...prev, { role: 'model', text: err.message, error: true }]);
    } finally {
      setSending(false);
    }
  }

  function onKeyDown(e) {
    // Enter sends, Shift+Enter makes a new line
    if (e.key === 'Enter' && !e.shiftKey) send(e);
  }

  return (
    <>
      <button ref={buttonRef} type="button" className="chat-toggle" onClick={() => setOpen(true)} aria-haspopup="dialog" hidden={open}>
        Ask AI helper
      </button>
      {open && (
        <section className="chat-panel" role="dialog" aria-label="AI study helper">
          <header className="chat-head">
            <h2>AI study helper</h2>
            <button type="button" className="chat-close" onClick={() => setOpen(false)} aria-label="Close the AI study helper">Close</button>
          </header>
          <div className="chat-log" role="log" aria-live="polite" aria-label="Conversation">
            <p className="chat-msg chat-model">{GREETING}</p>
            {messages.map((m, i) => (
              <p key={i} className={`chat-msg ${m.role === 'user' ? 'chat-user' : 'chat-model'}${m.error ? ' chat-error' : ''}`}>
                <span className="sr-only">{m.role === 'user' ? 'You: ' : 'Helper: '}</span>{m.text}
              </p>
            ))}
            {sending && <p className="chat-msg chat-model muted" role="status">Thinking…</p>}
            <div ref={endRef} />
          </div>
          <form className="chat-form" onSubmit={send}>
            <label htmlFor="chat-input" className="sr-only">Your question</label>
            <textarea
              id="chat-input" ref={inputRef} rows={2} maxLength={1000} value={text}
              onChange={(e) => setText(e.target.value)} onKeyDown={onKeyDown}
              placeholder="Ask a question…"
            />
            <button type="submit" className="btn btn-small" disabled={sending || !text.trim()}>Send</button>
          </form>
          <p className="chat-note">Written by AI (Google Gemini). It can be wrong, so check anything suspicious against your class notes.</p>
        </section>
      )}
    </>
  );
}
