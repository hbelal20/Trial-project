import { useState, useRef, useEffect } from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Copy, Type, ArrowDown, ArrowUp, Sparkles, Check, Gamepad2 } from 'lucide-react';
import { motion, useScroll, useSpring, AnimatePresence } from 'motion/react';

interface NoteViewerProps {
  title?: string;
  content: string;
  onOpenAssistant: () => void;
  onGenerateQuiz: () => void;
  onStartSavedQuiz?: () => void;
  hasSavedQuiz?: boolean;
}

const FONT_SIZES = [12, 14, 16, 18, 20, 22, 24];

export default function NoteViewer({ title, content, onOpenAssistant, onGenerateQuiz, onStartSavedQuiz, hasSavedQuiz }: NoteViewerProps) {
  const [fontSize, setFontSize] = useState(14);
  const [isFontMenuOpen, setIsFontMenuOpen] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const fontMenuRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 100,
    damping: 30,
    restDelta: 0.001
  });

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (fontMenuRef.current && !fontMenuRef.current.contains(event.target as Node)) {
        setIsFontMenuOpen(false);
      }
    };

    if (isFontMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isFontMenuOpen]);

  const handleCopy = async () => {
    if (!contentRef.current) return;
    try {
      // Try modern Clipboard API for rich text
      if (navigator.clipboard && window.ClipboardItem) {
        const html = contentRef.current.innerHTML;
        const text = contentRef.current.innerText;
        
        const blobHtml = new Blob([html], { type: 'text/html' });
        const blobText = new Blob([text], { type: 'text/plain' });
        
        const data = [new ClipboardItem({
          'text/html': blobHtml,
          'text/plain': blobText,
        })];
        
        await navigator.clipboard.write(data);
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 2000);
        return;
      }
      
      // Fallback for older browsers or iframes without full clipboard access
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(contentRef.current);
      selection?.removeAllRanges();
      selection?.addRange(range);
      
      document.execCommand('copy');
      selection?.removeAllRanges();
      
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy text: ', err);
      // Ultimate fallback
      navigator.clipboard.writeText(content).then(() => {
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 2000);
      }).catch(() => {
        alert('কপি করা সম্ভব হয়নি।');
      });
    }
  };

  const scrollToBottom = () => {
    window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="relative w-full max-w-4xl mx-auto mt-8 mb-32">
      <motion.div
        className="fixed top-0 left-0 right-0 h-1.5 bg-teal-600 origin-left z-50"
        style={{ scaleX }}
      />
      
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 p-8 md:p-12"
      >
        {title && (
          <div className="mb-8 pb-6 border-b border-slate-200 dark:border-slate-800">
            <h1 className="text-3xl md:text-4xl font-bold text-slate-900 dark:text-white leading-tight">
              {title}
            </h1>
          </div>
        )}
        <div 
          ref={contentRef}
          style={{ fontSize: `${fontSize}px` }}
          className="prose prose-slate dark:prose-invert max-w-none prose-headings:font-bold prose-h1:text-3xl prose-h2:text-2xl prose-h3:text-xl prose-a:text-teal-600 dark:prose-a:text-teal-400 prose-blockquote:border-l-4 prose-blockquote:border-teal-500 prose-blockquote:bg-teal-50 dark:prose-blockquote:bg-teal-500/10 prose-blockquote:py-3 prose-blockquote:px-5 prose-blockquote:rounded-r-xl prose-blockquote:not-italic prose-blockquote:text-slate-700 dark:prose-blockquote:text-slate-300 prose-strong:text-teal-700 dark:prose-strong:text-teal-400 prose-li:marker:text-teal-500"
        >
          <Markdown remarkPlugins={[remarkGfm]}>{content}</Markdown>
        </div>
      </motion.div>

      {/* Floating Bottom Toolbar */}
      <motion.div 
        initial={{ opacity: 0, y: 30, scale: 0.9 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ delay: 0.3, type: "spring", stiffness: 300, damping: 25 }}
        className="fixed bottom-24 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md p-1.5 rounded-full shadow-[0_8px_30px_rgb(0,0,0,0.12)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.3)] border border-slate-200/50 dark:border-slate-700/50 transition-all hover:shadow-[0_8px_30px_rgb(0,0,0,0.16)]"
      >
        <div className="flex items-center gap-1 px-2">
          <div className="relative" ref={fontMenuRef}>
            <button
              onClick={() => setIsFontMenuOpen(!isFontMenuOpen)}
              className={`p-2 rounded-full transition-all flex items-center justify-center group relative ${isFontMenuOpen ? 'bg-teal-100 text-teal-700 dark:bg-teal-900/50 dark:text-teal-300' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
              title="ফন্ট সাইজ"
            >
              <Type className="w-4 h-4 group-hover:scale-110 transition-transform" />
            </button>

            <AnimatePresence>
              {isFontMenuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.95 }}
                  transition={{ duration: 0.15 }}
                  className="absolute bottom-full left-1/2 -translate-x-1/2 mb-3 w-28 bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 py-1.5 overflow-hidden"
                >
                  {FONT_SIZES.map((size) => (
                    <button
                      key={size}
                      onClick={() => {
                        setFontSize(size);
                        setIsFontMenuOpen(false);
                      }}
                      className="w-full px-4 py-2 text-left text-sm flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-700/50 text-slate-700 dark:text-slate-300 transition-colors"
                    >
                      <span className="font-medium">{size}px</span>
                      {fontSize === size && <Check className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          
          <button
            onClick={scrollToTop}
            className="p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-all flex items-center justify-center group relative"
            title="উপরে"
          >
            <ArrowUp className="w-4 h-4 group-hover:-translate-y-0.5 transition-transform" />
          </button>

          <button
            onClick={scrollToBottom}
            className="p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-all flex items-center justify-center group relative"
            title="নিচে"
          >
            <ArrowDown className="w-4 h-4 group-hover:translate-y-0.5 transition-transform" />
          </button>

          <button
            onClick={handleCopy}
            className={`p-2 rounded-full transition-all flex items-center justify-center group relative ${isCopied ? 'text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-900/30' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
            title="কপি"
          >
            {isCopied ? (
              <Check className="w-4 h-4 scale-110 transition-transform" />
            ) : (
              <Copy className="w-4 h-4 group-hover:scale-110 transition-transform" />
            )}
          </button>
        </div>

        <div className="w-px h-6 bg-slate-200 dark:bg-slate-700 mx-1"></div>

        <div className="flex items-center gap-1 px-2">
          <button
            onClick={onOpenAssistant}
            className="p-2 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 rounded-full transition-all flex items-center justify-center group relative"
            title="AI Assistant"
          >
            <Sparkles className="w-4 h-4 group-hover:scale-110 transition-transform" />
          </button>

          {hasSavedQuiz ? (
            <div className="flex items-center gap-1">
              <button
                onClick={onStartSavedQuiz}
                className="p-2 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/30 rounded-full transition-all flex items-center justify-center group relative"
                title="সংরক্ষিত কুইজ দিন"
              >
                <Gamepad2 className="w-4 h-4 group-hover:scale-110 transition-transform" />
              </button>
              <button
                onClick={onGenerateQuiz}
                className="p-2 text-purple-600 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-900/30 rounded-full transition-all flex items-center justify-center group relative"
                title="নতুন কুইজ তৈরি করুন"
              >
                <Sparkles className="w-4 h-4 group-hover:scale-110 transition-transform" />
              </button>
            </div>
          ) : (
            <button
              onClick={onGenerateQuiz}
              className="px-3 py-1.5 bg-gradient-to-r from-indigo-500 to-purple-500 hover:from-indigo-600 hover:to-purple-600 text-white rounded-full text-xs font-semibold transition-all flex items-center gap-1.5 shadow-md shadow-indigo-500/20 group ml-1"
              title="কুইজ তৈরি করুন"
            >
              <Gamepad2 className="w-3.5 h-3.5 group-hover:rotate-12 transition-transform" />
              <span>কুইজ</span>
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
}
