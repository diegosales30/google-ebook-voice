
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Book } from '../types';
import { useTextToSpeech } from '../hooks/useTextToSpeech';
import { PlayIcon, PauseIcon, BackIcon, ChevronLeftIcon, ChevronRightIcon } from '../constants';

interface ReaderViewProps {
  book: Book;
  onClose: () => void;
}

// Sub-component for voice selection modal
const VoiceSelectionModal: React.FC<{
    voices: SpeechSynthesisVoice[];
    onSelect: (voice: SpeechSynthesisVoice) => void;
    onCancel: () => void;
}> = ({ voices, onSelect, onCancel }) => (
    <div className="absolute inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50">
        <div className="bg-white rounded-lg shadow-2xl p-6 w-full max-w-md m-4">
            <h2 className="text-2xl font-bold text-gray-800 mb-2">Choose a Narrator</h2>
            <p className="text-gray-600 mb-4">Select an available voice from your device to read the book aloud.</p>
            <div className="max-h-60 overflow-y-auto border rounded-md">
                {voices.length > 0 ? voices.map(voice => (
                    <button
                        key={`${voice.name}-${voice.lang}`}
                        onClick={() => onSelect(voice)}
                        className="w-full text-left p-3 hover:bg-gray-100 transition-colors duration-150 border-b last:border-b-0"
                    >
                        <span className="font-medium text-gray-700">{voice.name}</span>
                        <p className="text-sm text-gray-500">{voice.lang} - {voice.default ? 'Default' : 'Standard'}</p>
                    </button>
                )) : (
                    <p className="p-4 text-center text-gray-500">No voices available on this browser.</p>
                )}
            </div>
            <button
                onClick={onCancel}
                className="mt-4 w-full text-center p-2 rounded-md text-gray-600 hover:bg-gray-200 transition-colors"
            >
                Read Manually
            </button>
        </div>
    </div>
);


export const ReaderView: React.FC<ReaderViewProps> = ({ book, onClose }) => {
    const [currentPage, setCurrentPage] = useState(0);
    const [showControls, setShowControls] = useState(true);
    const [isChoosingVoice, setIsChoosingVoice] = useState(false);
    const controlsTimeoutRef = useRef<number | null>(null);

    const handlePageTurn = useCallback((newPage: number) => {
      if (newPage >= 0 && newPage < book.content.length) {
          setCurrentPage(newPage);
      }
    }, [book.content.length]);

    const { play, pause, resume, stop, isPlaying, isPaused, isLoading, currentPage: readingPage, highlightedWordIndex, getAvailableVoices } = useTextToSpeech(handlePageTurn);

    useEffect(() => {
        if(isPlaying) {
            setCurrentPage(readingPage);
        }
    }, [readingPage, isPlaying]);

    const hideControls = () => {
        if (controlsTimeoutRef.current) {
            clearTimeout(controlsTimeoutRef.current);
        }
        controlsTimeoutRef.current = window.setTimeout(() => setShowControls(false), 3000);
    };

    useEffect(() => {
        hideControls();
        return () => {
            if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
            stop(); // Stop speaking when component unmounts
        };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleInteraction = () => {
        setShowControls(true);
        hideControls();
    };

    const handlePlayPause = () => {
        if (isPlaying) {
            isPaused ? resume() : pause();
        } else {
            setIsChoosingVoice(true);
        }
    };
    
    const handleVoiceSelected = (voice: SpeechSynthesisVoice) => {
        setIsChoosingVoice(false);
        play(book.content, currentPage, voice);
    };

    const handleManualRead = () => {
        setIsChoosingVoice(false);
        stop();
    };
    
    const turnPage = (direction: 'next' | 'prev') => {
        if (isPlaying) stop();
        const newPage = direction === 'next' ? currentPage + 1 : currentPage - 1;
        handlePageTurn(newPage);
    }
    
    const pageContent = useMemo(() => {
        const text = book.content[currentPage] || '';
        if (isPaused || !isPlaying || currentPage !== readingPage) {
            return <span>{text}</span>;
        }

        const words = text.split(/\s+/);
        return words.map((word, index) => (
            <span key={index} className={index === highlightedWordIndex ? 'bg-yellow-200 rounded' : 'bg-transparent'}>
                {word}{' '}
            </span>
        ));
    }, [book.content, currentPage, isPlaying, isPaused, readingPage, highlightedWordIndex]);

    return (
        <div className="fixed inset-0 bg-gray-100 flex flex-col z-20" onClick={handleInteraction}>
            {isChoosingVoice && (
                <VoiceSelectionModal
                    voices={getAvailableVoices()}
                    onSelect={handleVoiceSelected}
                    onCancel={handleManualRead}
                />
            )}
            
            {/* Header Controls */}
            <header className={`absolute top-0 left-0 right-0 p-3 bg-white/80 backdrop-blur-sm transition-opacity duration-300 ${showControls ? 'opacity-100' : 'opacity-0'}`}>
                <div className="flex items-center justify-between max-w-4xl mx-auto">
                    <button onClick={onClose} className="text-gray-700 hover:bg-gray-200 rounded-full p-2">
                        <BackIcon className="w-6 h-6" />
                    </button>
                    <div className="text-center truncate">
                        <h1 className="font-medium text-gray-800">{book.title}</h1>
                        <p className="text-sm text-gray-500">Page {currentPage + 1} of {book.content.length}</p>
                    </div>
                    <button onClick={handlePlayPause} className="text-gray-700 hover:bg-gray-200 rounded-full p-2 relative" disabled={isLoading}>
                        {isLoading ? (
                             <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                        ) : isPlaying && !isPaused ? (
                            <PauseIcon className="w-6 h-6" />
                        ) : (
                            <PlayIcon className="w-6 h-6" />
                        )}
                    </button>
                </div>
            </header>

            {/* Book Content */}
            <main className="flex-grow flex items-center justify-center p-4 md:p-8 pt-20">
                 <div className="relative w-full h-full max-w-4xl bg-white shadow-lg rounded-md flex items-center justify-center p-6 md:p-12">
                     <p className="text-lg md:text-xl leading-relaxed text-gray-800 select-none whitespace-pre-wrap transition-colors duration-150">
                        {pageContent}
                    </p>
                 </div>
            </main>

            {/* Navigation Overlays */}
            <div className={`absolute left-0 top-1/2 -translate-y-1/2 transition-opacity duration-300 ${showControls ? 'opacity-100' : 'opacity-0'}`}>
                <button 
                    onClick={() => turnPage('prev')} 
                    disabled={currentPage === 0}
                    className="m-4 p-3 bg-white/80 rounded-full shadow-md disabled:opacity-30 disabled:cursor-not-allowed">
                    <ChevronLeftIcon className="w-8 h-8 text-gray-700" />
                </button>
            </div>
            <div className={`absolute right-0 top-1/2 -translate-y-1/2 transition-opacity duration-300 ${showControls ? 'opacity-100' : 'opacity-0'}`}>
                <button 
                    onClick={() => turnPage('next')} 
                    disabled={currentPage >= book.content.length - 1}
                    className="m-4 p-3 bg-white/80 rounded-full shadow-md disabled:opacity-30 disabled:cursor-not-allowed">
                    <ChevronRightIcon className="w-8 h-8 text-gray-700" />
                </button>
            </div>
        </div>
    );
};
