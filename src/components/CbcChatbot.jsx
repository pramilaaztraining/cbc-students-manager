/**
 * @file src/components/CbcChatbot.jsx
 * @description Floating CBC Help Assistant Chatbot widget.
 * Positioned at the bottom-left so it never overlaps `FloatingSocialBar` (right edge)
 * or `AdmissionsPopup` (center/bottom-right). Supports both standalone state and
 * controlled minimize/close triggers from `App.js` so menu navigation collapses
 * the chat window immediately.
 */

import React, { useState, useRef, useEffect } from 'react';
import './CbcChatbot.css';
import { apiFetch, parseJsonSafely } from '../utils/api';

/** Default quick-reply chips displayed when the chat opens */
const INITIAL_SUGGESTIONS = [
  'Available Courses',
  'Which batches are open?',
  'Documents needed to register',
  'Check my admission status',
];

/**
 * Local offline/fallback knowledge base used if `/api/chatbot` fails
 * (e.g., during serverless cold starts or offline testing).
 *
 * @param {string} message - User's trimmed message text
 * @returns {{reply: string, suggestions: string[]}} Fallback bot response and chips
 */
const getLocalFallbackReply = (message) => {
  const q = String(message || '').trim().toLowerCase();

  if (/(course|btc|d\.th|b\.th|m\.min|m\.div|m\.th|program|syllabus|study)/.test(q)) {
    return {
      reply:
        'CBC offers structured theological training programs including:\n' +
        '• **BTC** (Certificate in Bible Training Course)\n' +
        '• **D.Th** (Diploma in Theology)\n' +
        '• **B.Th** (Bachelor of Theology)\n' +
        '• **M.Min** (Master of Ministry) / **M.Div** (Master of Divinity)\n' +
        '• **M.Th** (Master of Theology)\n\n' +
        'Core subjects cover Pentateuch, Synoptic Gospels, Historical Books, Life of Christ, Acts & Letters, Poetic Books, General Epistles & Revelation, Evangelism, Homiletics, and Major Prophets.',
      suggestions: [
        'Which batches are open?',
        'Documents needed to register',
        'Tell me about exams',
      ],
    };
  }

  if (/(batch|closed|open|admission|admit|enroll)/.test(q)) {
    return {
      reply:
        '• **Closed Batches:** Batches 1 to 7 are closed and cannot be selected for new registrations.\n' +
        '• **Open Batches:** Batch 8 and later batches are open.\n' +
        '• **Approval Process:** After submitting your profile in **1. Student Details Creation**, an Admin reviews your document and admits you into your batch to unlock Academic Evaluations and Campus Accommodation.',
      suggestions: ['Documents needed to register', 'Available Courses', 'How to login'],
    };
  }

  if (/(register|registration|document|aadhar|aadhaar|photo|upload|profile|mandatory)/.test(q)) {
    return {
      reply:
        'To create your profile under **CBC Manager → 1. Student Details Creation**, these fields are mandatory:\n' +
        '1. **Title** & **First Name**\n' +
        '2. **Valid Phone Number** (minimum 7 digits)\n' +
        '3. **Course** & **Open Batch** (Batch 8 or later)\n' +
        '4. **District**\n' +
        '5. **Passport Photo** (JPG, PNG, or WebP)\n' +
        '6. **Supporting Document** (any **1** document — ID proof or Education certificate in PDF/DOC/Image format)',
      suggestions: ['Which batches are open?', 'How do I log in?'],
    };
  }

  if (/(exam|test|question|schedule|submit|score)/.test(q)) {
    return {
      reply:
        '📝 **Examination Portal (3. Examination Score):**\n' +
        '• Admin or Faculty enable specific subjects for a batch on the exam date.\n' +
        '• Students can take an enabled subject exam **once**, and all questions must be answered before submitting.\n' +
        '• Scores are auto-graded immediately and stored in PostgreSQL.',
      suggestions: ['Available Courses', 'Which batches are open?'],
    };
  }

  if (/(stay|accommodation|hostel|campus|family|departure|arrival|calendar)/.test(q)) {
    return {
      reply:
        '🏠 **Campus Accommodation (4. Campus Accommodation):**\n' +
        '• Available to **Admin**, **Faculty**, and **Batch-Admitted Students**.\n' +
        '• Record your Arrival & Departure Date/Time (Departure must be at least **2 hours** after Arrival) along with accompanying family member counts.',
      suggestions: ['Available Courses', 'Which batches are open?'],
    };
  }

  if (/(login|sign in|otp|password|guest|anonymous)/.test(q)) {
    return {
      reply:
        '🔐 **Signing into CBC Manager:**\n' +
        '1. Click **CBC MANAGER** in the top navigation bar.\n' +
        '2. Sign in using **Email + Password**, **Email OTP Verification**, or start a **Guest Session** to submit a new student registration.',
      suggestions: ['Documents needed to register', 'Open Batches'],
    };
  }

  return {
    reply:
      'I can answer questions about **Available Courses**, **Open Batches (Batch 8+)**, **Registration Documents**, **Online Exams**, and **Campus Accommodation**. Select a topic below or sign in under **CBC MANAGER** for live personal status.',
    suggestions: INITIAL_SUGGESTIONS,
  };
};

/**
 * Floating CBC Help Assistant Chatbot Component.
 *
 * @param {Object} props
 * @param {Object|null} props.currentUser - Active logged-in user object (if authenticated)
 * @param {Function} [props.authorizedApiFetch] - Authenticated fetch wrapper injecting Bearer token
 * @param {Function} [props.onToggleOpen] - Optional callback notified when chat opens/closes
 * @param {boolean} [props.isOpen] - Optional controlled open state from parent layout
 * @param {Function} [props.onClose] - Optional callback invoked when minimized/closed
 * @param {number} [props.closeSignal=0] - Incremented by parent on navigation to force-minimize
 */
export default function CbcChatbot({
  currentUser,
  authorizedApiFetch,
  onToggleOpen,
  isOpen: controlledIsOpen,
  onClose,
  closeSignal = 0,
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState(INITIAL_SUGGESTIONS);
  const [messages, setMessages] = useState([
    {
      id: 1,
      sender: 'bot',
      text: 'Hello! I am the CBC Portal Assistant. Ask me about courses, open batches, required documents, exams, or your student status.',
    },
  ]);

  const messagesEndRef = useRef(null);
  const isControlled = typeof controlledIsOpen === 'boolean';
  const isOpen = isControlled ? controlledIsOpen : internalOpen;

  /** Updates open/close state and notifies parent layout if provided */
  const handleToggleChat = (nextState) => {
    if (!isControlled) {
      setInternalOpen(nextState);
    }
    if (!nextState && typeof onClose === 'function') {
      onClose();
    }
    if (typeof onToggleOpen === 'function') {
      onToggleOpen(nextState);
    }
  };

  // Minimize the chat window whenever the parent increments `closeSignal` (e.g., menu click)
  useEffect(() => {
    if (closeSignal <= 0) return;
    setInternalOpen(false);
    if (typeof onClose === 'function') {
      onClose();
    }
    if (typeof onToggleOpen === 'function') {
      onToggleOpen(false);
    }
  }, [closeSignal, onClose, onToggleOpen]);

  const handleCloseChat = () => {
    handleToggleChat(false);
  };

  const handleLauncherToggle = () => {
    handleToggleChat(!isOpen);
  };

  const handleInputChange = (e) => {
    setInput(e.target.value);
  };

  /** Automatically scrolls message feed to the latest reply */
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  /**
   * Sends a user message to `/api/chatbot` and appends the assistant's reply.
   * Falls back to `getLocalFallbackReply` if the API returns an error or network failure.
   *
   * @param {string} textToSend - Message text from input field or suggestion chip
   */
  const sendMessage = async (textToSend) => {
    const trimmed = String(textToSend || '').trim();
    if (!trimmed || loading) return;

    const userMsg = { id: Date.now(), sender: 'user', text: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const fetcher =
        typeof authorizedApiFetch === 'function' ? authorizedApiFetch : apiFetch;

      const res = await fetcher('/api/chatbot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: trimmed }),
      });

      if (!res || !res.ok) {
        throw new Error(`Chatbot HTTP ${res?.status || 'Network Error'}`);
      }

      const data = await parseJsonSafely(res);
      if (!data?.reply) {
        throw new Error('Empty chatbot reply payload');
      }

      setMessages((prev) => [
        ...prev,
        { id: Date.now() + 1, sender: 'bot', text: data.reply },
      ]);

      if (Array.isArray(data.suggestions) && data.suggestions.length > 0) {
        setSuggestions(data.suggestions);
      }
    } catch {
      const fallback = getLocalFallbackReply(trimmed);
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          sender: 'bot',
          text: fallback.reply,
        },
      ]);
      if (Array.isArray(fallback.suggestions) && fallback.suggestions.length > 0) {
        setSuggestions(fallback.suggestions);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleChipClick = (e) => {
    const chipText = e.currentTarget.dataset.chip;
    if (chipText) {
      sendMessage(chipText);
    }
  };

  /** Form submission handler for the text input bar */
  const handleFormSubmit = (e) => {
    e.preventDefault();
    sendMessage(input);
  };

  /**
   * Parses newline breaks and inline `**bold**` Markdown markers into React elements.
   *
   * @param {string} text - Raw message string
   * @returns {JSX.Element[]} Formatted line elements
   */
  const renderFormattedText = (text) =>
    text.split('\n').map((line, idx) => {
      const parts = line.split(/(\*\*[^*]+\*\*)/g);
      return (
        <div key={idx} className="cbc-chat-line">
          {parts.map((part, pIdx) =>
            part.startsWith('**') && part.endsWith('**') ? (
              <strong key={pIdx}>{part.slice(2, -2)}</strong>
            ) : (
              <span key={pIdx}>{part}</span>
            )
          )}
        </div>
      );
    });

  return (
    <div className="cbc-chatbot-wrapper">
      {isOpen && (
        <div
          className="cbc-chatbot-window"
          role="dialog"
          aria-label="CBC Help Assistant"
        >
          {/* Header */}
          <div className="cbc-chatbot-header">
            <div>
              <div className="cbc-chatbot-title">CBC Portal Assistant</div>
              <div className="cbc-chatbot-status">
                {currentUser
                  ? `Connected as ${currentUser.full_name || currentUser.role}`
                  : 'Public & Student Help Guide'}
              </div>
            </div>
            <button
              type="button"
              className="cbc-chatbot-close"
              onClick={handleCloseChat}
              aria-label="Close chat"
            >
              ✕
            </button>
          </div>

          {/* Scrollable Message Feed */}
          <div className="cbc-chatbot-messages">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`cbc-chat-bubble ${
                  msg.sender === 'user' ? 'user' : 'bot'
                }`}
              >
                {renderFormattedText(msg.text)}
              </div>
            ))}
            {loading && (
              <div className="cbc-chat-bubble bot typing">Typing...</div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Horizontal Quick-Question Chips */}
          <div className="cbc-chatbot-suggestions">
            {suggestions.map((chip) => (
              <button
                key={chip}
                type="button"
                data-chip={chip}
                className="cbc-suggestion-chip"
                onClick={handleChipClick}
                disabled={loading}
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Input Bar */}
          <form className="cbc-chatbot-input-bar" onSubmit={handleFormSubmit}>
            <input
              type="text"
              value={input}
              onChange={handleInputChange}
              placeholder="Ask about courses, batches, exams..."
              disabled={loading}
            />
            <button type="submit" disabled={loading || !input.trim()}>
              Send
            </button>
          </form>
        </div>
      )}

      {/* Floating Launcher Pill */}
      <button
        type="button"
        className="cbc-chatbot-launcher"
        onClick={handleLauncherToggle}
        aria-label="Toggle CBC Assistant Chat"
      >
        {isOpen ? '✕ Close Help' : '💬 Ask CBC Help'}
      </button>
    </div>
  );
}