import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Play, Settings2, HelpCircle, Clock, AlertTriangle } from 'lucide-react';

interface QuizGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStartQuiz: (numQuestions: number, timeLimit: number, negativeMark: number) => void;
}

export default function QuizGeneratorModal({ isOpen, onClose, onStartQuiz }: QuizGeneratorModalProps) {
  const [numQuestions, setNumQuestions] = useState(10);
  const [timeLimit, setTimeLimit] = useState(10);
  const [negativeMark, setNegativeMark] = useState(0.50);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200 dark:border-slate-700"
        >
          {/* Header */}
          <div className="relative p-6 pb-4 border-b border-slate-100 dark:border-slate-700/50 bg-slate-50/50 dark:bg-slate-800/50">
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500"></div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-900/50 flex items-center justify-center">
                  <Settings2 className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white">কুইজ সেটিংস</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">আপনার পছন্দমতো কুইজ কাস্টমাইজ করুন</p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-700 rounded-full transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="p-6 space-y-8">
            {/* Questions Selection */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-300">
                  <HelpCircle className="w-4 h-4 text-indigo-500" />
                  প্রশ্ন সংখ্যা
                </label>
                <span className="text-sm font-bold text-indigo-600 dark:text-indigo-400">{numQuestions} টি</span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {[10, 20, 30, 50].map((num) => (
                  <button
                    key={num}
                    onClick={() => setNumQuestions(num)}
                    className={`py-2 rounded-xl text-sm font-medium transition-all ${
                      numQuestions === num
                        ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/30 scale-105'
                        : 'bg-slate-100 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>
              <input
                type="range"
                min="5"
                max="50"
                step="5"
                value={numQuestions}
                onChange={(e) => setNumQuestions(Number(e.target.value))}
                className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-600 mt-2"
              />
            </div>

            {/* Time Limit Selection */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-300">
                  <Clock className="w-4 h-4 text-emerald-500" />
                  সময় (মিনিট)
                </label>
                <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">{timeLimit} মি.</span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {[5, 10, 30, 60].map((time) => (
                  <button
                    key={time}
                    onClick={() => setTimeLimit(time)}
                    className={`py-2 rounded-xl text-sm font-medium transition-all ${
                      timeLimit === time
                        ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30 scale-105'
                        : 'bg-slate-100 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {time}
                  </button>
                ))}
              </div>
              <input
                type="range"
                min="5"
                max="60"
                step="5"
                value={timeLimit}
                onChange={(e) => setTimeLimit(Number(e.target.value))}
                className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-emerald-500 mt-2"
              />
            </div>

            {/* Negative Mark Selection */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-300">
                  <AlertTriangle className="w-4 h-4 text-rose-500" />
                  নেগেটিভ মার্ক
                </label>
                <span className="text-sm font-bold text-rose-600 dark:text-rose-400">{negativeMark.toFixed(2)}</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[0.25, 0.33, 0.50].map((mark) => (
                  <button
                    key={mark}
                    onClick={() => setNegativeMark(mark)}
                    className={`py-2 rounded-xl text-sm font-medium transition-all ${
                      negativeMark === mark
                        ? 'bg-rose-500 text-white shadow-md shadow-rose-500/30 scale-105'
                        : 'bg-slate-100 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {mark.toFixed(2)}
                  </button>
                ))}
              </div>
              <input
                type="range"
                min="0.0"
                max="1.0"
                step="0.05"
                value={negativeMark}
                onChange={(e) => setNegativeMark(Number(e.target.value))}
                className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-rose-500 mt-2"
              />
            </div>
          </div>

          {/* Footer */}
          <div className="p-6 pt-0">
            <button
              onClick={() => onStartQuiz(numQuestions, timeLimit, negativeMark)}
              className="w-full py-4 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white rounded-2xl font-bold text-lg shadow-lg shadow-indigo-500/30 transition-all transform hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2"
            >
              <Play className="w-5 h-5 fill-current" />
              কুইজ শুরু করুন
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
