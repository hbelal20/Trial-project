import fs from 'fs';
import { GoogleGenAI } from '@google/genai';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const politicsSubjects = [
  'বাংলাদেশের সংবিধান ও সংশোধনী', 'বাংলাদেশের নির্বাচন ব্যবস্থা', 'বাংলাদেশের রাজনৈতিক দলসমূহ', 'বাংলাদেশের পররাষ্ট্রনীতি', 'বাংলাদেশের স্থানীয় সরকার ব্যবস্থা',
  'বাংলাদেশের মহান মুক্তিযুদ্ধ ও রাজনীতি', 'বঙ্গবন্ধু শেখ মুজিবুর রহমানের রাজনৈতিক জীবন', 'বাংলাদেশের সংসদীয় ব্যবস্থা', 'বাংলাদেশের বিচার ব্যবস্থা', 'বাংলাদেশের প্রশাসনিক কাঠামো',
  'বাংলাদেশের রাজনৈতিক ইতিহাস (১৯৪৭-১৯৭১)', 'বাংলাদেশের রাজনৈতিক ইতিহাস (১৯৭১-বর্তমান)', 'বাংলাদেশের রাজনৈতিক সংকট ও সমাধান', 'বাংলাদেশের রাজনীতিতে ছাত্রসমাজের ভূমিকা', 'বাংলাদেশের রাজনীতিতে গণমাধ্যমের ভূমিকা',
  'আন্তর্জাতিক রাজনীতি ও বিশ্বব্যবস্থা', 'জাতিসংঘ ও আন্তর্জাতিক রাজনীতি', 'মার্কিন যুক্তরাষ্ট্রের রাজনীতি ও নির্বাচন', 'চীনের রাজনীতি ও পররাষ্ট্রনীতি', 'রাশিয়ার রাজনীতি ও পররাষ্ট্রনীতি',
  'মধ্যপ্রাচ্যের রাজনীতি ও সংকট', 'দক্ষিণ এশিয়ার রাজনীতি ও ভূ-রাজনীতি', 'ইউরোপীয় ইউনিয়নের রাজনীতি', 'আন্তর্জাতিক চুক্তি ও প্রটোকল', 'আন্তর্জাতিক রাজনৈতিক সংগঠনসমূহ',
  'স্নায়ুযুদ্ধ ও পরবর্তী বিশ্বরাজনীতি', 'বিশ্বায়নের রাজনীতি', 'আন্তর্জাতিক সন্ত্রাসবাদ ও রাজনীতি', 'পরিবেশ রাজনীতি ও জলবায়ু পরিবর্তন', 'আন্তর্জাতিক রাজনীতিতে শক্তির ভারসাম্য'
];

const vivaSubjects = [
  'নিজ জেলা ও উপজেলা পরিচিতি', 'পঠিত বিষয় ও তার প্রয়োগ', 'মুক্তিযুদ্ধ ও বঙ্গবন্ধু', 'বাংলাদেশের সংবিধান ও প্রশাসন', 'সাম্প্রতিক বাংলাদেশ',
  'সাম্প্রতিক আন্তর্জাতিক বিশ্ব', 'বাংলাদেশের অর্থনীতি ও বাজেট', 'বাংলাদেশের মেগা প্রকল্পসমূহ', 'বাংলাদেশের অর্জন ও পুরস্কার', 'বাংলাদেশের পররাষ্ট্রনীতি ও কূটনীতি',
  'বাংলাদেশের ইতিহাস ও ঐতিহ্য', 'বাংলাদেশের সাহিত্য ও সংস্কৃতি', 'সাধারণ জ্ঞান (বাংলাদেশ)', 'সাধারণ জ্ঞান (আন্তর্জাতিক)', 'মানসিক দক্ষতা ও উপস্থিত বুদ্ধি',
  'চাকরির পদ ও দায়িত্ব-কর্তব্য', 'বাংলাদেশের শিক্ষাব্যবস্থা', 'বাংলাদেশের স্বাস্থ্য খাত', 'বাংলাদেশের কৃষি ও শিল্প', 'বাংলাদেশের তথ্যপ্রযুক্তি খাত',
  'বাংলাদেশের পরিবেশ ও জলবায়ু', 'বাংলাদেশের নারী উন্নয়ন', 'বাংলাদেশের শিশু অধিকার', 'বাংলাদেশের মানবাধিকার পরিস্থিতি', 'বাংলাদেশের দুর্নীতি দমন',
  'বাংলাদেশের সুশাসন ও জবাবদিহিতা', 'বাংলাদেশের ভিশন ২০৪১ ও ডেল্টা প্ল্যান', 'এসডিজি (SDG) ও বাংলাদেশ', 'বাংলাদেশের বৈদেশিক বাণিজ্য', 'বাংলাদেশের রেমিট্যান্স ও প্রবাসী কল্যাণ',
  'বাংলাদেশের পর্যটন শিল্প', 'বাংলাদেশের বিদ্যুৎ ও জ্বালানি খাত', 'বাংলাদেশের যোগাযোগ ব্যবস্থা', 'বাংলাদেশের ক্রীড়াঙ্গন', 'বাংলাদেশের গণমাধ্যম ও সাংবাদিকতা'
];

async function callGeminiWithRetry(fn, retries = 3, delay = 2000) {
  try {
    return await fn();
  } catch (error) {
    const isRateLimit = error?.status === 429 || 
                       error?.code === 429 || 
                       (error?.message && error.message.includes("429")) ||
                       (error?.message && error.message.includes("RESOURCE_EXHAUSTED"));
    
    if (retries > 0 && isRateLimit) {
      console.warn(`Rate limit exceeded. Retrying in ${delay}ms... (${retries} retries left)`);
      await new Promise(resolve => setTimeout(resolve, delay));
      return callGeminiWithRetry(fn, retries - 1, delay * 2);
    }
    throw error;
  }
}

async function generateTopics(subjects) {
  const result = {};
  for (const subject of subjects) {
    console.log(`Generating for ${subject}...`);
    try {
      const response = await callGeminiWithRetry(() => ai.models.generateContent({
        model: 'gemini-3.1-flash-preview',
        contents: `Provide exactly 15 specific sub-topics in Bengali for the subject "${subject}" for BCS and job preparation. Return ONLY a JSON array of strings. Do not include markdown formatting or any other text. Example: ["Topic 1", "Topic 2"]`,
        config: {
          responseMimeType: "application/json",
        }
      }));
      result[subject] = JSON.parse(response.text);
    } catch (e) {
      console.error(`Error for ${subject}:`, e);
      result[subject] = [];
    }
  }
  return result;
}

async function main() {
  if (!fs.existsSync('src/data')) {
    fs.mkdirSync('src/data', { recursive: true });
  }
  console.log('Starting politics topics generation...');
  const politicsTopics = await generateTopics(politicsSubjects);
  fs.writeFileSync('src/data/politicsTopics.json', JSON.stringify(politicsTopics, null, 2));
  
  console.log('Starting viva topics generation...');
  const vivaTopics = await generateTopics(vivaSubjects);
  fs.writeFileSync('src/data/vivaTopics.json', JSON.stringify(vivaTopics, null, 2));
  console.log('Done!');
}

main();
