import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Check, X, Info, ArrowLeft, Calendar, Bot, Loader2, ChevronDown, ChevronUp, Bookmark, RefreshCw, FileText, Copy } from 'lucide-react';
import { QuizResult, QuizQuestionWithAnswer, QuizQuestion } from '../types';
import { doc, updateDoc, collection, addDoc, deleteDoc, query, where, getDocs, serverTimestamp } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { generateDetailedExplanation } from '../services/geminiService';
import { fixNumberingFormat } from '../utils/formatUtils';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface QuizResultsProps {
  result: QuizResult;
  onRetake: () => void;
  onBackToNote: () => void;
}

export default function QuizResults({ result, onRetake, onBackToNote }: QuizResultsProps) {
  const [filter, setFilter] = useState<'all' | 'correct' | 'incorrect' | 'skipped'>('all');
  const [localQuestions, setLocalQuestions] = useState<QuizQuestionWithAnswer[]>(result.questions);
  const [loadingExplanation, setLoadingExplanation] = useState<Record<string, boolean>>({});
  const [expandedExplanation, setExpandedExplanation] = useState<Record<string, boolean>>({});
  const [bookmarkedQuestions, setBookmarkedQuestions] = useState<Record<string, boolean>>({});
  const [isBookmarking, setIsBookmarking] = useState<Record<string, boolean>>({});
  const [showCopyModal, setShowCopyModal] = useState(false);

  // Fetch bookmarks on mount
  useState(() => {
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
  });

  const toggleBookmark = async (question: QuizQuestionWithAnswer) => {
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
          subject: result.subject || 'সাধারণ',
          topic: result.topic || 'Unknown',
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

  const filteredQuestions = localQuestions.filter(q => {
    if (filter === 'all') return true;
    if (filter === 'correct') return q.userAnswer === q.correctAnswer;
    if (filter === 'incorrect') return q.userAnswer !== null && q.userAnswer !== q.correctAnswer;
    if (filter === 'skipped') return q.userAnswer === null;
    return true;
  });

  const percentage = (result.score / result.totalQuestions) * 100;
  
  const toBengaliNumber = (num: number) => {
    const bengaliDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
    return num.toString().split('').map(digit => bengaliDigits[parseInt(digit)]).join('');
  };

  const getBengaliOption = (index: number) => {
    const options = ['ক', 'খ', 'গ', 'ঘ', 'ঙ', 'চ'];
    return options[index] || options[0];
  };

  const copyRichText = async (html: string, plain: string) => {
    try {
      const clipboardItem = new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([plain], { type: 'text/plain' })
      });
      await navigator.clipboard.write([clipboardItem]);
      alert('কপি করা হয়েছে!');
    } catch (err) {
      // Fallback for browsers that don't support ClipboardItem
      navigator.clipboard.writeText(plain);
      alert('কপি করা হয়েছে! (Plain text fallback)');
    }
  };

  const formatExplanationForHtml = (text: string) => {
    return text.replace(/\n/g, '<br/>');
  };

  const handleCopyOptionA = async () => {
    let plainText = '';
    let htmlText = '<div style="font-family: \'Noto Serif Bengali\', serif; color: #000; background-color: #fff; padding: 10px;">';
    
    // Questions and Options
    result.questions.forEach((q, i) => {
      const qNum = toBengaliNumber(i + 1);
      plainText += `${qNum}। ${q.question}\n\n`;
      htmlText += `<p style="margin: 0 0 12px 0; line-height: 1.5; color: #000;"><strong>${qNum}। ${q.question}</strong></p>`;
      
      q.options.forEach((opt, j) => {
        const optLetter = getBengaliOption(j);
        plainText += `${optLetter}) ${opt}\n`;
        htmlText += `<p style="margin: 0; line-height: 1.5; color: #000;">${optLetter}) ${opt}</p>`;
      });
      plainText += '\n';
      htmlText += '<div style="margin-bottom: 24px;"></div>';
    });

    // Answer Key at the bottom
    plainText += 'উত্তরমালা:\n\n';
    htmlText += '<h3 style="margin: 24px 0 12px 0; font-weight: bold; color: #000;">উত্তরমালা:</h3>';
    
    result.questions.forEach((q, i) => {
      const qNum = toBengaliNumber(i + 1);
      const correctOptLetter = getBengaliOption(q.correctAnswer);
      const correctOptText = q.options[q.correctAnswer];
      
      plainText += `${qNum}। ${correctOptLetter} - ${correctOptText}\n`;
      htmlText += `<p style="margin: 0; line-height: 1.5; color: #2e7d32;"><strong>${qNum}। ${correctOptLetter} - ${correctOptText}</strong></p>`;
    });

    htmlText += '</div>';
    await copyRichText(htmlText, plainText);
  };

  const handleCopyOptionB = async () => {
    let plainText = '';
    let htmlText = '<div style="font-family: \'Noto Serif Bengali\', serif; color: #000; background-color: #fff; padding: 10px;">';
    
    result.questions.forEach((q, i) => {
      const qNum = toBengaliNumber(i + 1);
      plainText += `${qNum}। ${q.question}\n\n`;
      htmlText += `<p style="margin: 0 0 12px 0; line-height: 1.5; color: #000;"><strong>${qNum}। ${q.question}</strong></p>`;
      
      q.options.forEach((opt, j) => {
        const optLetter = getBengaliOption(j);
        if (q.correctAnswer === j) {
          plainText += `✅ ${optLetter}) ${opt}\n`;
          htmlText += `<p style="margin: 0; line-height: 1.5; color: #2e7d32;"><strong>✅ ${optLetter}) ${opt}</strong></p>`;
        } else {
          plainText += `${optLetter}) ${opt}\n`;
          htmlText += `<p style="margin: 0; line-height: 1.5; color: #000;">${optLetter}) ${opt}</p>`;
        }
      });
      
      const passageExplanation = q.explanation.replace(/\n+/g, ' ').trim();
      plainText += `\n💡 ব্যাখ্যাঃ ${passageExplanation}\n\n\n`;
      htmlText += `<p style="margin: 12px 0 32px 0; line-height: 1.5; color: #000;">💡 <strong>ব্যাখ্যাঃ</strong> ${passageExplanation}</p>`;
    });
    
    htmlText += '</div>';
    await copyRichText(htmlText, plainText);
  };

  const handleCopyOptionC = async () => {
    let plainText = '';
    let htmlText = '<div style="font-family: \'Noto Serif Bengali\', serif; color: #000; background-color: #fff; padding: 10px;">';
    
    result.questions.forEach((q, i) => {
      const qNum = toBengaliNumber(i + 1);
      const skippedText = q.userAnswer === null ? ' (উত্তর দেননি)' : '';
      
      plainText += `${qNum}। ${q.question}${skippedText}\n\n`;
      htmlText += `<p style="margin: 0 0 12px 0; line-height: 1.5; color: #000;"><strong>${qNum}। ${q.question}${skippedText}</strong></p>`;
      
      q.options.forEach((opt, j) => {
        const optLetter = getBengaliOption(j);
        const isUserChoice = q.userAnswer === j;
        const isCorrectChoice = q.correctAnswer === j;
        
        if (isCorrectChoice) {
          plainText += `✅ ${optLetter}) ${opt}\n`;
          htmlText += `<p style="margin: 0; line-height: 1.5; color: #2e7d32;"><strong>✅ ${optLetter}) ${opt}</strong></p>`;
        } else if (isUserChoice) {
          plainText += `❌ ${optLetter}) ${opt}\n`;
          htmlText += `<p style="margin: 0; line-height: 1.5; color: #d32f2f;">❌ ${optLetter}) ${opt}</p>`;
        } else {
          plainText += `${optLetter}) ${opt}\n`;
          htmlText += `<p style="margin: 0; line-height: 1.5; color: #000;">${optLetter}) ${opt}</p>`;
        }
      });
      
      const passageExplanation = q.explanation.replace(/\n+/g, ' ').trim();
      plainText += `\n💡 ব্যাখ্যাঃ ${passageExplanation}\n\n\n`;
      htmlText += `<p style="margin: 12px 0 32px 0; line-height: 1.5; color: #000;">💡 <strong>ব্যাখ্যাঃ</strong> ${passageExplanation}</p>`;
    });
    
    htmlText += '</div>';
    await copyRichText(htmlText, plainText);
  };

  // Format date
  let date: Date;
  if (result.createdAt && typeof (result.createdAt as any).toDate === 'function') {
    date = (result.createdAt as any).toDate();
  } else {
    date = new Date(result.createdAt || Date.now());
  }
  
  let formattedDate = '';
  try {
    formattedDate = new Intl.DateTimeFormat('bn-BD', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }).format(date);
  } catch (e) {
    formattedDate = 'অজানা তারিখ';
  }

  const handleGenerateDetailedExplanation = async (q: QuizQuestionWithAnswer) => {
    if (q.detailedExplanation) {
      setExpandedExplanation(prev => ({ ...prev, [q.id]: !prev[q.id] }));
      return;
    }

    setLoadingExplanation(prev => ({ ...prev, [q.id]: true }));
    try {
      const explanation = await generateDetailedExplanation(
        q.question,
        q.options[q.correctAnswer],
        q.options
      );

      const formattedExplanation = fixNumberingFormat(explanation);

      const updatedQuestions = localQuestions.map(question => 
        question.id === q.id ? { ...question, detailedExplanation: formattedExplanation } : question
      );
      
      setLocalQuestions(updatedQuestions);
      setExpandedExplanation(prev => ({ ...prev, [q.id]: true }));

      // Update in Firestore if result has an ID
      if (result.id) {
        const resultRef = doc(db, 'quizResults', result.id);
        await updateDoc(resultRef, {
          questions: updatedQuestions
        });
      }
    } catch (error: any) {
      console.error("Error generating detailed explanation:", error);
      const isRateLimit = error?.status === 429 || 
                         error?.code === 429 || 
                         error?.message?.includes("429") || 
                         error?.message?.includes("RESOURCE_EXHAUSTED");
      
      if (isRateLimit) {
        alert("এআই সার্ভারে অতিরিক্ত চাপ রয়েছে। বিস্তারিত ব্যাখ্যা তৈরি করা সম্ভব হয়নি। কিছুক্ষণ পর আবার চেষ্টা করুন।");
      } else {
        alert("বিস্তারিত ব্যাখ্যা তৈরি করতে সমস্যা হয়েছে। দয়া করে আবার চেষ্টা করুন।");
      }
    } finally {
      setLoadingExplanation(prev => ({ ...prev, [q.id]: false }));
    }
  };

  return (
    <div className="w-full max-w-3xl mx-auto space-y-8 pb-20">
      {/* Header */}
      <div className="flex items-center justify-between text-slate-400 mb-6">
        <button
          onClick={onBackToNote}
          className="p-2 hover:bg-slate-800 rounded-full transition-colors"
        >
          <ArrowLeft className="w-6 h-6 text-slate-300" />
        </button>
        <div className="flex items-center gap-4 text-sm">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4" />
            <span>{formattedDate}</span>
          </div>
          <button
            onClick={onRetake}
            className="px-3 py-1.5 bg-[#8b5cf6]/20 text-[#c084fc] rounded-lg hover:bg-[#8b5cf6]/30 transition-colors font-medium"
          >
            আবার দিন
          </button>
        </div>
      </div>

      <div className="text-center space-y-2 mb-8">
        <h1 className="text-3xl font-bold text-white">সংরক্ষিত কুইজ ফলাফল</h1>
        <p className="text-slate-400 text-sm md:text-base">{result.topic}</p>
      </div>

      {/* Score Summary Card */}
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-[#1e2330] rounded-3xl p-6 md:p-8 shadow-2xl border border-slate-700/50 flex flex-col items-center"
      >
        {/* Circular Progress */}
        <div className="relative w-48 h-48 mb-8">
          <svg className="w-full h-full" viewBox="0 0 200 200">
            <circle cx="100" cy="100" r="80" stroke="#2a3142" strokeWidth="16" fill="transparent" />
            
            {/* Correct Segment */}
            {result.correctCount > 0 && (
              <circle 
                cx="100" cy="100" r="80" 
                stroke="#10b981" 
                strokeWidth="16" 
                fill="transparent" 
                strokeDasharray="502.65" 
                strokeDashoffset={502.65 - (502.65 * (result.correctCount / result.totalQuestions))} 
                className="transition-all duration-1000 ease-out" 
                style={{ transformOrigin: 'center', transform: 'rotate(-90deg)' }}
              />
            )}
            
            {/* Incorrect Segment */}
            {result.incorrectCount > 0 && (
              <circle 
                cx="100" cy="100" r="80" 
                stroke="#f43f5e" 
                strokeWidth="16" 
                fill="transparent" 
                strokeDasharray="502.65" 
                strokeDashoffset={502.65 - (502.65 * (result.incorrectCount / result.totalQuestions))} 
                className="transition-all duration-1000 ease-out" 
                style={{ transformOrigin: 'center', transform: `rotate(${-90 + (result.correctCount / result.totalQuestions) * 360}deg)` }}
              />
            )}
            
            {/* Skipped Segment */}
            {result.skippedCount > 0 && (
              <circle 
                cx="100" cy="100" r="80" 
                stroke="#f59e0b" 
                strokeWidth="16" 
                fill="transparent" 
                strokeDasharray="502.65" 
                strokeDashoffset={502.65 - (502.65 * (result.skippedCount / result.totalQuestions))} 
                className="transition-all duration-1000 ease-out" 
                style={{ transformOrigin: 'center', transform: `rotate(${-90 + ((result.correctCount + result.incorrectCount) / result.totalQuestions) * 360}deg)` }}
              />
            )}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-4xl font-bold text-white">{Math.round(percentage)}%</span>
            <span className="text-xs text-slate-400 mt-1">সঠিকতার হার</span>
          </div>
        </div>

        <div className="text-center mb-8">
          <p className="text-slate-300 mb-2">আপনার স্কোর</p>
          <div className="text-5xl font-bold flex items-baseline justify-center gap-2">
            <span className="text-[#c084fc]">{result.score.toFixed(2)}</span>
            <span className="text-3xl text-[#c084fc]/60">/ {result.totalQuestions}</span>
          </div>
        </div>

        {/* Detailed Score Breakdown */}
        <div className="w-full bg-[#252b3b] rounded-2xl border border-slate-700/50 overflow-hidden mb-6">
          <div className="flex justify-between items-center p-4 border-b border-slate-700/50">
            <span className="text-slate-300">সঠিক উত্তর (+১)</span>
            <span className="text-emerald-500 font-medium">+{result.correctCount}</span>
          </div>
          <div className="flex justify-between items-center p-4 border-b border-slate-700/50">
            <span className="text-slate-300">ভুল উত্তর (-{result.negativeMark})</span>
            <span className="text-rose-500 font-medium">-{result.negativeMark * result.incorrectCount}</span>
          </div>
          <div className="flex justify-between items-center p-4 bg-[#2a3142]">
            <span className="text-white font-bold">মোট প্রাপ্ত নম্বর</span>
            <span className="text-[#c084fc] font-bold">{result.score.toFixed(2)}</span>
          </div>
        </div>

        {/* Stats Box */}
        <div className="w-full bg-[#252b3b] rounded-2xl border border-slate-700/50 p-4 flex justify-around items-center">
          <div className="text-center">
            <div className="text-2xl font-bold text-emerald-500">{result.correctCount}</div>
            <div className="text-xs text-slate-400 mt-1">সঠিক</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-rose-500">{result.incorrectCount}</div>
            <div className="text-xs text-slate-400 mt-1">ভুল</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-amber-500">{result.skippedCount}</div>
            <div className="text-xs text-slate-400 mt-1">এড়িয়ে গেছেন</div>
          </div>
        </div>
      </motion.div>

      {/* Question Review Section */}
      <div className="mt-12 space-y-6">
        <h2 className="text-2xl font-bold text-white mb-6">প্রশ্ন পর্যালোচনা</h2>

        {/* Question Number Grid */}
        <div className="flex flex-wrap gap-1.5 mb-8">
          {localQuestions.map((q, idx) => {
            const isCorrect = q.userAnswer === q.correctAnswer;
            const isSkipped = q.userAnswer === null;
            
            let bgColor = 'bg-rose-500';
            if (isCorrect) bgColor = 'bg-emerald-500';
            else if (isSkipped) bgColor = 'bg-amber-500';

            return (
              <div 
                key={q.id} 
                className={`w-8 h-8 rounded-full flex items-center justify-center text-white font-medium text-xs ${bgColor}`}
              >
                {idx + 1}
              </div>
            );
          })}
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-3 mb-8">
          <button
            onClick={() => setFilter('all')}
            className={`px-6 py-2 rounded-full text-sm font-medium transition-colors ${
              filter === 'all' ? 'bg-[#8b5cf6] text-white' : 'bg-[#252b3b] text-slate-300 hover:bg-[#2a3142]'
            }`}
          >
            সব
          </button>
          <button
            onClick={() => setFilter('correct')}
            className={`px-6 py-2 rounded-full text-sm font-medium transition-colors ${
              filter === 'correct' ? 'bg-[#8b5cf6] text-white' : 'bg-[#252b3b] text-slate-300 hover:bg-[#2a3142]'
            }`}
          >
            সঠিক
          </button>
          <button
            onClick={() => setFilter('incorrect')}
            className={`px-6 py-2 rounded-full text-sm font-medium transition-colors ${
              filter === 'incorrect' ? 'bg-[#8b5cf6] text-white' : 'bg-[#252b3b] text-slate-300 hover:bg-[#2a3142]'
            }`}
          >
            ভুল
          </button>
          <button
            onClick={() => setFilter('skipped')}
            className={`px-6 py-2 rounded-full text-sm font-medium transition-colors ${
              filter === 'skipped' ? 'bg-[#8b5cf6] text-white' : 'bg-[#252b3b] text-slate-300 hover:bg-[#2a3142]'
            }`}
          >
            এড়িয়ে গেছেন
          </button>
        </div>

        {/* Questions List */}
        <div className="space-y-6">
          {filteredQuestions.map((q, index) => {
            const originalIndex = localQuestions.findIndex(origQ => origQ.id === q.id);
            const isCorrect = q.userAnswer === q.correctAnswer;
            const isSkipped = q.userAnswer === null;

            return (
              <motion.div 
                key={q.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-[#1e2330] rounded-2xl border border-slate-700/50 overflow-hidden"
              >
                <div className="p-6">
                  <div className="flex items-start justify-between gap-4 mb-6">
                    <h3 className="text-lg text-white leading-relaxed flex-1">
                      <span className="mr-2">{originalIndex + 1}.</span>
                      {q.question}
                    </h3>
                    <button
                      onClick={() => toggleBookmark(q)}
                      disabled={isBookmarking[q.id]}
                      className={`p-2 rounded-full transition-colors shrink-0 ${
                        bookmarkedQuestions[q.id]
                          ? 'bg-[#8b5cf6]/20 text-[#c084fc]'
                          : 'bg-[#252b3b] text-slate-400 hover:text-[#c084fc] hover:bg-[#2a3142]'
                      }`}
                      title={bookmarkedQuestions[q.id] ? "বুকমার্ক সরান" : "বুকমার্ক করুন"}
                    >
                      <Bookmark className={`w-5 h-5 ${bookmarkedQuestions[q.id] ? 'fill-current' : ''}`} />
                    </button>
                  </div>

                  <div className="space-y-3 mb-6">
                    {q.options.map((option, optIndex) => {
                      const isUserChoice = q.userAnswer === optIndex;
                      const isActualCorrect = q.correctAnswer === optIndex;
                      
                      let optionClass = "p-4 rounded-xl text-sm md:text-base transition-all flex items-center justify-between ";
                      
                      if (isActualCorrect) {
                        optionClass += "bg-emerald-900/20 border border-emerald-500/50 text-emerald-400";
                      } else if (isUserChoice && !isActualCorrect) {
                        optionClass += "bg-rose-900/20 border border-rose-500/50 text-rose-400";
                      } else {
                        optionClass += "bg-[#252b3b] text-slate-300";
                      }

                      return (
                        <div key={optIndex} className={optionClass}>
                          <span>{option}</span>
                          {isActualCorrect && <Check className="w-5 h-5 text-emerald-500 shrink-0" />}
                          {isUserChoice && !isActualCorrect && <X className="w-5 h-5 text-rose-500 shrink-0" />}
                        </div>
                      );
                    })}
                  </div>

                  {/* Explanation Box */}
                  <div className="bg-[#1e293b] border-l-4 border-[#3b82f6] rounded-r-xl p-5 mb-4">
                    <div className="flex items-center gap-2 text-[#3b82f6] mb-2">
                      <Info className="w-5 h-5" />
                      <span className="font-bold">ব্যাখ্যা:</span>
                    </div>
                    <p className="text-slate-300 text-sm md:text-base leading-relaxed">
                      {q.explanation}
                    </p>
                  </div>

                  {/* Detailed Explanation Section */}
                  <div className="mt-4">
                    <button
                      onClick={() => handleGenerateDetailedExplanation(q)}
                      disabled={loadingExplanation[q.id]}
                      className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#8b5cf6]/10 text-[#c084fc] hover:bg-[#8b5cf6]/20 transition-colors text-sm font-medium"
                    >
                      {loadingExplanation[q.id] ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          বিস্তারিত ব্যাখ্যা তৈরি হচ্ছে...
                        </>
                      ) : q.detailedExplanation ? (
                        <>
                          <Bot className="w-4 h-4" />
                          {expandedExplanation[q.id] ? 'বিস্তারিত ব্যাখ্যা লুকান' : 'বিস্তারিত ব্যাখ্যা দেখুন'}
                          {expandedExplanation[q.id] ? <ChevronUp className="w-4 h-4 ml-1" /> : <ChevronDown className="w-4 h-4 ml-1" />}
                        </>
                      ) : (
                        <>
                          <Bot className="w-4 h-4" />
                          বিস্তারিত ব্যাখ্যা (AI)
                        </>
                      )}
                    </button>

                    <AnimatePresence>
                      {q.detailedExplanation && expandedExplanation[q.id] && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="overflow-hidden mt-4"
                        >
                          <div className="bg-[#252b3b] rounded-xl p-5 border border-slate-700/50">
                            <div className="prose prose-sm md:prose-base dark:prose-invert max-w-none 
                              prose-headings:font-bold 
                              prose-h1:text-xl prose-h1:text-indigo-700 dark:prose-h1:text-indigo-400 prose-h1:border-b prose-h1:border-indigo-100 dark:prose-h1:border-indigo-900/50 prose-h1:pb-1
                              prose-h2:text-lg prose-h2:text-blue-700 dark:prose-h2:text-blue-400
                              prose-h3:text-base prose-h3:text-cyan-700 dark:prose-h3:text-cyan-400
                              prose-a:text-teal-600 dark:prose-a:text-teal-400 
                              prose-blockquote:border-l-4 prose-blockquote:border-emerald-500 prose-blockquote:bg-emerald-50 dark:prose-blockquote:bg-emerald-500/10 prose-blockquote:py-3 prose-blockquote:px-5 prose-blockquote:rounded-r-xl prose-blockquote:not-italic prose-blockquote:text-emerald-900 dark:prose-blockquote:text-emerald-100
                              prose-strong:text-blue-700 dark:prose-strong:text-blue-400 prose-strong:font-extrabold prose-strong:bg-blue-50 dark:prose-strong:bg-blue-900/20 prose-strong:px-1 prose-strong:rounded
                              prose-em:text-rose-600 dark:prose-em:text-rose-400 prose-em:font-medium prose-em:not-italic
                              prose-li:marker:text-blue-500
                              prose-table:border prose-table:border-slate-200 dark:prose-table:border-slate-700 prose-table:rounded-lg prose-table:overflow-hidden prose-table:text-[13px]
                              prose-th:bg-blue-600 prose-th:text-white prose-th:px-3 prose-th:py-2
                              prose-td:px-3 prose-td:py-1.5"
                            >
                              <Markdown remarkPlugins={[remarkGfm]}>
                                {q.detailedExplanation}
                              </Markdown>
                            </div>
                            <div className="mt-4 flex justify-end">
                              <button
                                onClick={() => {
                                  navigator.clipboard.writeText(q.detailedExplanation!);
                                  alert('বিস্তারিত ব্যাখ্যা কপি করা হয়েছে!');
                                }}
                                className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-slate-200 rounded-lg text-xs transition-colors"
                              >
                                <Copy className="w-3.5 h-3.5" />
                                কপি করুন
                              </button>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Bottom Actions */}
      <div className="mt-12 flex flex-col sm:flex-row gap-4 justify-center items-center">
        <button
          onClick={onRetake}
          className="w-full sm:w-auto px-6 py-3 bg-[#8b5cf6]/20 text-[#c084fc] rounded-xl hover:bg-[#8b5cf6]/30 transition-colors font-medium flex items-center justify-center gap-2"
        >
          <RefreshCw className="w-5 h-5" />
          আবার পরীক্ষা দিন
        </button>
        <button
          onClick={onBackToNote}
          className="w-full sm:w-auto px-6 py-3 bg-[#252b3b] text-slate-300 rounded-xl hover:bg-[#2a3142] transition-colors font-medium flex items-center justify-center gap-2"
        >
          <FileText className="w-5 h-5" />
          নোটে প্রবেশ করুন
        </button>
        <div className="relative w-full sm:w-auto">
          <button
            onClick={() => setShowCopyModal(!showCopyModal)}
            className="w-full sm:w-auto px-6 py-3 bg-emerald-500/20 text-emerald-400 rounded-xl hover:bg-emerald-500/30 transition-colors font-medium flex items-center justify-center gap-2"
          >
            <Copy className="w-5 h-5" />
            প্রশ্নোত্তর কপি করুন
          </button>
          
          <AnimatePresence>
            {showCopyModal && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                className="absolute bottom-full left-0 right-0 sm:left-auto sm:right-0 mb-2 w-full sm:w-80 bg-[#1e2330] border border-slate-700 rounded-xl shadow-xl overflow-hidden z-50"
              >
                <div className="p-2 space-y-1">
                  <button onClick={() => { handleCopyOptionA(); setShowCopyModal(false); }} className="w-full text-left px-4 py-3 hover:bg-[#252b3b] rounded-lg text-sm text-slate-300 transition-colors">
                    <span className="font-medium text-white block mb-1">ক। প্রশ্ন এবং অপশনসহ</span>
                    <span className="text-xs text-slate-500">শেষে উত্তর অপশনসহ</span>
                  </button>
                  <button onClick={() => { handleCopyOptionB(); setShowCopyModal(false); }} className="w-full text-left px-4 py-3 hover:bg-[#252b3b] rounded-lg text-sm text-slate-300 transition-colors">
                    <span className="font-medium text-white block mb-1">খ। প্রশ্ন, অপশন ও ব্যাখ্যা সহ</span>
                    <span className="text-xs text-slate-500">রেস্পন্স ছাড়া</span>
                  </button>
                  <button onClick={() => { handleCopyOptionC(); setShowCopyModal(false); }} className="w-full text-left px-4 py-3 hover:bg-[#252b3b] rounded-lg text-sm text-slate-300 transition-colors">
                    <span className="font-medium text-white block mb-1">গ। রেসপন্স সহ সম্পূর্ণ</span>
                    <span className="text-xs text-slate-500">সঠিক/ভুল ও ব্যাখ্যা সহকারে</span>
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
