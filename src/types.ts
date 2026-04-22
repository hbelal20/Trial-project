export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctAnswer: number; // index of the correct option
  explanation: string;
}

export interface QuizResult {
  id?: string;
  userId: string;
  noteId: string;
  noteTitle: string;
  toolType?: string;
  subject?: string;
  topic?: string;
  questions: QuizQuestionWithAnswer[];
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  skippedCount: number;
  negativeMark: number;
  score: number;
  timeSpent: number;
  timeLimit: number;
  createdAt: any;
}

export interface QuizQuestionWithAnswer extends QuizQuestion {
  userAnswer: number | null; // index of the user's answer, null if skipped
  detailedExplanation?: string;
}

export interface Bookmark {
  id?: string;
  userId: string;
  questionId: string;
  question: string;
  options: string[];
  correctAnswer: number;
  explanation: string;
  subject?: string;
  topic?: string;
  createdAt: any;
}
