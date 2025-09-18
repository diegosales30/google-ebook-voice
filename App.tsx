import React, { useState, useRef, useCallback } from 'react';
import { Book } from './types';
import { ReaderView } from './components/ReaderView';
import { useBookStorage } from './hooks/useBookStorage';
import { InstagramIcon, PlusIcon } from './constants';
import * as pdfjsLib from 'pdfjs-dist';

// Configure the PDF.js worker source from a CDN
// This is necessary for the library to work correctly in a web worker
// @ts-ignore - pdfjsLib types might not be perfectly aligned with module import
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.4.168/pdf.worker.min.mjs`;


// --- Helper function to parse plain text files ---
const parseTextFile = async (file: File): Promise<Book> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (event) => {
            const text = event.target?.result as string;
            if (text) {
                const words = text.split(/\s+/);
                const wordsPerPage = 300; // Average words on a paperback page
                const pages: string[] = [];
                for (let i = 0; i < words.length; i += wordsPerPage) {
                    pages.push(words.slice(i, i + wordsPerPage).join(' '));
                }
                const newBook: Book = {
                    id: `${file.name}-${Date.now()}`,
                    title: file.name.replace(/\.[^/.]+$/, ""),
                    content: pages,
                    coverImage: `https://picsum.photos/seed/${encodeURIComponent(file.name)}/300/450`,
                };
                resolve(newBook);
            } else {
                reject(new Error("File could not be read."));
            }
        };
        reader.onerror = (error) => reject(error);
        reader.readAsText(file);
    });
};

// --- Helper function to parse PDF files ---
const parsePdfFile = async (file: File): Promise<Book> => {
    const arrayBuffer = await file.arrayBuffer();
    // @ts-ignore
    const pdf = await pdfjsLib.getDocument(arrayBuffer).promise;
    const numPages = pdf.numPages;
    const content: string[] = [];

    for (let i = 1; i <= numPages; i++) {
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();
        const pageText = textContent.items.map((item: any) => ('str' in item ? item.str : '')).join(' ');
        content.push(pageText.trim());
    }

    const newBook: Book = {
        id: `${file.name}-${Date.now()}`,
        title: file.name.replace(/\.[^/.]+$/, ""),
        content: content.filter(pageText => pageText.length > 0), // remove empty pages
        coverImage: `https://picsum.photos/seed/${encodeURIComponent(file.name)}/300/450`,
    };
    return newBook;
};


// --- Sub-components defined outside the main component to prevent re-renders ---

const Header: React.FC = () => (
    <header className="bg-white/80 backdrop-blur-sm sticky top-0 z-10 shadow-sm">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center space-x-3">
            <svg className="w-8 h-8" viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
                <path fill="#4285F4" d="M16 4.571l-10 4.545v9.803c0 5.174 4.269 9.873 10 11.081 5.731-1.208 10-5.907 10-11.081v-9.803l-10-4.545z"/>
                <path fill="#FFFFFF" d="M16 11c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-2.21 0-4-1.79-4-4s1.79-4 4-4 4 1.79 4 4-1.79 4-4 4zm-1 2h2v3h-2v-3z"/>
            </svg>
            <div>
                <h1 className="text-xl font-medium text-gray-800">Google Ebook Voice</h1>
                <p className="text-sm text-gray-500">Your personal AI-powered audiobook reader.</p>
            </div>
        </div>
    </header>
);

const Footer: React.FC = () => (
    <footer className="bg-gray-50 border-t border-gray-200 py-3 mt-auto">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center text-sm text-gray-500">
            <a href="https://www.instagram.com/felip.64bits/" target="_blank" rel="noopener noreferrer" className="inline-flex items-center space-x-2 hover:text-gray-800 transition-colors">
                <span>Developed by</span>
                <InstagramIcon className="w-4 h-4" />
                <span>@felip.64bits</span>
            </a>
        </div>
    </footer>
);

interface BookCoverProps {
    book: Book;
    onClick: () => void;
}
const BookCover: React.FC<BookCoverProps> = ({ book, onClick }) => (
    <button onClick={onClick} className="group focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 rounded-lg">
        <div className="w-full aspect-[2/3] bg-gray-200 rounded-lg overflow-hidden shadow-md group-hover:shadow-xl transition-shadow">
            <img src={book.coverImage} alt={book.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
        </div>
        <h3 className="mt-2 text-sm font-medium text-gray-700 truncate">{book.title}</h3>
    </button>
);


// --- Main App Component ---

function App() {
    const [books, addBook] = useBookStorage();
    const [selectedBook, setSelectedBook] = useState<Book | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isParsing, setIsParsing] = useState(false);

    const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            setIsParsing(true);
            try {
                let newBook: Book | null = null;
                if (file.type === "text/plain") {
                    newBook = await parseTextFile(file);
                } else if (file.type === "application/pdf") {
                    newBook = await parsePdfFile(file);
                } else {
                    alert("Sorry, only .txt and .pdf files are supported.\n(EPUB parsing requires complex libraries and is not yet implemented)");
                }

                if (newBook) {
                    addBook(newBook);
                }
            } catch (error) {
                console.error("Failed to parse file:", error);
                alert("Could not read or process the selected file. It might be corrupted or in an unsupported format.");
            } finally {
                setIsParsing(false);
                 // Reset file input to allow uploading the same file again
                if(fileInputRef.current) {
                    fileInputRef.current.value = "";
                }
            }
        }
    };

    const handleUploadClick = () => {
        fileInputRef.current?.click();
    };

    const openBook = useCallback((book: Book) => {
        setSelectedBook(book);
    }, []);

    const closeBook = useCallback(() => {
        setSelectedBook(null);
    }, []);

    if (selectedBook) {
        return <ReaderView book={selectedBook} onClose={closeBook} />;
    }

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col">
            <Header />
            <main className="flex-grow w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {books.length > 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-x-4 gap-y-8">
                        {books.map(book => (
                            <BookCover key={book.id} book={book} onClick={() => openBook(book)} />
                        ))}
                    </div>
                ) : (
                    <div className="text-center py-20">
                        <h2 className="text-xl font-medium text-gray-700">Your library is empty</h2>
                        <p className="mt-2 text-gray-500">Click the '+' button to add your first book.</p>
                    </div>
                )}
            </main>
            <Footer />

            {/* Floating Action Button for Upload */}
            <div className="fixed bottom-8 right-8">
                <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileUpload}
                    className="hidden"
                    accept=".txt,.pdf" // Allow PDF and TXT files
                />
                <button
                    onClick={handleUploadClick}
                    className="w-14 h-14 bg-white rounded-2xl shadow-lg hover:shadow-xl transition-all duration-300 flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                    aria-label="Add new book"
                    disabled={isParsing}
                >
                    {isParsing ? (
                        <div className="w-8 h-8 border-4 border-gray-200 border-t-blue-500 rounded-full animate-spin"></div>
                    ) : (
                        <PlusIcon className="w-8 h-8" />
                    )}
                </button>
            </div>
        </div>
    );
}

export default App;