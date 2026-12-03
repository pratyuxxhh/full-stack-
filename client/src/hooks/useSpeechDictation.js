import { useCallback, useEffect, useRef, useState } from 'react';

function getSpeechRecognitionConstructor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function mapSpeechError(errorCode) {
  switch (errorCode) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone permission was denied. You can continue typing your diary entry normally.';
    case 'no-speech':
      return 'No speech was detected. Speak clearly or continue typing.';
    case 'audio-capture':
      return 'No microphone was found on this device. You can continue typing your entry.';
    case 'network':
      return 'Voice recognition encountered a network issue. Typed writing remains available.';
    default:
      return 'Voice dictation could not continue. You can still type and save your entry.';
  }
}

export function useSpeechDictation({ onAppendText }) {
  const [supported] = useState(() => Boolean(getSpeechRecognitionConstructor()));
  const [listening, setListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const recognitionRef = useRef(null);
  const onAppendRef = useRef(onAppendText);
  onAppendRef.current = onAppendText;

  const stop = useCallback(() => {
    const rec = recognitionRef.current;
    if (rec) {
      recognitionRef.current = null;
      try {
        rec.stop();
      } catch {
        // Ignore stop errors if already ended
      }
    }
    setListening(false);
    setInterimText('');
    setStatusMessage((prev) => (prev ? 'Dictation stopped.' : ''));
  }, []);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore cleanup errors
        }
      }
    };
  }, []);

  const toggle = useCallback(() => {
    setErrorMessage('');

    if (listening) {
      stop();
      return;
    }

    const SpeechRecognition = getSpeechRecognitionConstructor();
    if (!SpeechRecognition) {
      setErrorMessage(
        'Voice dictation is not supported in this browser. Typed writing and saving work normally.'
      );
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = 'en-US';
      recognition.continuous = true;
      recognition.interimResults = true;

      recognition.onstart = () => {
        setListening(true);
        setStatusMessage('Listening (English US)... Speak to add text to your entry.');
      };

      recognition.onresult = (event) => {
        let finalChunk = '';
        let interimChunk = '';

        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const transcript = result[0]?.transcript || '';
          if (result.isFinal) {
            finalChunk += transcript;
          } else {
            interimChunk += transcript;
          }
        }

        setInterimText(interimChunk.trim());
        if (finalChunk.trim()) {
          onAppendRef.current(finalChunk.trim());
        }
      };

      recognition.onerror = (event) => {
        setErrorMessage(mapSpeechError(event?.error));
        setListening(false);
        setInterimText('');
        recognitionRef.current = null;
      };

      recognition.onend = () => {
        setListening(false);
        setInterimText('');
        recognitionRef.current = null;
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setErrorMessage(
        'Unable to start voice dictation. Please check microphone permissions or continue typing.'
      );
      setListening(false);
      recognitionRef.current = null;
    }
  }, [listening, stop]);

  return {
    supported,
    listening,
    interimText,
    statusMessage,
    errorMessage,
    toggle,
    stop,
  };
}
