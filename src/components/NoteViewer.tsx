import { useState, useRef, useEffect, useMemo, memo } from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Copy, Type, ArrowDown, ArrowUp, Sparkles, Check, Gamepad2, FileDown, Trash2 } from 'lucide-react';
import { motion, useScroll, useSpring, AnimatePresence } from 'motion/react';
import { exportToPDF } from '../utils/pdfUtils';
import { db } from '../firebase';
import { doc, deleteDoc, collection, query, where, getDocs, writeBatch } from 'firebase/firestore';
import { auth } from '../firebase';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

interface NoteViewerProps {
  id?: string;
  title?: string;
  subject?: string;
  topic?: string;
  content: string;
  onOpenAssistant: () => void;
  onGenerateQuiz: () => void;
  onStartSavedQuiz?: () => void;
  onDelete?: () => void;
  onUpdateContent?: (newContent: string) => void;
  hasSavedQuiz?: boolean;
}

const FONT_SIZES = [12, 14, 16, 18, 20, 22, 24];

// Memoized Markdown component for performance
const MemoizedMarkdown = memo(({ content }: { content: string }) => (
  <Markdown remarkPlugins={[remarkGfm]}>{content}</Markdown>
));

export default function NoteViewer({ id, title, subject, topic, content, onOpenAssistant, onGenerateQuiz, onStartSavedQuiz, onDelete, onUpdateContent, hasSavedQuiz }: NoteViewerProps) {
  const [fontSize, setFontSize] = useState(14);
  const [isFontMenuOpen, setIsFontMenuOpen] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [localContent, setLocalContent] = useState(content);
  
  const contentRef = useRef<HTMLDivElement>(null);
  const fontMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setLocalContent(content);
  }, [content]);

  // Memoize segments for performance
  const segments = useMemo(() => {
    return localContent.split(/(?=### প্রশ্নোত্তর \d+:)/g);
  }, [localContent]);

  const handleDelete = async () => {
    if (!id || !auth.currentUser) return;
    setIsDeleting(true);
    try {
      const batch = writeBatch(db);
      
      // Delete note
      batch.delete(doc(db, 'notes', id));
      
      // Delete associated quizzes
      // IMPORTANT: Must include userId in query to satisfy security rules
      const quizzesQuery = query(
        collection(db, 'quizResults'), 
        where('noteId', '==', id),
        where('userId', '==', auth.currentUser.uid)
      );
      
      const quizzesSnapshot = await getDocs(quizzesQuery);
      quizzesSnapshot.forEach((d) => {
        batch.delete(d.ref);
      });
      
      await batch.commit();
      if (onDelete) onDelete();
      setShowDeleteConfirm(false);
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      console.error("Delete failed:", errorMsg);
      alert(`ডিলিট করতে সমস্যা হয়েছে: ${errorMsg}`);
      // Also throw for system logs
      try {
        handleFirestoreError(error, OperationType.WRITE, `notes/${id}`);
      } catch (e) {
        // Silent throw after alert
      }
    } finally {
      setIsDeleting(false);
    }
  };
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

  const handleExportPDF = async () => {
    setIsExporting(true);
    try {
      await exportToPDF('pdf-export-template', title || 'note');
    } catch (error) {
      console.error("PDF Export failed:", error);
      alert("পিডিএফ তৈরিতে সমস্যা হয়েছে।");
    } finally {
      setIsExporting(false);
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
      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {showDeleteConfirm && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-8 max-w-md w-full"
            >
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-4">নোটটি ডিলিট করতে চান?</h2>
              <p className="text-slate-600 dark:text-slate-400 mb-8 leading-relaxed">
                এই নোটটি এবং এর সাথে সম্পর্কিত সকল কুইজ ডাটা স্থায়ীভাবে ডিলিট হয়ে যাবে। আপনি কি নিশ্চিত?
              </p>
              <div className="flex gap-4">
                <button
                  onClick={() => setShowDeleteConfirm(false)}
                  className="flex-1 px-6 py-3 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl font-bold hover:bg-slate-200 dark:hover:bg-slate-700 transition-all"
                >
                  না, ফিরে যাই
                </button>
                <button
                  onClick={handleDelete}
                  disabled={isDeleting}
                  className="flex-1 px-6 py-3 bg-rose-600 text-white rounded-xl font-bold hover:bg-rose-700 transition-all shadow-lg shadow-rose-600/20 flex items-center justify-center gap-2"
                >
                  {isDeleting ? (
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  ) : (
                    <>
                      <Trash2 className="w-5 h-5" />
                      <span>ডিলিট করুন</span>
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Hidden PDF Export Template */}
      <div className="absolute opacity-0 -z-50 pointer-events-none overflow-hidden h-0">
        <div 
          id="pdf-export-template" 
          style={{ 
            width: '750px', 
            backgroundColor: '#ffffff', 
            color: '#1e293b',
            fontFamily: '"Noto Serif Bengali", serif',
            position: 'relative',
            boxSizing: 'border-box'
          }}
        >
          {/* Inner Content Wrapper with Borders and Margins */}
          <div style={{ padding: '40px 50px' }}>
            {/* Header / Breadcrumb */}
            <div style={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: '8px', 
              fontSize: '12px', 
              color: '#64748b', 
              marginBottom: '20px', 
              fontWeight: 500, 
              borderBottom: '1.5px solid #e2e8f0', 
              paddingBottom: '10px' 
            }}>
              <span style={{ color: '#0ea5e9', fontWeight: 700 }}>BCS PREPARATION</span>
              {subject && (
                <>
                  <span style={{ color: '#cbd5e1' }}>|</span>
                  <span>{subject}</span>
                </>
              )}
              <span style={{ color: '#cbd5e1' }}>|</span>
              <span style={{ color: '#0d9488' }}>{topic || title || 'নোট'}</span>
            </div>

            {/* Banner Title */}
            <div style={{ 
              backgroundColor: '#0ea5e9', 
              padding: '24px 30px', 
              borderRadius: '12px', 
              marginBottom: '35px',
              boxShadow: 'none',
              border: '1px solid #0284c7'
            }}>
              <h1 style={{ 
                fontSize: '28px', 
                fontWeight: 800, 
                color: '#ffffff', 
                lineHeight: 1.3,
                margin: 0,
                textAlign: 'center',
                position: 'relative',
                zIndex: 2
              }}>
                {title || 'নোটের শিরোনাম'}
              </h1>
            </div>

            {/* Content with PDF-specific styling */}
            <div className="pdf-prose">
              <style dangerouslySetInnerHTML={{ __html: `
                .pdf-prose { 
                  color: #334155; 
                  width: 100%;
                  overflow-wrap: break-word;
                  word-wrap: break-word;
                  line-height: 1.7;
                }
                
                .pdf-prose h1, .pdf-prose h2, .pdf-prose h3 { 
                  break-after: avoid-page !important;
                  page-break-after: avoid !important;
                  display: block;
                  width: 100%;
                }
                
                .pdf-prose h1 { 
                  font-size: 24px; 
                  font-weight: 800; 
                  color: #1e3a8a; 
                  margin-top: 35px; 
                  margin-bottom: 20px; 
                  border-bottom: 3px solid #3b82f6;
                  padding-bottom: 10px;
                }
                
                .pdf-prose h2 { 
                  font-size: 20px; 
                  font-weight: 700; 
                  color: #0369a1; 
                  margin-top: 28px; 
                  margin-bottom: 16px; 
                  display: block;
                  padding-left: 12px;
                  border-left: 6px solid #3b82f6;
                }
                
                .pdf-prose h3 { 
                  font-size: 18px; 
                  font-weight: 600; 
                  color: #0284c7; 
                  margin-top: 22px; 
                  margin-bottom: 10px; 
                  padding-left: 4px;
                  border-left: 3px solid #0ea5e9;
                }
                
                .pdf-prose p { 
                  font-size: 14.5px; 
                  margin-bottom: 16px; 
                  line-height: 1.8; 
                  text-align: justify;
                  break-inside: avoid-page !important;
                  page-break-inside: avoid !important;
                  display: block;
                  width: 100%;
                  orphans: 4;
                  widows: 4;
                  background-color: transparent !important;
                }
                
                .pdf-prose ul, .pdf-prose ol { 
                  margin-bottom: 18px; 
                  list-style: none; 
                  padding: 0; 
                }
                
                .pdf-prose li { 
                  position: relative; 
                  padding-left: 24px; 
                  margin-bottom: 10px; 
                  font-size: 14.5px; 
                  line-height: 1.6;
                  break-inside: avoid !important;
                  page-break-inside: avoid !important;
                  orphans: 3;
                  widows: 3;
                }
                
                .pdf-prose li::before { 
                  content: "✓"; 
                  position: absolute; 
                  left: 2px; 
                  top: 0; 
                  color: #10b981;
                  font-weight: bold;
                  font-size: 16px;
                }
                
                .pdf-prose blockquote { 
                  border-left: 6px solid #10b981; 
                  background-color: #f0fdf4 !important; 
                  padding: 18px 24px; 
                  border-radius: 4px 16px 16px 4px; 
                  margin-bottom: 22px; 
                  font-style: normal;
                  color: #065f46;
                  break-inside: avoid !important;
                  page-break-inside: avoid !important;
                  position: relative;
                  isolation: isolate;
                  z-index: 1;
                  box-shadow: none !important;
                }
                
                .pdf-prose table { 
                  width: 100%; 
                  border-collapse: collapse; 
                  margin-bottom: 30px; 
                  border: 1px solid #bfdbfe;
                  overflow: hidden; 
                  break-inside: auto !important;
                  page-break-inside: auto !important;
                  position: relative;
                  isolation: isolate;
                  background-color: #ffffff !important;
                  z-index: 1;
                  box-shadow: none !important;
                  display: table;
                }

                .pdf-prose thead {
                  display: table-header-group !important;
                }

                .pdf-prose tr {
                  break-inside: avoid !important;
                  page-break-inside: avoid !important;
                }
                
                .pdf-prose th { 
                  background-color: #2563eb !important;
                  color: #ffffff; 
                  padding: 14px 18px; 
                  text-align: left; 
                  font-size: 14px; 
                  font-weight: 700;
                  border-bottom: 2px solid #1e3a8a;
                  position: relative;
                  z-index: 2;
                }
                
                .pdf-prose td { 
                  padding: 12px 18px; 
                  border-bottom: 1px solid #e2e8f0; 
                  font-size: 14px; 
                  color: #334155;
                  background-color: #ffffff;
                }
                
                .pdf-prose tr:last-child td { border-bottom: none; }
                .pdf-prose tr:nth-child(even) td { background-color: #f8fafc !important; }
                
                .pdf-prose strong { 
                  color: #1e40af; 
                  font-weight: 800;
                }
                
                .pdf-prose em { 
                  color: #be185d; 
                  font-style: italic; 
                  font-weight: 500; 
                }
                
                .pdf-prose .highlight { 
                  background-color: #fef3c7; 
                  color: #92400e;
                  padding: 2px 8px; 
                  border-radius: 6px; 
                  font-weight: 700; 
                  border: 1px solid #fde68a;
                }
              `}} />
              <Markdown remarkPlugins={[remarkGfm]}>{localContent}</Markdown>
            </div>
            
            {/* Footer */}
            <div style={{ 
              marginTop: '50px', 
              paddingTop: '25px', 
              borderTop: '1px solid #e2e8f0', 
              textAlign: 'center', 
              fontSize: '11px', 
              color: '#94a3b8', 
              fontWeight: 500,
              display: 'flex',
              justifyContent: 'space-between'
            }}>
              <span>© 2026 BCS Preparation Assistant</span>
              <span style={{ color: '#0ea5e9' }}>Keep learning, achieve more.</span>
            </div>
          </div>
        </div>
      </div>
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
          <div className="mb-10 pb-8 border-b-4 border-blue-500/20 dark:border-blue-500/10">
            <h1 className="text-3xl md:text-5xl font-extrabold text-slate-900 dark:text-white leading-tight tracking-tight">
              <span className="text-blue-700 dark:text-blue-400">
                {title}
              </span>
            </h1>
          </div>
        )}

        <div 
          ref={contentRef}
          style={{ fontSize: `${fontSize}px` }}
          className="prose prose-slate dark:prose-invert max-w-none 
            prose-headings:font-bold 
            prose-h1:text-3xl prose-h1:text-blue-700 dark:prose-h1:text-blue-400 prose-h1:bg-blue-50 dark:prose-h1:bg-blue-900/20 prose-h1:py-3 prose-h1:px-5 prose-h1:border-l-8 prose-h1:border-blue-600 prose-h1:rounded-r-xl prose-h1:mb-8 prose-h1:shadow-sm
            prose-h2:text-2xl prose-h2:text-emerald-700 dark:prose-h2:text-emerald-400 prose-h2:mt-12 prose-h2:mb-6 prose-h2:pl-4 prose-h2:border-l-4 prose-h2:border-emerald-500
            prose-h3:text-xl prose-h3:text-blue-600 dark:prose-h3:text-blue-400 prose-h3:mt-8 prose-h3:mb-4
            prose-a:text-emerald-600 dark:prose-a:text-emerald-400 
            prose-blockquote:border-l-8 prose-blockquote:border-emerald-500 prose-blockquote:bg-emerald-50 dark:prose-blockquote:bg-emerald-500/10 prose-blockquote:py-6 prose-blockquote:px-8 prose-blockquote:rounded-r-3xl prose-blockquote:not-italic prose-blockquote:text-emerald-900 dark:prose-blockquote:text-emerald-100 prose-blockquote:shadow-md prose-blockquote:my-10
            prose-strong:text-blue-800 dark:prose-strong:text-blue-300 prose-strong:font-extrabold prose-strong:bg-blue-100 dark:prose-strong:bg-blue-900/40 prose-strong:px-1.5 prose-strong:py-0.5 prose-strong:rounded-md
            prose-em:text-blue-600 dark:prose-em:text-blue-400 prose-em:font-bold prose-em:not-italic prose-em:underline prose-em:decoration-blue-300 dark:prose-em:decoration-blue-700
            prose-li:marker:text-emerald-500 prose-li:marker:font-black
            prose-table:border-2 prose-table:border-blue-200 dark:prose-table:border-blue-800 prose-table:rounded-2xl prose-table:overflow-hidden prose-table:shadow-lg prose-table:my-12
            prose-th:bg-blue-600 dark:prose-th:bg-blue-800 prose-th:text-white prose-th:px-6 prose-th:py-4 prose-th:text-base prose-th:uppercase prose-th:tracking-wider
            prose-td:px-6 prose-td:py-4 prose-td:border-b prose-td:border-blue-100 dark:prose-td:border-blue-800/50"
        >
          {segments.map((segment, index) => {
            if (index === 0) {
              return (
                <div key="original-content" className="relative group/segment">
                  <MemoizedMarkdown content={segment} />
                </div>
              );
            }
            
            const handleRemoveSegment = () => {
              const newSegments = [...segments];
              newSegments.splice(index, 1);
              const newContent = newSegments.join('').trim();
              setLocalContent(newContent);
              if (onUpdateContent) onUpdateContent(newContent);
            };

            return (
              <div key={`segment-${index}`} className="relative group/segment my-12 pt-12 border-t-2 border-dashed border-slate-200 dark:border-slate-800">
                <button
                  onClick={handleRemoveSegment}
                  className="absolute -top-5 right-0 opacity-0 group-hover/segment:opacity-100 transition-opacity p-2.5 bg-rose-100 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400 rounded-xl hover:bg-rose-200 dark:hover:bg-rose-900/50 flex items-center gap-2 text-xs font-black z-10 shadow-sm"
                  title="এই উত্তরটি রিমুভ করুন"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>রিমুভ করুন</span>
                </button>
                <MemoizedMarkdown content={segment} />
              </div>
            );
          })}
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
            className={`p-2 rounded-full transition-all flex items-center justify-center group relative ${isCopied ? 'text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-900/30' : 'text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/30'}`}
            title="Google Docs এ কপি করুন"
          >
            {isCopied ? (
              <Check className="w-4 h-4 scale-110 transition-transform" />
            ) : (
              <Copy className="w-4 h-4 group-hover:scale-110 transition-transform" />
            )}
          </button>

          <button
            onClick={handleExportPDF}
            disabled={isExporting}
            className={`p-2 rounded-full transition-all flex items-center justify-center group relative ${isExporting ? 'opacity-50 cursor-not-allowed' : 'text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-900/30'}`}
            title="PDF ডাউনলোড করুন"
          >
            {isExporting ? (
              <div className="w-4 h-4 border-2 border-slate-400 border-t-transparent rounded-full animate-spin"></div>
            ) : (
              <FileDown className="w-4 h-4 group-hover:scale-110 transition-transform" />
            )}
          </button>

          <button
            onClick={() => setShowDeleteConfirm(true)}
            className="p-2 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-900/30 rounded-full transition-all flex items-center justify-center group relative"
            title="ডিলিট করুন"
          >
            <Trash2 className="w-4 h-4 group-hover:scale-110 transition-transform" />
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
              className="px-3 py-1.5 bg-blue-500 hover:bg-blue-600 text-white rounded-full text-xs font-semibold transition-all flex items-center gap-1.5 shadow-sm group ml-1"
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
