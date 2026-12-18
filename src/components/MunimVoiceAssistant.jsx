import { useCallback, useEffect, useRef, useState } from 'react';
import { httpsCallable } from 'firebase/functions';
import {
  Mic,
  MicOff,
  Sparkles,
  Send,
  Trash2,
  AlertCircle,
  CheckCircle2,
  Volume2,
} from 'lucide-react';
import { Button, Badge, Spinner } from './index';
import { functions } from '../services/firebase';
import { useAuth } from '../hooks/useAuth';

const LANG_OPTIONS = [
  { code: 'en-IN', short: 'en', label: 'English (India)' },
  { code: 'hi-IN', short: 'hi', label: 'Hindi (हिन्दी)' },
  { code: 'gu-IN', short: 'gu', label: 'Gujarati (ગુજરાતી)' },
];

const STATE_META = {
  ready: { label: 'Ready', variant: 'success' },
  listening: { label: 'Listening...', variant: 'brand' },
  processing: { label: 'Processing with Gemini...', variant: 'warning' },
  confirmation: { label: 'Review & Confirm', variant: 'brand' },
  completed: { label: 'Completed!', variant: 'success' },
  error: { label: 'Attention Needed', variant: 'danger' },
};

function getInitialLangCode(preferredLanguage) {
  const found = LANG_OPTIONS.find((l) => l.short === preferredLanguage);
  return found ? found.code : 'en-IN';
}

function formatCallableError(err) {
  const code = err?.code || '';
  const msg = err?.message || '';
  if (code === 'functions/unauthenticated') {
    return 'Please sign in again before talking to Munim Ji.';
  }
  if (code === 'functions/permission-denied') {
    return 'You do not have permission to access this shop.';
  }
  if (code === 'functions/failed-precondition') {
    return msg || 'Gemini API key or model configuration is missing on the backend.';
  }
  if (code === 'functions/resource-exhausted') {
    return 'Gemini API quota exceeded. Please wait a moment and try again.';
  }
  if (code === 'functions/unavailable' || msg.toLowerCase().includes('network')) {
    return 'Network error while contacting Munim Ji backend. Check your internet connection.';
  }
  if (code === 'functions/internal' || msg === 'internal') {
    return 'Cloud Function "interpretBillingCommand" returned internal error (functions/internal). Please verify the function is deployed ("firebase deploy --only functions") or run the Functions emulator.';
  }
  return msg || 'Could not interpret the command. Please try again or enter items manually.';
}

export function MunimVoiceAssistant({
  externalState,
  externalMessage,
  onInterpretSuccess,
}) {
  const { activeShop } = useAuth();
  const [language, setLanguage] = useState(() =>
    getInitialLangCode(activeShop?.preferredLanguage)
  );
  const [assistantState, setAssistantState] = useState('ready');
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [munimMessage, setMunimMessage] = useState(
    'Namaste Seth Ji! Tap the mic and speak your order in Gujarati, Hindi or English.'
  );
  const [errorText, setErrorText] = useState('');

  const recognitionRef = useRef(null);
  const latestTranscriptRef = useRef('');
  const lastSubmittedRef = useRef('');

  const SpeechRecognitionAPI =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;

  const currentState = externalState || assistantState;
  const displayedMessage = externalMessage || munimMessage;
  const stateBadge = STATE_META[currentState] || STATE_META.ready;

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore cleanup errors
        }
      }
    };
  }, []);

  const speakMessage = useCallback(
    (text) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text) return;
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = language;
        utterance.rate = 1;
        window.speechSynthesis.speak(utterance);
      } catch {
        // SpeechSynthesis is optional
      }
    },
    [language]
  );

  const submitTranscript = useCallback(
    async (rawText) => {
      const combined = String(rawText || '').trim();
      if (!combined) {
        setAssistantState('error');
        setErrorText('Please speak or type a billing command first.');
        return;
      }

      if (!functions || !activeShop?.shopId) {
        setAssistantState('error');
        setErrorText('Firebase Functions or Shop session is not ready.');
        return;
      }

      // Prevent duplicate rapid submissions of identical voice text
      const requestId = `voice_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      lastSubmittedRef.current = combined;

      setErrorText('');
      setAssistantState('processing');
      setMunimMessage('Ji Seth Ji, aapka order samajh raha hoon...');

      try {
        const interpretFn = httpsCallable(functions, 'interpretBillingCommand');
        const result = await interpretFn({
          transcript: combined,
          language,
          shopId: activeShop.shopId,
        });

        const data = result.data;
        if (!data || !Array.isArray(data.items)) {
          throw new Error('Invalid response structure received from Gemini backend.');
        }

        setAssistantState('confirmation');
        await onInterpretSuccess?.(data, combined, requestId, speakMessage);
      } catch (err) {
        setAssistantState('error');
        const friendly = formatCallableError(err);
        setErrorText(friendly);
        setMunimMessage(
          'Maaf kijiye Seth Ji, command process nahi ho paya. Neeche error dekhein ya manual bill banayein.'
        );
      }
    },
    [activeShop, language, onInterpretSuccess, speakMessage]
  );

  const handleStartListening = () => {
    setErrorText('');
    if (!SpeechRecognitionAPI) {
      setAssistantState('error');
      setErrorText(
        'Browser speech recognition is not supported here. Please use Chrome/Edge or type the command below.'
      );
      return;
    }

    try {
      const recognition = new SpeechRecognitionAPI();
      recognition.lang = language;
      recognition.interimResults = true;
      recognition.continuous = false;

      latestTranscriptRef.current = '';
      setTranscript('');
      setInterimTranscript('');

      recognition.onstart = () => {
        setAssistantState('listening');
        setMunimMessage('Haan Seth Ji, main sun raha hoon... Boliye!');
      };

      recognition.onresult = (event) => {
        let finalChunk = '';
        let interimChunk = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const text = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalChunk += `${text} `;
          } else {
            interimChunk += text;
          }
        }
        if (finalChunk) {
          const next = `${latestTranscriptRef.current} ${finalChunk}`.trim();
          latestTranscriptRef.current = next;
          setTranscript(next);
        }
        setInterimTranscript(interimChunk);
      };

      recognition.onerror = (event) => {
        setAssistantState('error');
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setErrorText(
            'Microphone permission denied. Please allow microphone access in browser settings or type below.'
          );
        } else if (event.error === 'no-speech') {
          setErrorText('No speech detected. Please tap the mic and speak clearly.');
        } else {
          setErrorText(`Speech recognition error (${event.error}). You can type below instead.`);
        }
      };

      recognition.onend = () => {
        setInterimTranscript('');
        const captured = latestTranscriptRef.current.trim();
        if (captured) {
          submitTranscript(captured);
        } else {
          setAssistantState((prev) => (prev === 'listening' ? 'ready' : prev));
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      setAssistantState('error');
      setErrorText(err?.message || 'Could not start microphone.');
    }
  };

  const handleStopListening = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
  };

  const handleClear = () => {
    handleStopListening();
    latestTranscriptRef.current = '';
    setTranscript('');
    setInterimTranscript('');
    setErrorText('');
    setAssistantState('ready');
    setMunimMessage(
      'Namaste Seth Ji! Tap the mic and speak your order in Gujarati, Hindi or English.'
    );
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    const combined = `${transcript} ${interimTranscript}`.trim();
    submitTranscript(combined);
  };

  const displayedTranscript = `${transcript}${interimTranscript ? ` ${interimTranscript}` : ''}`.trim();

  return (
    <section className="cc-voice-hero" style={{ padding: '1.35rem 1.5rem' }}>
      <div className="cc-munim-stage">
        <div className="cc-munim-showcase" style={{ maxWidth: 220 }}>
          <img src="/assets/munimji.jpg" alt="Munim Ji AI Assistant" />
        </div>
        <Badge variant={stateBadge.variant}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            {currentState === 'listening' && <span className="cc-online-dot" />}
            {currentState === 'processing' && <Spinner />}
            {currentState === 'completed' && <CheckCircle2 size={14} />}
            {stateBadge.label}
          </span>
        </Badge>
      </div>

      <div className="cc-hero-copy">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.75rem',
            flexWrap: 'wrap',
          }}
        >
          <div>
            <div className="text-gold" style={{ fontSize: '0.78rem', fontWeight: 600 }}>
              <Sparkles size={13} style={{ display: 'inline', verticalAlign: 'middle' }} />{' '}
              Munim Ji — AI Voice Billing
            </div>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 800 }}>
              Speak or Type Your Bill Command
            </h2>
          </div>

          <select
            aria-label="Speech language"
            className="cc-input"
            style={{ width: 'auto', minWidth: 165 }}
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            {LANG_OPTIONS.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
        </div>

        <div className="cc-munim-reply">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '0.2rem',
            }}
          >
            <span className="text-gold" style={{ fontSize: '0.75rem', fontWeight: 600 }}>
              Munim Ji
            </span>
            <button
              type="button"
              onClick={() => speakMessage(displayedMessage)}
              title="Speak response"
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--color-cream-muted)',
                cursor: 'pointer',
              }}
            >
              <Volume2 size={15} />
            </button>
          </div>
          <p style={{ fontSize: '0.88rem' }}>{displayedMessage}</p>
        </div>

        {errorText && (
          <div className="cc-alert cc-alert--error">
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{errorText}</span>
          </div>
        )}

        <div className="cc-mic-row">
          {currentState === 'listening' ? (
            <button
              type="button"
              className="cc-mic-btn cc-mic-btn--listening"
              onClick={handleStopListening}
            >
              <MicOff size={19} />
              <span>Stop Listening</span>
            </button>
          ) : (
            <button
              type="button"
              className="cc-mic-btn"
              onClick={handleStartListening}
              disabled={currentState === 'processing'}
            >
              <Mic size={19} />
              <span>Tap to Talk to Munim Ji</span>
            </button>
          )}

          {currentState === 'listening' && (
            <div className="cc-wave-bars" aria-label="Listening">
              <span className="cc-wave-bar" />
              <span className="cc-wave-bar" />
              <span className="cc-wave-bar" />
              <span className="cc-wave-bar" />
              <span className="cc-wave-bar" />
            </div>
          )}

          {displayedTranscript && (
            <Button variant="ghost" size="sm" icon={Trash2} onClick={handleClear}>
              Clear
            </Button>
          )}
        </div>

        <form
          onSubmit={handleManualSubmit}
          style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}
        >
          <input
            type="text"
            className="cc-input"
            style={{ flex: 1, minWidth: 220 }}
            placeholder='e.g., "Rameshbhai ko 2 kilo sugar aur 1 kilo rice de do"'
            value={displayedTranscript}
            onChange={(e) => {
              setInterimTranscript('');
              latestTranscriptRef.current = e.target.value;
              setTranscript(e.target.value);
            }}
          />
          <Button
            type="submit"
            icon={Send}
            disabled={currentState === 'processing' || !displayedTranscript}
          >
            {currentState === 'processing' ? 'Interpreting...' : 'Prepare Bill'}
          </Button>
        </form>
      </div>
    </section>
  );
}
