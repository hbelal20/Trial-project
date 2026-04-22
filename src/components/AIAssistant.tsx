import { useState, useEffect } from 'react';
import { generateFollowUpQuestions, answerQuestion } from '../services/geminiService';
import { fixNumberingFormat } from '../utils/formatUtils';
import { X, MessageCircleQuestion, PlusCircle, Loader2, Send, Sparkles, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import Markdown from 'react-markdown';

interface AIAssistantProps {
  isOpen: boolean;
  onClose: () => void;
  noteContent: string;
  onAppendToNote: (content: string) => void;
}

export default function AIAssistant({ isOpen, onClose, noteContent, onAppendToNote }: AIAssistantProps) {
  const [questions, setQuestions] = useState<string[]>([]);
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
      loadQuestions();
    }
  }, [isOpen, noteContent]);

  const loadQuestions = async () => {
    setIsLoadingQuestions(true);
    setError(null);
    try {
      const qs = await generateFollowUpQuestions(noteContent);
      setQuestions(qs);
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
    setSelectedQuestion(null);
    setAnswer(null);
    setCustomQuestion('');
  };

  const handleAsk = async (type: 'conceptual' | 'factual') => {
    if (!pendingQuestion) return;
    const questionToAsk = pendingQuestion;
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
      // Calculate serial number based on existing appended questions
      const matches = noteContent.match(/### প্রশ্নোত্তর/g);
      const serialNumber = matches ? matches.length + 1 : 1;
      
      const contentToAppend = `\n\n### প্রশ্নোত্তর ${serialNumber}: ${selectedQuestion}\n\n${answer}`;
      onAppendToNote(contentToAppend);
      
      setIsAppended(true);
      setTimeout(() => setIsAppended(false), 2000);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50"
          />
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed right-0 top-0 bottom-0 w-full max-w-md bg-white dark:bg-slate-900 shadow-2xl z-50 flex flex-col border-l border-slate-200 dark:border-slate-800"
          >
            <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 z-10">
              <div className="flex items-center gap-2 text-teal-600 dark:text-teal-400">
                <MessageCircleQuestion className="w-5 h-5" />
                <h3 className="font-semibold">এআই ফলো-আপ প্রশ্ন</h3>
              </div>
              <button onClick={onClose} className="p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-6">
              {error && (
                <div className="p-4 bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800/30 rounded-xl text-rose-700 dark:text-rose-300 text-sm flex items-center gap-3">
                  <X className="w-5 h-5 shrink-0" onClick={() => setError(null)} />
                  <p>{error}</p>
                </div>
              )}

              {pendingQuestion && !selectedQuestion && (
                <div className="mb-6 pb-6 border-b border-slate-200 dark:border-slate-800">
                  <div className="bg-teal-50 dark:bg-teal-900/20 p-4 rounded-xl mb-4 border border-teal-100 dark:border-teal-800/30">
                    <h4 className="font-semibold text-teal-900 dark:text-teal-100 mb-2 flex items-center gap-2">
                      <MessageCircleQuestion className="w-4 h-4" />
                      প্রশ্ন:
                    </h4>
                    <p className="text-sm text-teal-800 dark:text-teal-200">{pendingQuestion}</p>
                  </div>
                  
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-3">
                    আপনি কি ধরনের উত্তর চান?
                  </p>
                  <div className="flex gap-3">
                    <button
                      onClick={() => handleAsk('conceptual')}
                      className="flex-1 py-3 px-4 bg-white dark:bg-slate-800 border border-teal-200 dark:border-teal-700 rounded-xl text-teal-700 dark:text-teal-300 font-medium hover:bg-teal-50 dark:hover:bg-teal-900/30 transition-colors shadow-sm"
                    >
                      অনুধাবনমূলক
                    </button>
                    <button
                      onClick={() => handleAsk('factual')}
                      className="flex-1 py-3 px-4 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-medium transition-colors shadow-sm shadow-teal-600/20"
                    >
                      তথ্যমূলক
                    </button>
                  </div>
                </div>
              )}

              {selectedQuestion && (
                <div className="mb-6 pb-6 border-b border-slate-200 dark:border-slate-800">
                  <div className="bg-teal-50 dark:bg-teal-900/20 p-4 rounded-xl mb-4 border border-teal-100 dark:border-teal-800/30">
                    <h4 className="font-semibold text-teal-900 dark:text-teal-100 mb-2 flex items-center gap-2">
                      <MessageCircleQuestion className="w-4 h-4" />
                      প্রশ্ন:
                    </h4>
                    <p className="text-sm text-teal-800 dark:text-teal-200">{selectedQuestion}</p>
                  </div>
                  
                  <h4 className="font-medium text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-teal-600" />
                    উত্তর:
                  </h4>
                  {isAnswering ? (
                    <div className="flex items-center gap-3 text-teal-600 dark:text-teal-400 text-sm p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl">
                      <Loader2 className="w-5 h-5 animate-spin" />
                      উত্তর খোঁজা হচ্ছে...
                    </div>
                  ) : answer ? (
                    <div className="space-y-4">
                      <div className="prose prose-sm dark:prose-invert max-w-none bg-white dark:bg-slate-800 p-5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm">
                        <Markdown>{answer}</Markdown>
                      </div>
                      <button
                        onClick={handleAppend}
                        disabled={isAppended}
                        className={`w-full flex items-center justify-center gap-2 p-3.5 rounded-xl font-medium transition-all shadow-md ${
                          isAppended 
                            ? 'bg-teal-100 text-teal-700 dark:bg-teal-900/50 dark:text-teal-300 shadow-none' 
                            : 'bg-teal-600 hover:bg-teal-700 text-white shadow-teal-600/20 hover:shadow-teal-600/40 hover:-translate-y-0.5'
                        }`}
                      >
                        {isAppended ? <Check className="w-5 h-5" /> : <PlusCircle className="w-5 h-5" />}
                        {isAppended ? 'যুক্ত করা হয়েছে' : 'মূল নোটে যুক্ত করুন'}
                      </button>
                    </div>
                  ) : null}
                </div>
              )}

              {isLoadingQuestions ? (
                <div className="flex flex-col items-center justify-center h-40 text-slate-500">
                  <Loader2 className="w-8 h-8 animate-spin mb-2 text-teal-600" />
                  <p>প্রশ্ন তৈরি হচ্ছে...</p>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-4">
                    {selectedQuestion || pendingQuestion ? 'আরও কিছু সম্ভাব্য প্রশ্ন:' : 'আপনার প্রস্তুতির জন্য কিছু সম্ভাব্য প্রশ্ন:'}
                  </p>
                  {questions.map((q, i) => (
                    <button
                      key={i}
                      onClick={() => handleQuestionSelect(q)}
                      className={`w-full text-left p-3.5 rounded-xl text-sm transition-all border shadow-sm ${
                        selectedQuestion === q || pendingQuestion === q
                          ? 'bg-teal-50 dark:bg-teal-500/10 border-teal-200 dark:border-teal-500/30 text-teal-800 dark:text-teal-200 ring-1 ring-teal-500/20' 
                          : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-teal-300 dark:hover:border-teal-600 hover:shadow-md'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              )}
              
              {/* Spacer for the fixed bottom input */}
              <div className="h-20"></div>
            </div>

            {/* Custom Question Input */}
            <div className="absolute bottom-0 left-0 right-0 p-4 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800">
              <form 
                onSubmit={(e) => {
                  e.preventDefault();
                  handleQuestionSelect(customQuestion);
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={customQuestion}
                  onChange={(e) => setCustomQuestion(e.target.value)}
                  placeholder="আপনার নিজের কোনো প্রশ্ন লিখুন..."
                  className="flex-1 px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 dark:text-white transition-shadow"
                />
                <button
                  type="submit"
                  disabled={!customQuestion.trim() || isAnswering}
                  className="p-3 bg-teal-600 hover:bg-teal-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white rounded-xl transition-colors flex items-center justify-center shadow-sm"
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
