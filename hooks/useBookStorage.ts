
import { useState, useEffect, useCallback } from 'react';
import { Book } from '../types';

const STORAGE_KEY = 'google-ebook-voice-library';

export const useBookStorage = (): [Book[], (book: Book) => void] => {
  const [books, setBooks] = useState<Book[]>(() => {
    try {
      const storedBooks = window.localStorage.getItem(STORAGE_KEY);
      return storedBooks ? JSON.parse(storedBooks) : [];
    } catch (error) {
      console.error("Error reading books from localStorage", error);
      return [];
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(books));
    } catch (error) {
      console.error("Error saving books to localStorage", error);
    }
  }, [books]);

  const addBook = useCallback((book: Book) => {
    setBooks(prevBooks => {
      // Avoid adding duplicates
      if (prevBooks.some(b => b.id === book.id)) {
        return prevBooks;
      }
      return [...prevBooks, book];
    });
  }, []);

  return [books, addBook];
};
