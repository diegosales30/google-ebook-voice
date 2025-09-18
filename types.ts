
export interface Book {
  id: string;
  title: string;
  content: string[]; // Array of strings, each string is a page
  coverImage: string; // URL to a cover image
}

// FIX: Added WordTiming interface to resolve import error in services/ttsService.ts
export interface WordTiming {
  word: string;
  startTime: number;
  endTime: number;
}
