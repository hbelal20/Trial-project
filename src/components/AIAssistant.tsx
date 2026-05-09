import { useState, useEffect, useMemo, memo } from 'react';
import { generateFollowUpQuestions, answerQuestion } from '../services/geminiService';
import { fixNumberingFormat } from '../utils/formatUtils';
import { X, MessageCircleQuestion, PlusCircle, Loader2, Send, Sparkles, Check, Trash2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface AIAssistantProps {
  isOpen: boolean;
  onClose: () => void;
  noteContent: string;
  topic?: string;
  subject?: string;
  onAppendToNote: (content: string) => void;
}

const DEFAULT_QUESTION_TEMPLATES = [
  "এই বিষয়ের সেই ৩০টি মৌলিক ও গুরুত্বপূর্ণ তথ্য বা নিয়ম কী কী, যা থেকে বিগত বছরগুলোতে বারবার প্রশ্ন এসেছে এবং আগামীর জন্য সবচেয়ে বেশি গুরুত্বপূর্ণ? (উদ্দেশ্য: বিষয়ের মূল কাঠামো আয়ত্ত করা)",
  "এই বিষয়ের এমন ৩০টি পয়েন্ট বা প্রশ্ন চিহ্নিত করুন যা প্রায় পরীক্ষার হলে শিক্ষার্থীকে দ্বিধায় ফেলে দেয়? (উদ্দেশ্য: নেগেটিভ মার্কিং কমানো)",
  "সাধারণ তথ্যের বাইরে এমন ৩০টি ব্যতিক্রমী, গভীর বা আপডেট তথ্য কী হতে পারে যা সচরাচর সাধারণ গাইড বইয়ে পাওয়া যায় না? (উদ্দেশ্য: কঠিন প্রশ্নেও সফল হওয়া)",
  "এই বিষয়ের কোন ক্ষেত্রগুলোতে সবচেয়ে বেশি ভুল হওয়ার সম্ভাবনা থাকে? সেই ক্ষেত্রগুলো চিহ্নিত করে একটি 'সতর্কতা তালিকা' তৈরি করুন। (উদ্দেশ্য: অসাবধানতাবশত ভুল এড়ানো)",
  "এই বিষয় নিয়ে পরীক্ষার্থীদের মাঝে প্রচলিত ভুল ধারণা (Misconceptions) কী কী? সঠিক ও যৌক্তিক ব্যাখ্যাসহ সেগুলোর সমাধান তৈরি করুন। (উদ্দেশ্য: কনসেপ্ট পরিষ্কার করা)",
  "এই বিষয়ের জটিল তথ্য বা কঠিন ডেটাগুলো সহজে মনে রাখার জন্য কোনো বিশেষ ছন্দ (Mnemonics), শর্টকাট টেকনিক বা ফ্লোচার্ট তৈরি করা যায় কি? (উদ্দেশ্য: দীর্ঘস্থায়ী স্মৃতিতে তথ্য ধরে রাখা)"
];

const QuestionButton = memo(({ q, i, isSelected, onClick }: { q: string, i: number, isSelected: boolean, onClick: () => void }) => {
  const colors = [
    'border-indigo-200 dark:border-indigo-800/50 bg-indigo-50/30 dark:bg-indigo-900/10 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/20 shadow-indigo-100',
    'border-teal-200 dark:border-teal-800/50 bg-teal-50/30 dark:bg-teal-900/10 text-teal-700 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-900/20 shadow-teal-100',
    'border-violet-200 dark:border-violet-800/50 bg-violet-50/30 dark:bg-violet-900/10 text-violet-700 dark:text-violet-300 hover:bg-violet-100 dark:hover:bg-violet-900/20 shadow-violet-100',
    'border-blue-200 dark:border-blue-800/50 bg-blue-50/30 dark:bg-blue-900/10 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/20 shadow-blue-100',
    'border-cyan-200 dark:border-cyan-800/50 bg-cyan-50/30 dark:bg-cyan-900/10 text-cyan-700 dark:text-cyan-300 hover:bg-cyan-100 dark:hover:bg-cyan-900/20 shadow-cyan-100',
  ];
  const colorClass = colors[i % colors.length];

  return (
    <motion.button
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: i * 0.1 }}
      onClick={onClick}
      className={`w-full text-left p-4 rounded-2xl text-sm transition-all border shadow-sm whitespace-pre-wrap group/q relative overflow-hidden flex gap-3 ${
        isSelected
          ? 'border-teal-500 bg-teal-50 dark:bg-teal-900/20 text-teal-900 dark:text-teal-100 ring-2 ring-teal-500/20 shadow-lg -translate-y-1' 
          : `${colorClass} hover:shadow-md hover:-translate-y-0.5`
      }`}
    >
      <div className={`w-6 h-6 shrink-0 rounded-lg flex items-center justify-center text-[10px] font-bold border transition-colors ${
        isSelected ? 'bg-teal-600 text-white border-teal-600' : 'bg-white dark:bg-slate-800 border-current'
      }`}>
        {i + 1}
      </div>
      <span className="font-medium leading-relaxed">{q}</span>
      {isSelected && (
        <motion.div 
          layoutId="active-indicator"
          className="absolute right-2 top-2 w-1.5 h-1.5 rounded-full bg-teal-500 shadow-[0_0_8px_rgba(20,184,166,0.8)]"
        />
      )}
    </motion.button>
  );
});

export default function AIAssistant({ isOpen, onClose, noteContent, topic, subject, onAppendToNote }: AIAssistantProps) {
  const [questions, setQuestions] = useState<string[]>([]);
  const [answeredQuestions, setAnsweredQuestions] = useState<Set<string>>(new Set());
  const [isLoadingQuestions, setIsLoadingQuestions] = useState(false);
  const [selectedQuestion, setSelectedQuestion] = useState<string | null>(null);
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);
  const [answer, setAnswer] = useState<string | null>(null);
  const [isAnswering, setIsAnswering] = useState(false);
  const [customQuestion, setCustomQuestion] = useState('');
  const [isAppended, setIsAppended] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && questions.length === 0 && noteContent) {
      // Set initial default questions based on templates and topic
      const displayTopic = topic || 'এই';
      const initialQs = DEFAULT_QUESTION_TEMPLATES.map(t => t.replace('এই বিষয়ের', `${displayTopic} বিষয়ের`).replace('এই বিষয় নিয়ে', `${displayTopic} নিয়ে`));
      setQuestions(initialQs);
    }
  }, [isOpen, noteContent, topic]);

  const loadQuestions = async () => {
    setIsLoadingQuestions(true);
    setError(null);
    try {
      // Pass answered questions to skip them (conceptually, we filter results locally for now)
      const qs = await generateFollowUpQuestions(noteContent);
      if (qs && qs.length > 0) {
        // Filter out any that were already answered
        const newQs = qs.filter(q => !answeredQuestions.has(q));
        setQuestions(newQs);
      }
    } catch (err: any) {
      console.error("Failed to load questions", err);
      const isRateLimit = err?.status === 429 || err?.code === 429 || err?.message?.includes("429") || err?.message?.includes("RESOURCE_EXHAUSTED");
      setError(isRateLimit ? "এআই সার্ভারে অতিরিক্ত চাপ রয়েছে। প্রশ্ন লোড করা সম্ভব হয়নি।" : "প্রশ্ন লোড করতে সমস্যা হয়েছে।");
    } finally {
      setIsLoadingQuestions(false);
    }
  };

  const handleQuestionSelect = (question: string) => {
    if (!question.trim()) return;
    setPendingQuestion(question);
    setError(null);
  };

  const handleAsk = async (type: 'conceptual' | 'factual') => {
    if (!pendingQuestion) return;
    const questionToAsk = pendingQuestion;
    
    // Add to answered set
    setAnsweredQuestions(prev => new Set(prev).add(questionToAsk));
    
    setSelectedQuestion(questionToAsk);
    setPendingQuestion(null);
    setAnswer(null);
    setIsAnswering(true);
    setIsAppended(false);
    setError(null);
    try {
      const ans = await answerQuestion(questionToAsk, noteContent, type);
      setAnswer(fixNumberingFormat(ans));
    } catch (err: any) {
      console.error("Failed to get answer", err);
      const isRateLimit = err?.status === 429 || err?.code === 429 || err?.message?.includes("429") || err?.message?.includes("RESOURCE_EXHAUSTED");
      setError(isRateLimit ? "এআই সার্ভারে অতিরিক্ত চাপ রয়েছে। উত্তর পাওয়া সম্ভব হয়নি।" : "উত্তর পেতে সমস্যা হয়েছে।");
    } finally {
      setIsAnswering(false);
    }
  };

  const handleAppend = () => {
    if (selectedQuestion && answer) {
      const matches = noteContent.match(/### প্রশ্নোত্তর/g);
      const serialNumber = matches ? matches.length + 1 : 1;
      const contentToAppend = `\n\n### প্রশ্নোত্তর ${serialNumber}: ${selectedQuestion}\n\n${answer}`;
      onAppendToNote(contentToAppend);
      setIsAppended(true);
      setTimeout(() => setIsAppended(false), 2000);
    }
  };

  const visibleQuestions = useMemo(() => {
    return questions.filter(q => q !== selectedQuestion && !answeredQuestions.has(q));
  }, [questions, selectedQuestion, answeredQuestions]);

  const questionList = useMemo(() => (
    <div className="grid grid-cols-1 gap-4 px-1">
      <div className="flex items-center justify-between mb-2">
        <p className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-amber-500" />
          অন্যান্য সম্ভাব্য প্রশ্নাবলী:
        </p>
        <button 
          onClick={loadQuestions}
          disabled={isLoadingQuestions}
          className="p-2 bg-teal-50 dark:bg-teal-900/30 text-teal-600 dark:text-teal-400 rounded-xl hover:bg-teal-100 transition-all disabled:opacity-50 group flex items-center gap-1.5 text-[10px] font-black uppercase tracking-tighter"
        >
          <Loader2 className={`w-3 h-3 ${isLoadingQuestions ? 'animate-spin' : 'group-hover:rotate-180 transition-transform duration-500'}`} />
          রিফ্রেশ
        </button>
      </div>
      {visibleQuestions.length > 0 ? (
        visibleQuestions.map((q, i) => (
          <QuestionButton
            key={`${i}-${q.substring(0, 20)}`}
            q={q}
            i={i}
            isSelected={false}
            onClick={() => handleQuestionSelect(q)}
          />
        ))
      ) : (
        <div className="text-center py-6 border-2 border-dashed border-slate-100 dark:border-slate-800 rounded-3xl">
          <p className="text-xs text-slate-400 font-bold">নতুন কোনো প্রশ্ন খুঁজে পাওয়া যাচ্ছে না</p>
          <button onClick={loadQuestions} className="mt-2 text-teal-600 text-xs font-black hover:underline">আবার চেষ্টা করুন</button>
        </div>
      )}
    </div>
  ), [visibleQuestions, isLoadingQuestions, loadQuestions]);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-50 transition-all duration-500"
          />
          <motion.div
            initial={{ x: '100%', opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '100%', opacity: 0 }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className="fixed right-0 top-0 bottom-0 w-full max-w-lg bg-white dark:bg-slate-950 shadow-[0_0_50px_rgba(0,0,0,0.3)] z-50 flex flex-col border-l border-slate-200 dark:border-slate-800"
          >
            <div className="flex items-center justify-between p-5 border-b border-slate-100 dark:border-slate-800/50 bg-white/80 dark:bg-slate-950/80 backdrop-blur-xl z-30">
              <div className="flex items-center gap-3 text-teal-600 dark:text-teal-400">
                <div className="p-2 bg-teal-50 dark:bg-teal-900/30 rounded-xl shadow-inner">
                  <MessageCircleQuestion className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-black text-lg tracking-tight">এআই ফলো-আপ প্রশ্ন</h3>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Premium Assistant</p>
                </div>
              </div>
              <button 
                onClick={onClose} 
                className="p-3 text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-2xl transition-all duration-300"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Type Selection Modal Overlay */}
            <AnimatePresence>
              {pendingQuestion && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px] z-[60] flex items-center justify-center p-6"
                >
                  <motion.div
                    initial={{ scale: 0.9, y: 30 }}
                    animate={{ scale: 1, y: 0 }}
                    exit={{ scale: 0.9, y: 30 }}
                    className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-2xl overflow-hidden border-2 border-slate-100 dark:border-slate-800"
                  >
                    <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-800/30">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-teal-500 animate-pulse" />
                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">প্রশ্নের ধরন নির্বাচন</span>
                      </div>
                      <button onClick={() => setPendingQuestion(null)} className="p-2 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-xl transition-all">
                        <X className="w-5 h-5 text-slate-400" />
                      </button>
                    </div>
                    <div className="p-6 sm:p-8">
                      <div className="bg-slate-50 dark:bg-slate-800/50 p-6 rounded-3xl mb-8 border border-slate-100 dark:border-slate-800 text-center">
                        <p className="text-base text-slate-800 dark:text-slate-100 font-bold leading-relaxed">{pendingQuestion}</p>
                      </div>
                      <div className="grid grid-cols-1 gap-4">
                        <button
                          onClick={() => handleAsk('factual')}
                          className="group flex items-center justify-center gap-4 p-5 bg-blue-50/50 dark:bg-blue-900/10 border-2 border-blue-100 dark:border-blue-900/30 rounded-2xl hover:border-blue-500 transition-all shadow-sm hover:shadow-lg active:scale-95"
                        >
                          <div className="p-3 bg-blue-600 text-white rounded-xl">
                            <Sparkles className="w-6 h-6" />
                          </div>
                          <p className="font-black text-slate-900 dark:text-white text-lg">তথ্যমূলক</p>
                        </button>
                        <button
                          onClick={() => handleAsk('conceptual')}
                          className="group flex items-center justify-center gap-4 p-5 bg-teal-50/50 dark:bg-teal-900/10 border-2 border-teal-100 dark:border-teal-900/30 rounded-2xl hover:border-teal-500 transition-all shadow-sm hover:shadow-lg active:scale-95"
                        >
                          <div className="p-3 bg-teal-600 text-white rounded-xl">
                            <MessageCircleQuestion className="w-6 h-6" />
                          </div>
                          <p className="font-black text-slate-900 dark:text-white text-lg">অনুধাবনমূলক</p>
                        </button>
                      </div>
                    </div>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="flex-1 overflow-y-auto p-6 space-y-8 scroll-smooth custom-scrollbar">
              {selectedQuestion && (
                <div className="mb-10 relative">
                  <div className="absolute -top-10 -right-10 w-40 h-40 bg-emerald-500/10 blur-3xl rounded-full" />
                  <div className="absolute -bottom-10 -left-10 w-32 h-32 bg-blue-500/10 blur-3xl rounded-full" />
                  
                  <div className="bg-slate-50 dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm mb-6">
                    <h4 className="font-black text-slate-900 dark:text-white mb-3 flex items-center gap-2">
                      <div className="w-7 h-7 bg-emerald-600 text-white rounded-xl flex items-center justify-center text-xs font-black shadow-lg shadow-emerald-600/30">Q</div>
                      নির্বাচিত প্রশ্ন:
                    </h4>
                    <p className="text-base text-slate-800 dark:text-slate-200 whitespace-pre-wrap font-bold leading-relaxed">{selectedQuestion}</p>
                  </div>
                  
                  <h4 className="font-black text-slate-900 dark:text-white mb-5 flex items-center gap-3 px-2">
                    <Sparkles className="w-6 h-6 text-amber-500 animate-pulse" />
                    <span className="text-blue-600 dark:text-blue-400 text-lg">স্মার্ট এআই সমাধান:</span>
                  </h4>

                  {isAnswering ? (
                    <div className="flex flex-col items-center justify-center gap-6 text-blue-600 dark:text-blue-400 p-16 bg-blue-50/50 dark:bg-blue-900/10 rounded-[2.5rem] border-2 border-dashed border-blue-200 dark:border-blue-800/30 animate-pulse">
                      <div className="relative">
                        <div className="w-20 h-20 border-4 border-blue-100 dark:border-blue-900 rounded-full" />
                        <div className="w-20 h-20 border-4 border-blue-600 border-t-transparent rounded-full animate-spin absolute inset-0" />
                        <div className="absolute inset-0 flex items-center justify-center">
                          <Sparkles className="w-8 h-8 text-amber-500" />
                        </div>
                      </div>
                      <div className="text-center">
                        <p className="font-black text-blue-900 dark:text-blue-100 text-lg">গভীরভাবে বিশ্লেষণ করা হচ্ছে...</p>
                        <p className="text-sm text-blue-600 dark:text-blue-400 mt-2 font-medium">আপনার জন্য একটি প্রিমিয়াম নোট সাজানো হচ্ছে</p>
                      </div>
                    </div>
                  ) : answer ? (
                    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-6 duration-700 mb-10">
                      <div className="prose prose-sm dark:prose-invert max-w-none bg-white dark:bg-slate-900 p-8 rounded-[2rem] border-2 border-slate-100 dark:border-slate-800 shadow-xl shadow-slate-200/50 dark:shadow-none
                        prose-headings:font-bold 
                        prose-h1:text-2xl prose-h1:text-blue-700 dark:prose-h1:text-blue-400 prose-h1:bg-blue-50 dark:prose-h1:bg-blue-900/20 prose-h1:py-2.5 prose-h1:px-4 prose-h1:border-l-8 prose-h1:border-blue-600 prose-h1:rounded-r-xl prose-h1:mb-6 prose-h1:shadow-sm
                        prose-h2:text-xl prose-h2:text-emerald-700 dark:prose-h2:text-emerald-400 prose-h2:mt-10 prose-h2:mb-5 prose-h2:pl-4 prose-h2:border-l-4 prose-h2:border-emerald-500
                        prose-h3:text-lg prose-h3:text-blue-600 dark:prose-h3:text-blue-400 prose-h3:mt-8 prose-h3:mb-4
                        prose-a:text-emerald-600 dark:prose-a:text-emerald-400 
                        prose-blockquote:border-l-8 prose-blockquote:border-emerald-500 prose-blockquote:bg-emerald-50 dark:prose-blockquote:bg-emerald-500/10 prose-blockquote:py-5 prose-blockquote:px-6 prose-blockquote:rounded-r-2xl prose-blockquote:not-italic prose-blockquote:text-emerald-900 dark:prose-blockquote:text-emerald-100 prose-blockquote:shadow-sm prose-blockquote:my-8
                        prose-strong:text-blue-800 dark:prose-strong:text-blue-300 prose-strong:font-extrabold prose-strong:bg-blue-100 dark:prose-strong:bg-blue-900/40 prose-strong:px-1.5 prose-strong:py-0.5 prose-strong:rounded-md
                        prose-em:text-blue-600 dark:prose-em:text-blue-400 prose-em:font-bold prose-em:not-italic prose-em:underline prose-em:decoration-blue-300 dark:prose-em:decoration-blue-700
                        prose-li:marker:text-emerald-500 prose-li:marker:font-black
                        prose-table:border-2 prose-table:border-blue-200 dark:prose-table:border-blue-800 prose-table:rounded-xl prose-table:overflow-hidden prose-table:shadow-md prose-table:my-8
                        prose-th:bg-blue-600 dark:prose-th:bg-blue-800 prose-th:text-white prose-th:px-5 prose-th:py-3 prose-th:text-sm prose-th:uppercase prose-th:tracking-wider
                        prose-td:px-5 prose-td:py-3 prose-td:border-b prose-td:border-blue-100 dark:prose-td:border-blue-800/50"
                      >
                        <Markdown remarkPlugins={[remarkGfm]}>{answer}</Markdown>
                      </div>
                      <div className="flex gap-3">
                        <button
                          onClick={handleAppend}
                          disabled={isAppended}
                          className={`flex-1 flex items-center justify-center gap-3 p-5 rounded-2xl font-bold transition-all shadow-md active:scale-95 ${
                            isAppended 
                              ? 'bg-emerald-100 text-emerald-700 border-2 border-emerald-200' 
                              : 'bg-blue-600 text-white hover:bg-blue-700 hover:shadow-blue-600/30 shadow-blue-600/20'
                          }`}
                        >
                          {isAppended ? <Check className="w-6 h-6" /> : <PlusCircle className="w-6 h-6" />}
                          <span className="text-lg">{isAppended ? 'সংযুক্ত!' : 'নোটে যুক্ত করুন'}</span>
                        </button>
                        <button
                          onClick={() => { setAnswer(null); setSelectedQuestion(null); }}
                          className="p-5 rounded-2xl font-bold transition-all bg-rose-50 text-rose-600 border-2 border-rose-200 hover:bg-rose-100 hover:border-rose-300 shadow-sm active:scale-95"
                          title="ডিলিট করুন"
                        >
                          <Trash2 className="w-6 h-6" />
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>
              )}

              {isLoadingQuestions && !questions.length ? (
                <div className="flex flex-col items-center justify-center py-20 text-slate-500">
                  <div className="relative mb-6">
                    <Loader2 className="w-12 h-12 animate-spin text-teal-600" />
                    <Sparkles className="w-5 h-5 text-amber-500 absolute -top-1 -right-1 animate-pulse" />
                  </div>
                  <p className="font-bold text-slate-400 uppercase tracking-widest text-[10px]">অত্যাধুনিক প্রশ্নাবলি তৈরি হচ্ছে...</p>
                </div>
              ) : (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.5 }}
                >
                  {questionList}
                </motion.div>
              )}
              
              <div className="h-24"></div>
            </div>

            <div className="absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-white via-white to-transparent dark:from-slate-950 dark:via-slate-950 dark:to-transparent z-20">
              <form 
                onSubmit={(e) => {
                  e.preventDefault();
                  handleQuestionSelect(customQuestion);
                }}
                className="flex gap-3 bg-white dark:bg-slate-900 p-2 rounded-2xl shadow-xl border-2 border-slate-100 dark:border-slate-800 focus-within:border-emerald-500 transition-all group"
              >
                <input
                  type="text"
                  value={customQuestion}
                  onChange={(e) => setCustomQuestion(e.target.value)}
                  placeholder="আপনার বিশেষ কোনো প্রশ্ন থাকলে এখানে লিখুন..."
                  className="flex-1 px-4 py-3 bg-transparent text-sm focus:outline-none dark:text-white font-medium"
                />
                <button
                  type="submit"
                  disabled={!customQuestion.trim() || isAnswering}
                  className="px-6 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 dark:disabled:bg-slate-800 text-white rounded-xl transition-all flex items-center justify-center shadow-md active:scale-95"
                >
                  {isAnswering ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
                </button>
              </form>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
