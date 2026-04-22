import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Clock, CheckCircle2, XCircle, AlertCircle, ChevronRight, ChevronLeft, Flag, Bookmark } from 'lucide-react';
import { QuizQuestion, QuizQuestionWithAnswer } from '../types';
import { collection, addDoc, deleteDoc, query, where, getDocs, serverTimestamp, doc } from 'firebase/firestore';
import { auth, db } from '../firebase';

interface QuizInterfaceProps {
  questions: QuizQuestion[];
  timeLimit: number; // in minutes
  negativeMark: number;
  subject?: string;
  topic?: string;
  onFinish: (results: QuizQuestionWithAnswer[], timeSpent: number, score: number, correctCount: number, incorrectCount: number, skippedCount: number) => void;
  onCancel: () => void;
}

export default function QuizInterface({ questions, timeLimit, negativeMark, subject, topic, onFinish, onCancel }: QuizInterfaceProps) {
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number | null>>({});
  const [timeLeft, setTimeLeft] = useState(timeLimit * 60);
  const [isFinished, setIsFinished] = useState(false);
  const [bookmarkedQuestions, setBookmarkedQuestions] = useState<Record<string, boolean>>({});
  const [isBookmarking, setIsBookmarking] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const fetchBookmarks = async () => {
      if (!auth.currentUser) return;
      try {
        const q = query(
          collection(db, 'bookmarks'),
          where('userId', '==', auth.currentUser.uid)
        );
        const snapshot = await getDocs(q);
        const bookmarksMap: Record<string, boolean> = {};
        snapshot.docs.forEach(docSnapshot => {
          bookmarksMap[docSnapshot.data().questionId] = true;
        });
        setBookmarkedQuestions(bookmarksMap);
      } catch (error) {
        console.error("Error fetching bookmarks:", error);
      }
    };
    fetchBookmarks();
  }, []);

  const toggleBookmark = async (question: QuizQuestion) => {
    if (!auth.currentUser) return;
    
    setIsBookmarking(prev => ({ ...prev, [question.id]: true }));
    
    try {
      const isBookmarked = bookmarkedQuestions[question.id];
      
      if (isBookmarked) {
        // Remove bookmark
        const q = query(
          collection(db, 'bookmarks'),
          where('userId', '==', auth.currentUser.uid),
          where('questionId', '==', question.id)
        );
        const snapshot = await getDocs(q);
        snapshot.docs.forEach(async (docSnapshot) => {
          await deleteDoc(doc(db, 'bookmarks', docSnapshot.id));
        });
        setBookmarkedQuestions(prev => ({ ...prev, [question.id]: false }));
      } else {
        // Add bookmark
        await addDoc(collection(db, 'bookmarks'), {
          userId: auth.currentUser.uid,
          questionId: question.id,
          question: question.question,
          options: question.options,
          correctAnswer: question.correctAnswer,
          explanation: question.explanation,
          subject: subject || 'সাধারণ',
          topic: topic || 'Unknown',
          createdAt: serverTimestamp()
        });
        setBookmarkedQuestions(prev => ({ ...prev, [question.id]: true }));
      }
    } catch (error) {
      console.error("Error toggling bookmark:", error);
    } finally {
      setIsBookmarking(prev => ({ ...prev, [question.id]: false }));
    }
  };

  useEffect(() => {
    if (timeLeft <= 0 && !isFinished) {
      handleFinish();
      return;
    }

    const timer = setInterval(() => {
      setTimeLeft((prev) => prev - 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [timeLeft, isFinished]);

  const handleAnswer = (optionIndex: number) => {
    setAnswers((prev) => ({
      ...prev,
      [questions[currentQuestionIndex].id]: optionIndex
    }));

    // Auto-advance to next question after a short delay
    if (currentQuestionIndex < questions.length - 1) {
      setTimeout(() => {
        setCurrentQuestionIndex((prev) => Math.min(prev + 1, questions.length - 1));
      }, 300);
    }
  };

  const handleNext = () => {
    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex((prev) => prev + 1);
    }
  };

  const handlePrev = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex((prev) => prev - 1);
    }
  };

  const handleFinish = () => {
    setIsFinished(true);
    const timeSpent = timeLimit * 60 - timeLeft;
    
    let correctCount = 0;
    let incorrectCount = 0;
    let skippedCount = 0;

    const results: QuizQuestionWithAnswer[] = questions.map(q => {
      const userAnswer = answers[q.id] !== undefined ? answers[q.id] : null;
      if (userAnswer === null) {
        skippedCount++;
      } else if (userAnswer === q.correctAnswer) {
        correctCount++;
      } else {
        incorrectCount++;
      }
      return {
        ...q,
        userAnswer
      };
    });

    const score = correctCount - (incorrectCount * negativeMark);

    onFinish(results, timeSpent, score, correctCount, incorrectCount, skippedCount);
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const currentQuestion = questions[currentQuestionIndex];
  const progress = ((currentQuestionIndex + 1) / questions.length) * 100;

  return (
    <div className="relative w-full max-w-3xl mx-auto bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col min-h-[600px]">
      {/* Header */}
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-900/50">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300 font-medium">
            <span className="bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-400 px-3 py-1 rounded-full text-sm">
              প্রশ্ন {currentQuestionIndex + 1} / {questions.length}
            </span>
          </div>
        </div>
        <div className={`flex items-center gap-2 font-mono text-lg font-bold px-4 py-1.5 rounded-full ${timeLeft < 60 ? 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400 animate-pulse' : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}`}>
          <Clock className="w-5 h-5" />
          {formatTime(timeLeft)}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800">
        <motion.div 
          className="h-full bg-indigo-500"
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.3 }}
        />
      </div>

      {/* Question Navigation Grid */}
      <div className="px-4 py-3 bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800 overflow-x-auto whitespace-nowrap scrollbar-hide">
        <div className="flex gap-2 min-w-max">
          {questions.map((q, idx) => {
            const isAnswered = answers[q.id] !== undefined;
            const isCurrent = idx === currentQuestionIndex;
            return (
              <button
                key={q.id}
                onClick={() => setCurrentQuestionIndex(idx)}
                className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-all ${
                  isCurrent
                    ? 'bg-indigo-600 text-white ring-2 ring-indigo-600 ring-offset-2 dark:ring-offset-slate-900'
                    : isAnswered
                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                    : 'bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>
      </div>

      {/* Question Area */}
      <div className="flex-1 p-6 md:p-8 overflow-y-auto pb-24">
        <div className="flex items-start justify-between gap-4 mb-8">
          <h2 className="text-xl md:text-2xl font-semibold text-slate-900 dark:text-white leading-relaxed">
            {currentQuestion.question}
          </h2>
          <button
            onClick={() => toggleBookmark(currentQuestion)}
            disabled={isBookmarking[currentQuestion.id]}
            className={`p-2 rounded-full transition-colors shrink-0 ${
              bookmarkedQuestions[currentQuestion.id]
                ? 'bg-indigo-100 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400'
                : 'bg-slate-100 text-slate-400 hover:text-indigo-500 dark:bg-slate-800 dark:text-slate-500 dark:hover:text-indigo-400'
            }`}
            title={bookmarkedQuestions[currentQuestion.id] ? "বুকমার্ক সরান" : "বুকমার্ক করুন"}
          >
            <Bookmark className={`w-6 h-6 ${bookmarkedQuestions[currentQuestion.id] ? 'fill-current' : ''}`} />
          </button>
        </div>

        <div className="space-y-3">
          {currentQuestion.options.map((option, index) => {
            const isSelected = answers[currentQuestion.id] === index;
            return (
              <button
                key={index}
                onClick={() => handleAnswer(index)}
                className={`w-full text-left p-4 rounded-xl border-2 transition-all flex items-center gap-4 ${
                  isSelected 
                    ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-300' 
                    : 'border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 ${
                  isSelected ? 'border-indigo-500 bg-indigo-500' : 'border-slate-300 dark:border-slate-600'
                }`}>
                  {isSelected && <div className="w-2 h-2 bg-white rounded-full" />}
                </div>
                <span className="text-lg">{option}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Floating Footer Navigation */}
      <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md flex items-center justify-between z-10 shadow-[0_-10px_40px_-15px_rgba(0,0,0,0.1)] dark:shadow-[0_-10px_40px_-15px_rgba(0,0,0,0.5)]">
        <div className="flex items-center gap-2">
          <button
            onClick={handlePrev}
            disabled={currentQuestionIndex === 0}
            className="px-4 py-2.5 flex items-center gap-2 text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium"
          >
            <ChevronLeft className="w-5 h-5" />
            <span className="hidden sm:inline">পূর্ববর্তী</span>
          </button>
          
          <button
            onClick={onCancel}
            className="px-4 py-2.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl transition-colors font-medium hidden sm:block"
          >
            বাতিল করুন
          </button>
        </div>

        <div className="flex items-center gap-3">
          {currentQuestionIndex < questions.length - 1 && answers[currentQuestion.id] === undefined && (
            <button
              onClick={handleNext}
              className="px-4 py-2.5 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors font-medium"
            >
              এড়িয়ে যান
            </button>
          )}
          
          {currentQuestionIndex === questions.length - 1 ? (
            <button
              onClick={handleFinish}
              className="px-6 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white rounded-xl transition-all font-medium flex items-center gap-2 shadow-lg shadow-indigo-500/30 hover:shadow-indigo-500/50 hover:scale-105 active:scale-95"
            >
              <CheckCircle2 className="w-5 h-5" />
              শেষ করুন
            </button>
          ) : (
            <button
              onClick={handleNext}
              className="px-6 py-2.5 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white rounded-xl transition-all font-medium flex items-center gap-2 shadow-lg shadow-indigo-500/30 hover:shadow-indigo-500/50 hover:scale-105 active:scale-95"
            >
              পরবর্তী
              <ChevronRight className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
