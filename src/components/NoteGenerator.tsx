import { useState, useMemo, useCallback } from 'react';
import { BookOpen, Search, Sparkles, X, List, Landmark, UserCheck, Languages } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { POLITICS_EXTENDED_TOPICS, VIVA_EXTENDED_TOPICS } from '../data/extendedTopics';

const TOOLS = [
  { id: 'subject', label: 'বিষয়ভিত্তিক', icon: BookOpen },
  { id: 'politics', label: 'পলিটিক্স', icon: Landmark },
  { id: 'viva', label: 'ভাইভা প্রস্তুতি', icon: UserCheck },
  { id: 'english', label: 'ইংরেজি শেখা', icon: Languages },
];

const TOPICS_BY_SUBJECT: Record<string, string[]> = {
  'বাংলা ভাষা': [
    'ধ্বনি ও বর্ণ', 'ণত্ব ও ষত্ব বিধান', 'সন্ধি', 'সমাস', 'উপসর্গ', 'অনুসর্গ', 'ধাতু', 'প্রকৃতি ও প্রত্যয়', 'শব্দ প্রকরণ', 'পদ প্রকরণ',
    'বিশেষ্য', 'বিশেষণ', 'সর্বনাম', 'অব্যয়', 'ক্রিয়া', 'ক্রিয়ার কাল', 'কারক ও বিভক্তি', 'বাক্য প্রকরণ', 'বাক্যের রূপান্তর', 'বাচ্য ও বাচ্য পরিবর্তন',
    'উক্তি পরিবর্তন', 'সমার্থক শব্দ', 'বিপরীতার্থক শব্দ', 'দ্বিরুক্ত শব্দ', 'সংখ্যাবাচক শব্দ', 'বচন ও লিঙ্গ', 'পারিভাষিক শব্দ', 'বাগধারা', 'এককথায় প্রকাশ', 'শুদ্ধিকরণ (বানান ও বাক্য)'
  ],
  'বাংলা সাহিত্য': [
    'চর্যাপদ', 'শ্রীকৃষ্ণকীর্তন', 'বৈষ্ণব পদাবলি', 'মঙ্গলকাব্য', 'অনুবাদ সাহিত্য', 'রোমান্টিক প্রণয়োপাখ্যান', 'আরাকান রাজসভায় বাংলা সাহিত্য', 'লোকসাহিত্য', 'ফোর্ট উইলিয়াম কলেজ', 'ঈশ্বরচন্দ্র বিদ্যাসাগর',
    'বঙ্কিমচন্দ্র চট্টোপাধ্যায়', 'মাইকেল মধুসূদন দত্ত', 'মীর মশাররফ হোসেন', 'রবীন্দ্রনাথ ঠাকুর', 'কাজী নজরুল ইসলাম', 'জসীমউদ্দীন', 'বেগম রোকেয়া', 'শরৎচন্দ্র চট্টোপাধ্যায়', 'প্রমথ চৌধুরী', 'জীবনানন্দ দাশ',
    'ফররুখ আহমদ', 'সৈয়দ ওয়ালীউল্লাহ', 'মুনীর চৌধুরী', 'জহির রায়হান', 'শওকত ওসমান', 'আখতারুজ্জামান ইলিয়াস', 'হাসান আজিজুল হক', 'সেলিনা হোসেন', 'ভাষা আন্দোলন ভিত্তিক সাহিত্য', 'মুক্তিযুদ্ধ ভিত্তিক সাহিত্য'
  ],
  'English grammar': [
    'Parts of Speech', 'Nouns and their Classifications', 'Pronouns', 'Adjectives', 'Verbs (Finite & Non-finite)', 'Adverbs', 'Prepositions', 'Conjunctions', 'Articles', 'Tense',
    'Right Forms of Verbs', 'Subject-Verb Agreement', 'Conditionals', 'Modals', 'Phrase and Clause', 'Sentence Structure', 'Transformation of Sentences', 'Voice Change', 'Narration (Direct & Indirect)', 'Degrees of Comparison',
    'Affirmative to Negative', 'Assertive to Interrogative', 'Tag Questions', 'Prefix and Suffix', 'Synonyms', 'Antonyms', 'Idioms and Phrases', 'Appropriate Prepositions', 'Group Verbs', 'Spelling Corrections'
  ],
  'English literature': [
    'Old English Period', 'Middle English Period', 'The Renaissance Period', 'Elizabethan Age', 'Jacobean Age', 'Caroline Age', 'Commonwealth Period', 'The Neoclassical Period', 'The Romantic Period', 'The Victorian Period',
    'The Modern Period', 'The Post-Modern Period', 'William Shakespeare', 'John Milton', 'Alexander Pope', 'Jonathan Swift', 'William Wordsworth', 'S.T. Coleridge', 'John Keats', 'P.B. Shelley',
    'Lord Byron', 'Jane Austen', 'Charles Dickens', 'Thomas Hardy', 'W.B. Yeats', 'T.S. Eliot', 'George Bernard Shaw', 'Ernest Hemingway', 'Robert Frost', 'Literary Terms'
  ],
  'বাংলাদেশ বিষয়াবলি': [
    'প্রাচীন বাংলার ইতিহাস', 'মৌর্য ও গুপ্ত যুগ', 'পাল ও সেন বংশ', 'সুলতানি আমল', 'মুঘল আমল', 'ইউরোপীয়দের আগমন', 'ব্রিটিশ শাসন', 'ভাষা আন্দোলন (১৯৫২)', 'যুক্তফ্রন্ট নির্বাচন (১৯৫৪)', 'ছয় দফা আন্দোলন (১৯৬৬)',
    'আগরতলা ষড়যন্ত্র মামলা', 'ঊনসত্তরের গণঅভ্যুত্থান', 'সত্তরের নির্বাচন', 'মুক্তিযুদ্ধ ও স্বাধীনতা ঘোষণা', 'মুক্তিযুদ্ধের সেক্টর ও সেক্টর কমান্ডার', 'খেতাবপ্রাপ্ত মুক্তিযোদ্ধা', 'বঙ্গবন্ধু শেখ মুজিবুর রহমান', 'বাংলাদেশের সংবিধান', 'প্রশাসনিক কাঠামো', 'জাতীয় সংসদ',
    'স্থানীয় সরকার', 'বাংলাদেশের কৃষি', 'বাংলাদেশের শিল্প', 'বাংলাদেশের অর্থনীতি', 'পঞ্চবার্ষিকী পরিকল্পনা', 'বাংলাদেশের নদ-নদী', 'উপজাতি ও ক্ষুদ্র নৃগোষ্ঠী', 'বাংলাদেশের উৎসব ও সংস্কৃতি', 'বাংলাদেশের খেলাধুলা', 'বাংলাদেশের অর্জন ও পুরস্কার'
  ],
  'আন্তর্জাতিক বিষয়াবলি': [
    'প্রথম বিশ্বযুদ্ধ', 'দ্বিতীয় বিশ্বযুদ্ধ', 'স্নায়ুযুদ্ধ (Cold War)', 'জাতিসংঘ ও এর অঙ্গসংস্থা', 'বিশ্বব্যাংক ও আইএমএফ', 'ইউরোপীয় ইউনিয়ন (EU)', 'সার্ক (SAARC)', 'আসিয়ান (ASEAN)', 'ওআইসি (OIC)', 'ন্যাটো (NATO)',
    'জি-৭ (G-7) ও জি-২০ (G-20)', 'ব্রিকস (BRICS)', 'আন্তর্জাতিক চুক্তি ও প্রটোকল', 'জলবায়ু পরিবর্তন ও সম্মেলন', 'মধ্যপ্রাচ্য সংকট', 'ফিলিস্তিন-ইসরায়েল দ্বন্দ্ব', 'রাশিয়া-ইউক্রেন যুদ্ধ', 'মার্কিন যুক্তরাষ্ট্রের নির্বাচন ব্যবস্থা', 'চীনের অর্থনীতি ও রাজনীতি', 'বৈশ্বিক সূচক ও রিপোর্ট',
    'আন্তর্জাতিক প্রণালি', 'বিশ্বের গুরুত্বপূর্ণ সীমারেখা', 'বিখ্যাত দ্বীপ ও সাগর', 'বিশ্বের প্রধান নদ-নদী', 'আন্তর্জাতিক রাজধানী ও মুদ্রা', 'বিশ্বের পার্লামেন্টসমূহ', 'আন্তর্জাতিক পুরস্কার (নোবেল)', 'বিশ্ব স্বাস্থ্য সংস্থা (WHO)', 'আন্তর্জাতিক পরিবেশবাদী সংগঠন', 'বৈশ্বিক বাণিজ্য ও শুল্ক'
  ],
  'ভূগোল, পরিবেশ ও দুর্যোগ ব্যবস্থাপনা': [
    'সৌরজগৎ ও পৃথিবী', 'পৃথিবীর অক্ষাংশ ও দ্রাঘিমাংশ', 'পৃথিবীর গতি (আহ্নিক ও বার্ষিক)', 'বায়ুমণ্ডল ও এর স্তরবিন্যাস', 'বারিমণ্ডল ও সমুদ্রস্রোত', 'জোয়ার-ভাটা', 'শিলা ও খনিজ', 'ভূমিকম্প ও সুনামি', 'আগ্নেয়গিরি', 'মহাদেশ ও মহাসাগর',
    'বাংলাদেশের ভৌগোলিক অবস্থান ও সীমানা', 'বাংলাদেশের ভূপ্রকৃতি', 'বাংলাদেশের জলবায়ু', 'বাংলাদেশের মৃত্তিকা', 'বাংলাদেশের বনাঞ্চল', 'বাংলাদেশের খনিজ সম্পদ', 'বৈশ্বিক উষ্ণায়ন ও গ্রিনহাউস প্রভাব', 'ওজোন স্তর ক্ষয়', 'পরিবেশ দূষণ (বায়ু, পানি, মাটি)', 'দুর্যোগ ব্যবস্থাপনা চক্র',
    'ঘূর্ণিঝড় ও জলোচ্ছ্বাস', 'বন্যা ও খরা', 'নদীভাঙন', 'ভূমিকম্প প্রস্তুতি', 'সুনামি সতর্কতা', 'পরিবেশ সংরক্ষণ আইন', 'আন্তর্জাতিক পরিবেশ চুক্তি', 'কিয়োটো প্রটোকল ও প্যারিস চুক্তি', 'দুর্যোগ প্রশমন কৌশল', 'বাংলাদেশের দুর্যোগ ব্যবস্থাপনা'
  ],
  'সাধারণ বিজ্ঞান': [
    'ভৌত রাশি ও পরিমাপ', 'বল ও গতি', 'কাজ, ক্ষমতা ও শক্তি', 'মহাকর্ষ ও অভিকর্ষ', 'পদার্থের অবস্থা ও চাপ', 'তাপ ও তাপমাত্রা', 'শব্দ ও তরঙ্গ', 'আলো ও এর প্রকৃতি', 'স্থির তড়িৎ ও চল তড়িৎ', 'চুম্বকত্ব',
    'পরমাণুর গঠন', 'এসিড, ক্ষারক ও লবণ', 'ধাতু ও অধাতু', 'কার্বন ও এর যৌগ', 'দৈনন্দিন জীবনে রসায়ন', 'কোষ ও কোষ বিভাজন', 'পরিপাকতন্ত্র', 'রক্ত ও রক্ত সঞ্চালন', 'শ্বসনতন্ত্র', 'রেচনতন্ত্র',
    'স্নায়ুতন্ত্র ও হরমোন', 'ভিটামিন ও পুষ্টি', 'ভাইরাস ও ব্যাকটেরিয়া', 'সংক্রামক রোগ ও প্রতিকার', 'সালোকসংশ্লেষণ', 'উদ্ভিদ ও প্রাণীর প্রজনন', 'বংশগতি ও বিবর্তন', 'আধুনিক বিজ্ঞান ও প্রযুক্তি', 'মহাকাশ বিজ্ঞান', 'রোগ নির্ণয় ও চিকিৎসা প্রযুক্তি'
  ],
  'কম্পিউটার ও তথ্যপ্রযুক্তি': [
    'কম্পিউটারের ইতিহাস ও প্রজন্ম', 'কম্পিউটারের প্রকারভেদ', 'হার্ডওয়্যার ও ইনপুট-আউটপুট ডিভাইস', 'সিপিইউ (CPU) ও মাইক্রোপ্রসেসর', 'মেমোরি ও স্টোরেজ ডিভাইস', 'সফটওয়্যার ও এর প্রকারভেদ', 'অপারেটিং সিস্টেম', 'ডেটা রিপ্রেজেন্টেশন ও নাম্বার সিস্টেম', 'লজিক গেট ও বুলিয়ান অ্যালজেবরা', 'কম্পিউটার নেটওয়ার্ক (LAN, MAN, WAN)',
    'টপোলজি', 'ইন্টারনেট ও ওয়ার্ল্ড ওয়াইড ওয়েব (WWW)', 'ই-মেইল ও ব্রাউজার', 'ক্লাউড কম্পিউটিং', 'ডেটাবেস ম্যানেজমেন্ট সিস্টেম (DBMS)', 'সাইবার ক্রাইম ও সাইবার সিকিউরিটি', 'ম্যালওয়্যার ও অ্যান্টিভাইরাস', 'ই-কমার্স ও ই-গভর্ন্যান্স', 'আর্টিফিশিয়াল ইন্টেলিজেন্স (AI)', 'ইন্টারনেট অফ থিংস (IoT)',
    'রোবোটিক্স', 'ব্লকচেইন প্রযুক্তি', 'মোবাইল কমিউনিকেশন (3G, 4G, 5G)', 'সোশ্যাল মিডিয়া', 'তথ্যপ্রযুক্তি আইন', 'ওয়্যারলেস কমিউনিকেশন', 'বিগ ডেটা অ্যানালিটিক্স', 'ভার্চুয়াল রিয়েলিটি (VR)', 'অগমেন্টেড রিয়েলিটি (AR)', 'আইটি প্রফেশন ও ক্যারিয়ার'
  ],
  'গাণিতিক যুক্তি': [
    'বাস্তব সংখ্যা', 'ল.সা.গু ও গ.সা.গু', 'শতকরা', 'সরল ও যৌগিক মুনাফা', 'অনুপাত ও সমানুপাত', 'লাভ-ক্ষতি', 'ঐকিক নিয়ম', 'গড়', 'সময় ও কাজ', 'দূরত্ব ও গতিবেগ',
    'নল ও চৌবাচ্চা', 'নৌকা ও স্রোত', 'বয়স সংক্রান্ত সমস্যা', 'মিশ্রণ', 'বীজগণিতীয় সূত্রাবলি', 'বহুপদী উৎপাদক', 'সরল ও দ্বিখাত সমীকরণ', 'অসমতা', 'সূচক ও লগারিদম', 'ধারা (সমান্তর ও গুণোত্তর)',
    'সেট ও ভেনচিত্র', 'বিন্যাস ও সমাবেশ', 'সম্ভাব্যতা', 'রেখা, কোণ ও ত্রিভুজ', 'চতুর্ভুজ ও বহুভুজ', 'বৃত্ত', 'পরিমিতি (ক্ষেত্রফল ও আয়তন)', 'ত্রিকোণমিতি', 'স্থানাঙ্ক জ্যামিতি', 'ঘড়ি ও ক্যালেন্ডার সংক্রান্ত সমস্যা'
  ],
  'মানসিক দক্ষতা': [
    'ভাষাগত যৌক্তিক বিচার', 'সমার্থক ও বিপরীত শব্দ (যুক্তি)', 'এনালজি (Analogy)', 'বর্ণ ও সংখ্যা সিরিজ', 'লুপ্ত সংখ্যা নির্ণয়', 'সম্পর্ক বা রক্তসম্পর্ক নির্ণয়', 'দিক ও দূরত্ব নির্ণয়', 'ঘড়ি ও সময় সংক্রান্ত যুক্তি', 'ক্যালেন্ডার ও তারিখ', 'ভেনচিত্রের সাহায্যে যুক্তি',
    'গাণিতিক সংকেত ও চিহ্ন', 'বিন্যাস ও ক্রম', 'চিত্র ও জ্যামিতিক প্যাটার্ন', 'আয়নায় প্রতিবিম্ব', 'পানিতে প্রতিবিম্ব', 'পেপার ফোল্ডিং ও কাটিং', 'ছক্কা বা ডাইস (Dice)', 'ম্যাট্রিক্স পাজল', 'সিদ্ধান্ত গ্রহণ (Decision Making)', 'বিবৃতি ও অনুমান',
    'বিবৃতি ও উপসংহার', 'কারণ ও ফলাফল', 'সত্য-মিথ্যা যাচাই', 'কোডিং ও ডিকোডিং', 'অড ম্যান আউট (Odd Man Out)', 'শব্দ সাজানো (Alphabetical Order)', 'সিটিং অ্যারেঞ্জমেন্ট', 'পাজল টেস্ট', 'ডেটা সাফিসিয়েন্সি', 'ক্রিটিক্যাল থিংকিং'
  ],
  'নৈতিকতা, মূল্যবোধ ও সুশাসন': [
    'মূল্যবোধের ধারণা ও উপাদান', 'মূল্যবোধের প্রকারভেদ', 'নৈতিকতার ধারণা ও উৎস', 'পেশাগত নৈতিকতা', 'সামাজিক মূল্যবোধ ও অবক্ষয়', 'সুশাসনের ধারণা ও বৈশিষ্ট্য', 'সুশাসনের উপাদান', 'সুশাসন ও গণতন্ত্র', 'সুশাসন ও জবাবদিহিতা', 'সুশাসন ও স্বচ্ছতা',
    'আইনের শাসন', 'মানবাধিকার ও সুশাসন', 'ই-গভর্ন্যান্স ও সুশাসন', 'নাগরিকের অধিকার ও কর্তব্য', 'তথ্য অধিকার আইন', 'দুর্নীতি দমন কমিশন (দুদক)', 'জাতীয় শুদ্ধাচার কৌশল', 'সিভিল সোসাইটি বা সুশীল সমাজ', 'আমলাতন্ত্র ও সুশাসন', 'বিকেন্দ্রীকরণ ও স্থানীয় সরকার',
    'সুশাসনে গণমাধ্যমের ভূমিকা', 'রাজনৈতিক দল ও সুশাসন', 'নির্বাচন কমিশন ও সুশাসন', 'ন্যায়পাল (Ombudsman)', 'সুশাসনে বাধা ও উত্তরণের উপায়', 'বিশ্বব্যাংকের দৃষ্টিতে সুশাসন', 'ইউএনডিপি (UNDP) ও সুশাসন', 'প্লেটো ও অ্যারিস্টটলের নৈতিক দর্শন', 'কান্ট ও মিলের নৈতিক তত্ত্ব', 'বাংলাদেশের সংবিধানে সুশাসন ও নৈতিকতা'
  ]
};

const REGULAR_SUBJECTS = Object.keys(TOPICS_BY_SUBJECT);
const POLITICS_SUBJECTS = Object.keys(POLITICS_EXTENDED_TOPICS);
const VIVA_SUBJECTS = Object.keys(VIVA_EXTENDED_TOPICS);

interface NoteGeneratorProps {
  onGenerate: (subject: string, topic: string, toolType: string) => void;
  isGenerating: boolean;
}

export default function NoteGenerator({ onGenerate, isGenerating }: NoteGeneratorProps) {
  const [activeTool, setActiveTool] = useState('subject');
  const [subject, setSubject] = useState(REGULAR_SUBJECTS[0]);
  const [topic, setTopic] = useState('');
  const [isCustom, setIsCustom] = useState(false);
  const [showTopicModal, setShowTopicModal] = useState(false);
  const [customTopics, setCustomTopics] = useState<Record<string, string[]>>(() => {
    try {
      const saved = localStorage.getItem('customTopics');
      return saved ? JSON.parse(saved) : {};
    } catch (e) {
      return {};
    }
  });

  const handleToolChange = useCallback((toolId: string) => {
    setActiveTool(toolId);
    setTopic('');
    if (toolId === 'subject') {
      setSubject(REGULAR_SUBJECTS[0]);
    } else if (toolId === 'politics') {
      setSubject(POLITICS_SUBJECTS[0]);
    } else if (toolId === 'viva') {
      setSubject(VIVA_SUBJECTS[0]);
    } else {
      setSubject('English Learning Tool');
    }
  }, []);

  const currentTopics = useMemo(() => {
    let baseTopics: string[] = [];
    if (activeTool === 'politics') baseTopics = POLITICS_EXTENDED_TOPICS[subject] || [];
    else if (activeTool === 'viva') baseTopics = VIVA_EXTENDED_TOPICS[subject] || [];
    else baseTopics = TOPICS_BY_SUBJECT[subject] || [];

    const custom = customTopics[subject] || [];
    return Array.from(new Set([...baseTopics, ...custom]));
  }, [activeTool, subject, customTopics]);

  const currentSubjects = useMemo(() => {
    if (activeTool === 'politics') return POLITICS_SUBJECTS;
    if (activeTool === 'viva') return VIVA_SUBJECTS;
    return REGULAR_SUBJECTS;
  }, [activeTool]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTopic = topic.trim();
    if (!trimmedTopic) return;

    if (activeTool !== 'english') {
      if (!currentTopics.includes(trimmedTopic)) {
        const updatedCustomTopics = { ...customTopics };
        if (!updatedCustomTopics[subject]) {
          updatedCustomTopics[subject] = [];
        }
        if (!updatedCustomTopics[subject].includes(trimmedTopic)) {
          updatedCustomTopics[subject].push(trimmedTopic);
          setCustomTopics(updatedCustomTopics);
          localStorage.setItem('customTopics', JSON.stringify(updatedCustomTopics));
        }
      }
    }

    onGenerate(subject, trimmedTopic, activeTool);
  };

  const handleSubjectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSubject(e.target.value);
    setShowTopicModal(true);
  };

  const handleTopicSelect = (selectedTopic: string) => {
    setTopic(selectedTopic);
    setShowTopicModal(false);
    onGenerate(subject, selectedTopic, activeTool);
  };

  const getCurrentSubjects = () => {
    if (activeTool === 'politics') return POLITICS_SUBJECTS;
    if (activeTool === 'viva') return VIVA_SUBJECTS;
    return REGULAR_SUBJECTS;
  };

  return (
    <>
      <div className="w-full max-w-2xl mx-auto mb-8">
        <div className="grid grid-cols-4 gap-2 sm:gap-4">
          {TOOLS.map(tool => (
            <button
              key={tool.id}
              onClick={() => handleToolChange(tool.id)}
              className={`p-2 sm:p-3 rounded-xl border flex flex-col items-center justify-center gap-1.5 sm:gap-2 transition-all ${
                activeTool === tool.id 
                  ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/20 dark:border-indigo-500 dark:text-indigo-300 shadow-sm scale-105' 
                  : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:shadow-sm dark:bg-slate-800 dark:border-slate-700 dark:text-slate-400 dark:hover:border-indigo-500/50'
              }`}
            >
              <div className={`p-1.5 sm:p-2 rounded-lg ${activeTool === tool.id ? 'bg-indigo-100 dark:bg-indigo-900/50' : 'bg-slate-50 dark:bg-slate-700/50'}`}>
                <tool.icon className={`w-5 h-5 sm:w-6 sm:h-6 ${activeTool === tool.id ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-500 dark:text-slate-400'}`} />
              </div>
              <span className="text-[10px] sm:text-xs font-semibold text-center leading-tight">{tool.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="w-full max-w-2xl mx-auto p-6 bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 mb-24">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-3 bg-teal-100 dark:bg-teal-500/20 rounded-xl text-teal-600 dark:text-teal-400">
            {activeTool === 'subject' && <BookOpen className="w-6 h-6" />}
            {activeTool === 'politics' && <Landmark className="w-6 h-6" />}
            {activeTool === 'viva' && <UserCheck className="w-6 h-6" />}
            {activeTool === 'english' && <Languages className="w-6 h-6" />}
          </div>
          <div>
            <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
              {activeTool === 'subject' && 'নতুন নোট তৈরি করুন'}
              {activeTool === 'politics' && 'পলিটিক্স নোট তৈরি করুন'}
              {activeTool === 'viva' && 'ভাইভা প্রস্তুতি নোট'}
              {activeTool === 'english' && 'ইংরেজি শিখুন'}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {activeTool === 'subject' && 'সিলেবাস অনুযায়ী বিষয় ও টপিক নির্বাচন করুন'}
              {activeTool === 'politics' && 'বাংলাদেশ ও আন্তর্জাতিক রাজনীতির গুরুত্বপূর্ণ টপিক'}
              {activeTool === 'viva' && '৯ম-১৩তম গ্রেড ভাইভা প্রস্তুতির জন্য'}
              {activeTool === 'english' && 'যেকোনো ইংরেজি আর্টিকেল বা টেক্সট থেকে শিখুন'}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {activeTool !== 'english' && (
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300">বিষয় নির্বাচন করুন</label>
              <select
                value={subject}
                onChange={handleSubjectChange}
                className="w-full p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none transition-all text-slate-900 dark:text-white"
              >
                {currentSubjects.map((sub) => (
                  <option key={sub} value={sub}>{sub}</option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                {activeTool === 'english' ? 'আর্টিকেল লিংক বা টেক্সট' : 'টপিক'}
              </label>
              {activeTool !== 'english' && (
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => setShowTopicModal(true)}
                    className="text-xs text-teal-600 dark:text-teal-400 hover:underline flex items-center gap-1 font-medium"
                  >
                    <List className="w-3.5 h-3.5" />
                    {subject} এর টপিক দেখুন
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsCustom(!isCustom)}
                    className="text-xs text-slate-500 dark:text-slate-400 hover:underline"
                  >
                    {isCustom ? 'সাধারণ টপিক' : 'কাস্টম টপিক লিখুন'}
                  </button>
                </div>
              )}
            </div>

            {isCustom || activeTool === 'english' ? (
              <div className="relative">
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder={activeTool === 'english' ? "এখানে ইংরেজি টেক্সট বা লিংক পেস্ট করুন..." : "আপনার পছন্দের টপিক লিখুন..."}
                  className="w-full p-3 pl-10 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none transition-all text-slate-900 dark:text-white placeholder-slate-400"
                />
                <Search className="absolute left-3 top-3.5 w-5 h-5 text-slate-400" />
              </div>
            ) : (
              <div className="relative">
                <select
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none transition-all text-slate-900 dark:text-white appearance-none"
                >
                  <option value="" disabled>টপিক নির্বাচন করুন</option>
                  {currentTopics.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
                <div className="absolute inset-y-0 right-3 flex items-center pointer-events-none">
                  <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </div>
            )}
          </div>

          <div className="fixed bottom-0 left-0 right-0 px-4 pb-24 pt-12 z-40 pointer-events-none flex justify-center bg-gradient-to-t from-slate-50 via-slate-50/80 dark:from-slate-900 dark:via-slate-900/80 to-transparent">
            <div className="w-full max-w-2xl pointer-events-auto">
              <button
                type="submit"
                disabled={!topic.trim() || isGenerating}
                className="w-full py-3.5 px-4 bg-teal-600 hover:bg-teal-700 text-white rounded-2xl font-medium transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed shadow-xl shadow-teal-500/20"
              >
                {isGenerating ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>নোট তৈরি হচ্ছে...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5" />
                    <span>নোট তৈরি করুন</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>

      <AnimatePresence>
        {showTopicModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl w-full max-w-2xl max-h-[80vh] flex flex-col overflow-hidden border border-slate-200 dark:border-slate-700"
            >
              <div className="p-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/50">
                <div>
                  <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                    {subject}
                  </h3>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    যেকোনো একটি টপিক নির্বাচন করুন
                  </p>
                </div>
                <button
                  onClick={() => setShowTopicModal(false)}
                  className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              <div className="p-4 overflow-y-auto flex-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {currentTopics.map((t) => (
                    <button
                      key={t}
                      onClick={() => handleTopicSelect(t)}
                      className={`p-3 text-left rounded-xl border transition-all text-sm ${
                        topic === t
                          ? 'border-teal-500 bg-teal-50 text-teal-700 dark:bg-teal-500/20 dark:border-teal-500 dark:text-teal-300'
                          : 'border-slate-200 dark:border-slate-700 hover:border-teal-300 hover:bg-slate-50 dark:hover:bg-slate-700/50 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
