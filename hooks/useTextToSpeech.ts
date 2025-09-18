
import { useState, useEffect, useCallback, useRef } from 'react';

interface TTSControls {
  play: (pages: string[], startPage: number, voice: SpeechSynthesisVoice) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  isPlaying: boolean;
  isPaused: boolean;
  isLoading: boolean;
  currentPage: number;
  highlightedWordIndex: number;
  getAvailableVoices: () => SpeechSynthesisVoice[];
}

export const useTextToSpeech = (onPageTurn: (newPage: number) => void): TTSControls => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isLoading, setIsLoading] = useState(false); // Can be used for voice loading state in future
  const [currentPage, setCurrentPage] = useState(0);
  const [highlightedWordIndex, setHighlightedWordIndex] = useState(-1);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);

  const pageQueueRef = useRef<string[]>([]);
  const voiceRef = useRef<SpeechSynthesisVoice | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const isPlayingRef = useRef(isPlaying);
  
  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  // Load available voices from the browser
  useEffect(() => {
    const loadVoices = () => {
      const voices = window.speechSynthesis.getVoices();
      if (voices.length > 0) {
        setAvailableVoices(voices.filter(v => v.lang.startsWith('en') || v.lang.startsWith('pt')));
      }
    };

    window.speechSynthesis.onvoiceschanged = loadVoices;
    loadVoices(); // Initial load

    return () => {
      window.speechSynthesis.onvoiceschanged = null;
      stop(); // Cleanup on unmount
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const getAvailableVoices = useCallback(() => {
    return availableVoices;
  }, [availableVoices]);

  const speakPage = useCallback((pageIndex: number) => {
    if (pageIndex >= pageQueueRef.current.length || !voiceRef.current) {
      setIsPlaying(false);
      return;
    }

    // A safety mechanism to prevent stuck states
    window.speechSynthesis.cancel(); 

    setCurrentPage(pageIndex);
    setHighlightedWordIndex(-1);

    const text = pageQueueRef.current[pageIndex];
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voiceRef.current;
    utterance.lang = voiceRef.current.lang;
    
    let wordIndex = 0;
    const words = text.split(/\s+/);

    utterance.onboundary = (event) => {
        if (event.name === 'word') {
             // Find the word index based on character index
            let charIndex = event.charIndex;
            let cumulativeLength = 0;
            let foundWordIndex = -1;
            
            for (let i = 0; i < words.length; i++) {
                if (charIndex >= cumulativeLength && charIndex < cumulativeLength + words[i].length) {
                    foundWordIndex = i;
                    break;
                }
                cumulativeLength += words[i].length + 1; // +1 for the space
            }
            if(foundWordIndex !== -1) {
                setHighlightedWordIndex(foundWordIndex);
            }
        }
    };

    utterance.onend = () => {
      if (isPlayingRef.current) {
        const nextPage = pageIndex + 1;
        if (nextPage < pageQueueRef.current.length) {
            onPageTurn(nextPage);
            speakPage(nextPage);
        } else {
            setIsPlaying(false); // End of book
        }
      }
    };

    utterance.onerror = (event) => {
      console.error('SpeechSynthesisUtterance Error', event.error);
      setIsPlaying(false);
    };

    utteranceRef.current = utterance;
    window.speechSynthesis.speak(utterance);
    
  }, [onPageTurn]);

  const play = useCallback((pages: string[], startPage: number, voice: SpeechSynthesisVoice) => {
    if (isPlayingRef.current) return;
    
    // Resume audio context on user gesture if it's suspended.
    const resumeContext = async () => {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }
    };
    resumeContext();

    pageQueueRef.current = pages;
    voiceRef.current = voice;
    
    setIsPlaying(true);
    setIsPaused(false);
    speakPage(startPage);
  }, [speakPage]);

  const pause = useCallback(() => {
    if (isPlayingRef.current && !isPaused) {
      window.speechSynthesis.pause();
      setIsPaused(true);
    }
  }, [isPaused]);

  const resume = useCallback(() => {
    if (isPlayingRef.current && isPaused) {
      window.speechSynthesis.resume();
      setIsPaused(false);
    }
  }, [isPaused]);
  
  const stop = useCallback(() => {
    window.speechSynthesis.cancel();
    setIsPlaying(false);
    setIsPaused(false);
    setHighlightedWordIndex(-1);
    utteranceRef.current = null;
  }, []);
  
  return { 
      play, 
      pause, 
      resume,
      stop,
      isPlaying,
      isPaused,
      isLoading,
      currentPage,
      highlightedWordIndex,
      getAvailableVoices
  };
};
