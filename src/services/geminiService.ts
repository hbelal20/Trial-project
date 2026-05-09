import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

async function callGeminiWithRetry<T>(
  fn: () => Promise<T>,
  retries = 3,
  delay = 2000
): Promise<T> {
  try {
    return await fn();
  } catch (error: any) {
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

const NUMBERING_INSTRUCTION = `
**নাম্বারিং সংক্রান্ত বিশেষ নির্দেশনা:**
যেকোনো রিপোর্ট বা পয়েন্টে যদি ক্রমিক নাম্বার থাকে, তবে তা অবশ্যই বাংলা সংখ্যায় (যেমন: ১, ২, ৩...) হতে হবে। কখনোই ইংরেজি সংখ্যা (1, 2, 3...) ব্যবহার করবেন না।
কখনো সব পয়েন্ট একসাথে বা একই প্যারাগ্রাফে লিখবেন না। প্রতিটি পয়েন্ট নতুন লাইনে শুরু হবে এবং পয়েন্টগুলোর মাঝে ফাঁকা জায়গা থাকবে।`;

/**
 * Attempts to repair a truncated JSON string by closing open quotes, brackets, and braces.
 */
function repairTruncatedJson(str: string): string {
  try {
    JSON.parse(str);
    return str;
  } catch (e) {
    let repaired = str.trim();
    
    // Check for unmatched quotes first
    let quoteCount = 0;
    let escaped = false;
    for (let i = 0; i < repaired.length; i++) {
      if (repaired[i] === '\\' && !escaped) {
        escaped = true;
      } else {
        if (repaired[i] === '"' && !escaped) {
          quoteCount++;
        }
        escaped = false;
      }
    }
    
    // If odd number of quotes, close the last one
    if (quoteCount % 2 === 1) {
      repaired += '"';
    }
    
    // Close open braces/brackets using a stack
    const stack: string[] = [];
    let inString = false;
    escaped = false;
    
    for (let i = 0; i < repaired.length; i++) {
      const char = repaired[i];
      if (char === '"' && !escaped) {
        inString = !inString;
      }
      
      if (!inString) {
        if (char === '{') stack.push('}');
        if (char === '[') stack.push(']');
        if (char === '}' && stack[stack.length - 1] === '}') stack.pop();
        if (char === ']' && stack[stack.length - 1] === ']') stack.pop();
      }
      
      if (char === '\\' && !escaped) {
        escaped = true;
      } else {
        escaped = false;
      }
    }
    
    while (stack.length > 0) {
      repaired += stack.pop();
    }
    
    return repaired;
  }
}

function extractJson(raw: string): string {
  let jsonStr = raw.trim();
  const firstBracket = jsonStr.indexOf('[');
  const firstBrace = jsonStr.indexOf('{');
  
  let start = -1;
  if (firstBracket !== -1 && (firstBrace === -1 || firstBracket < firstBrace)) {
    start = firstBracket;
  } else {
    start = firstBrace;
  }

  if (start !== -1) {
    const lastBracket = jsonStr.lastIndexOf(']');
    const lastBrace = jsonStr.lastIndexOf('}');
    const end = Math.max(lastBracket, lastBrace);
    
    if (end > start) {
      jsonStr = jsonStr.substring(start, end + 1);
    } else {
      // Possible truncation, just take from start
      jsonStr = jsonStr.substring(start);
    }
  } else {
    // Remove markdown code blocks if present
    jsonStr = jsonStr.replace(/```json/g, '').replace(/```/g, '').trim();
  }
  
  return repairTruncatedJson(jsonStr);
}

export async function generateNote(topic: string, subject: string, language: string = 'Bengali'): Promise<{ title: string, content: string }> {
  let prompt = "";
  if (subject === "English" || subject === "ইংরেজি") {
    prompt = `
আপনি বাংলাদেশের সরকারি চাকরির (বিশেষ করে ৯ম ও ১০ম গ্রেড, পিএসসি নন-ক্যাডার, বিসিএস এবং অন্যান্য প্রথম শ্রেণীর জব) প্রস্তুতির জন্য একজন বিশেষজ্ঞ মেন্টর এবং প্রশ্ন বিশ্লেষক। 
আপনার কাজ হলো ইংরেজি গ্রামার বা লিটারেচারের "${topic}" টপিকটি অত্যন্ত সহজ এবং পরীক্ষার উপযোগী করে বুঝিয়ে বলা। 

**আপনার উত্তরের বিশেষ বৈশিষ্ট্য হবে:**
- আপনার উত্তরটি অত্যন্ত বিস্তারিত হতে হবে (নূন্যতম ২০০০ শব্দের একটি বিশাল মাস্টার-নোট)। কোনো গুরুত্বপূর্ণ তথ্য বাদ দেওয়া যাবে না। কনটেন্টটি অবশ্যই দীর্ঘ এবং অত্যন্ত গভীর হতে হবে।
- উত্তরের প্রতিটি সেকশন যেন একটি প্রিমিয়াম কালারফুল প্যামপ্লেটের মতো দেখায়।
- গুরুত্বপূর্ণ শব্দ বা বাক্যগুলো **বোল্ড** করে দিন।
- গুরুত্বপূর্ণ পয়েন্ট এবং ব্যাখ্যাগুলোতে অবশ্যই উপযুক্ত কালার কোড বা হাইলাইট ব্যবহার করতে হবে (মার্কডাউন ফরম্যাটে)।
- প্রয়োজনীয় ক্ষেত্রে আকর্ষণীয় টেবিল (Table) ব্যবহার করুন তথ্য উপস্থাপনের জন্য। টেবিলের হেডার এবং গুরুত্বপূর্ণ সেলগুলো হাইলাইট করুন।
- গুরুত্বপূর্ণ তথ্য, সতর্কতা বা নোট দেওয়ার জন্য ব্লকবক্স বা কোট (> ) ব্যবহার করুন।
- ভুল এবং সঠিকব্যাখ্যার ক্ষেত্রে বিশেষ রং বা ইমোজি ব্যবহার করে পার্থক্য বুঝিয়ে দিন।
- নোটটি যেন দেখতে অত্যন্ত পেশাদার, ক্রিয়েটিভ এবং দৃষ্টিনন্দন (Colorful layout) হয়।

${NUMBERING_INSTRUCTION}
 
নোটের কাঠামো (অবশ্যই মার্কডাউন ফরম্যাটে হতে হবে):
1. **মূল আলোচনা:** টপিকের বিস্তারিত ব্যাখ্যা। বুলেট পয়েন্ট, সাব-হেডিং এবং প্রয়োজনে টেবিল ব্যবহার করে অত্যন্ত গভীরভাবে লিখুন। ৯ম-১০ম গ্রেডের স্ট্যান্ডার্ড অনুযায়ী সকল সম্ভাব্য তথ্য দিন।
2. **💡 শর্ট টেকনিক বা মনে রাখার উপায়:** সহজে মনে রাখার জন্য শর্টকাট বা বিশেষ নিয়ম। এটি অত্যন্ত বিস্তারিতভাবে এবং অনেকগুলো উদাহরণসহ ব্যাখ্যা করুন। প্রয়োজনে ছক বা ছন্দ ব্যবহার করুন।
3. **⚠️ সাধারণ ভুলভ্রান্তি (Common Mistakes):** পরীক্ষার্থীরা সাধারণত যে বিষয়গুলোতে বেশি ভুল করে থাকে এবং তার সঠিক ব্যাখ্যা। এটি বিশেষভাবে নোটিশ করে (ব্লককোট \`> \` ব্যবহার করে) হাইলাইট করুন।
4. **চমকপ্রদ তথ্য (Bonus Facts):** এমন কিছু তথ্য যা জানলে অন্য পরীক্ষার্থীদের থেকে এক ধাপ এগিয়ে থাকা যাবে। এটি একটি আলাদা রঙিন বক্সের মতো (ব্লককোট) আকারে উপস্থাপন করুন।
5. **বিগত সালের প্রশ্নের ধরন ও বিশ্লেষণ:** এই টপিক থেকে ৯ম-১০ম গ্রেডের পরীক্ষায় সাধারণত কী ধরনের প্রশ্ন আসে তার গভীর ধারণা এবং একটি রঙিন টেবিলের মাধ্যমে প্রশ্নের ধরন ও সংখ্যা বিশ্লেষণ করুন।
৬. **অনুবাদ:** পুরো টেক্সটটির একটি অত্যন্ত সাবলীল এবং মার্জিত বাংলা অনুবাদ।
৭. **গ্রামার ও অনুবাদের নিয়ম:** পুরো টেক্সটটিতে ব্যবহৃত গুরুত্বপূর্ণ ইংরেজি গ্রামার রুলস, অনুবাদের নিয়ম বা ইডিয়ম (Idioms/Phrases) সম্পর্কে অত্যন্ত বিস্তারিত আলোচনা করুন।

${NUMBERING_INSTRUCTION}

সম্পূর্ণ উত্তরটি একটি JSON অবজেক্ট হিসেবে প্রদান করুন যাতে "title" এবং "content" ফিল্ড থাকে। content ফিল্ডে সম্পূর্ণ মার্কডাউন টেক্সট থাকবে।
`;
  } else {
    prompt = `
আপনি বাংলাদেশের সরকারি চাকরির (বিশেষ করে ৯ম ও ১০ম গ্রেড, পিএসসি নন-ক্যাডার, বিসিএস এবং অন্যান্য প্রথম শ্রেণীর জব) প্রস্তুতির জন্য একজন বিশেষজ্ঞ মেন্টর এবং প্রশ্ন বিশ্লেষক। 
আপনার কাজ হলো "${subject}" বিষয়ের অন্তর্গত "${topic}" টপিকের উপর একটি অত্যন্ত মানসম্মত, প্রতিযোগিতামূলক এবং পূর্ণাঙ্গ মাস্টার-নোট তৈরি করা।

 নির্দেশনা:
- আপনার উত্তরটি অত্যন্ত বিস্তারিত হতে হবে (নূন্যতম ২০০০ শব্দের একটি বিশাল মাস্টার-নোট)। বিষয়টির গভীর বিশ্লেষন, প্রেক্ষাপট এবং সকল সম্ভাব্য তথ্য অন্তর্ভুক্ত করুন। কোনোভাবেই সংক্ষিপ্ত করবেন না।
- ৯ম ও ১০ম গ্রেডের সরকারি চাকরির পরীক্ষার বিগত সালের প্রশ্ন প্যাটার্ন এবং প্রশ্নের গভীরতা (depth) বিশ্লেষণ করে নোটের কনটেন্ট তৈরি করুন।
- আপনার উত্তরটি হতে হবে অত্যন্ত **ক্রিয়েটিভ, সৃজনশীল এবং কালারফুল**। এটি যেন একটি প্রিমিয়াম নোটের মতো দেখায়।
- গুরুত্বপূর্ণ শব্দ বা বাক্যগুলো অবশ্যই **বোল্ড** করে দিন।
- গুরুত্বপূর্ণ পয়েন্ট এবং ডেটাগুলোতে কালারফুল হাইলাইট (মার্কডাউন অনুযায়ী) ব্যবহার করুন।
- প্রয়োজনীয় স্থানে আধুনিক, ক্লিন এবং কালারফুল টেবিল (Table) ব্যবহার করুন প্রচুর তথ্যের জন্য।
- ব্লককোট (> ) ব্যবহার করে গুরুত্বপূর্ণ তথ্য বা সতর্কতা রঙিনভাবে হাইলাইট করুন।
- নোটটি যেন দেখতে অত্যন্ত পেশাদার এবং দৃষ্টিনন্দন (Colorful layout) হয়।

${NUMBERING_INSTRUCTION}

নোটের কাঠামো (অবশ্যই মার্কডাউন ফরম্যাটে হতে হবে):
1. **মূল আলোচনা:** টপিকটির গভীর এবং অত্যন্ত বিস্তারিত বিশ্লেষণ। প্রয়োজনীয় সাব-হেডিং এবং বুলেট পয়েন্ট ব্যবহার করুন। প্রতিটি পয়েন্টের গভীর ব্যাখ্যা দিন।
2. **💡 শর্ট টেকনিক বা মনে রাখার উপায়:** সহজে মনে রাখার জন্য ছন্দ, ছক বা বিশেষ টেকনিক। অনেকগুলো উদাহরণ দিন।
3. **⚠️ সাধারণ ভুলভ্রান্তি (Common Mistakes):** এই টপিকের উপর পরীক্ষার্থীদের করা সাধারণ ভুল এবং তার সঠিক সমাধান।
4. **চমকপ্রদ তথ্য (Bonus Facts):** বিষয়টির সাথে সংশ্লিষ্ট এক্সক্লুসিভ ডেটা বা তথ্য যা অন্যদের জানা নেই।
5. **বিগত সালের প্রশ্ন বিশ্লেষণ:** বিগত বছরের পরীক্ষার প্রশ্নের ধরন এবং গুরুত্বপূর্ণ অংশের বিস্তারিত সারণী।

${NUMBERING_INSTRUCTION}

সম্পূর্ণ উত্তরটি একটি JSON অবজেক্ট হিসেবে প্রদান করুন যাতে "title" এবং "content" ফিল্ড থাকে। content ফিল্ডে সম্পূর্ণ মার্কডাউন টেক্সট থাকবে।
`;
  }

  const response = await callGeminiWithRetry(() => ai.models.generateContent({
    model: "gemini-3.1-pro-preview", 
    contents: prompt,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
      maxOutputTokens: 8192,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          content: { type: Type.STRING }
        },
        required: ["title", "content"]
      }
    },
  }));

  try {
    const jsonStr = extractJson(response.text || "{}");
    const json = JSON.parse(jsonStr);
    
    let finalTitle = json.title || topic;
    if (finalTitle.length > 100) {
      finalTitle = finalTitle.substring(0, 97) + '...';
    }

    return {
      title: finalTitle,
      content: json.content || response.text || ""
    };
  } catch (e) {
    console.error("Failed to parse JSON response:", e);
    console.error("Raw text was:", response.text);
    
    let fallbackTitle = topic;
    if (fallbackTitle.length > 100) {
      fallbackTitle = fallbackTitle.substring(0, 97) + '...';
    }
    
    // Last ditch effort: try to extract content if the string is clearly broken but has some recognizable parts
    const contentMatch = response.text?.match(/"content"\s*:\s*"(.*)"/s);
    if (contentMatch && contentMatch[1]) {
      return { title: fallbackTitle, content: contentMatch[1].replace(/\\n/g, '\n').replace(/\\"/g, '"') };
    }
    
    return { title: fallbackTitle, content: response.text || "" };
  }
}

export async function generateFollowUpQuestions(noteContent: string): Promise<string[]> {
  const prompt = `
নিচের নোটটি গভীরভাবে বিশ্লেষণ করে শিক্ষার্থীদের প্রস্তুতির জন্য নিচের ৬টি নির্দিষ্ট টেমপ্লেট বা থিম অনুসরণ করে ৬টি প্রশ্ন তৈরি করুন। 
প্রতিটি প্রশ্ন অবশ্যই নোটের বিষয়ের সাথে সামঞ্জস্যপূর্ণ হতে হবে কিন্তু থিমটি অবশ্যই নিচের ৬টি ক্যাটাগরি অনুযায়ী হতে হবে:

**প্রশ্নের ৬টি নির্দিষ্ট টেমপ্লেট ও থিম:**
১. **মৌলিক তথ্য:** এই বিষয়ের সেই ৩০টি মৌলিক ও গুরুত্বপূর্ণ তথ্য বা নিয়ম কী কী, যা থেকে বিগত বছরগুলোতে বারবার প্রশ্ন এসেছে এবং আগামীর জন্য সবচেয়ে বেশি গুরুত্বপূর্ণ? (উদ্দেশ্য: বিষয়ের মূল কাঠামো আয়ত্ত করা)
২. **কনফিউজিং পয়েন্ট:** এই বিষয়ের এমন ৩০টি পয়েন্ট বা প্রশ্ন চিহ্নিত করুন যা প্রায় পরীক্ষার হলে শিক্ষার্থীকে দ্বিধায় ফেলে দেয়? (উদ্দেশ্য: নেগেটিভ মার্কিং কমানো)
৩. **এক্সক্লুসিভ তথ্য:** সাধারণ তথ্যের বাইরে এমন ৩০টি ব্যতিক্রমী, গভীর বা আপডেট তথ্য কী হতে পারে যা সচরাচর সাধারণ গাইড বইয়ে পাওয়া যায় না? (উদ্দেশ্য: কঠিন প্রশ্নেও সফল হওয়া)
৪. **ভুলভ্রান্তি ও সতর্কতা:** এই বিষয়ের কোন ক্ষেত্রগুলোতে সবচেয়ে বেশি ভুল হওয়ার সম্ভাবনা থাকে? সেই ক্ষেত্রগুলো চিহ্নিত করে একটি 'সতর্কতা তালিকা' তৈরি করুন। (উদ্দেশ্য: অসাবধানতাবশত ভুল এড়ানো)
৫. **ভুল ধারণা (Misconceptions):** এই বিষয় নিয়ে পরীক্ষার্থীদের মাঝে প্রচলিত ভুল ধারণা (Misconceptions) কী কী? সঠিক ও যৌক্তিক ব্যাখ্যাসহ সেগুলোর সমাধান তৈরি করুন। (উদ্দেশ্য: কনসেপ্ট পরিষ্কার করা)
৬. **মনে রাখার টেকনিক:** এই বিষয়ের জটিল তথ্য বা কঠিন ডেটাগুলো সহজে মনে রাখার জন্য কোনো বিশেষ ছন্দ (Mnemonics), শর্টকাট টেকনিক বা ফ্লোচার্ট তৈরি করা যায় কি? (উদ্দেশ্য: দীর্ঘস্থায়ী স্মৃতিতে তথ্য ধরে রাখা)

**নির্দেশনা:**
- আপনি প্রশ্নগুলো নোটের বিষয়বস্তু অনুযায়ী সামঞ্জস্যপূর্ণভাবে পরিবর্তন করতে পারেন, কিন্তু ৬টি প্রশ্নের মূল থিম ও ক্রম অবশ্যই উপরের মতো হতে হবে।
- প্রতিটি প্রশ্নের শেষে ব্রাকেটে বা নতুন লাইনে "উদ্দেশ্য" অংশটি অবশ্যই যুক্ত করবেন।
- উত্তরটি একটি JSON array of strings হিসেবে প্রদান করুন।

নোটের বিষয়বস্তু:
${noteContent.substring(0, 5000)}...
`;

  const response = await callGeminiWithRetry(() => ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: prompt,
    config: {
      maxOutputTokens: 2048,
      responseMimeType: "application/json",
    },
  }));

  try {
    const jsonStr = extractJson(response.text || "[]");
    const questions = JSON.parse(jsonStr);
    return Array.isArray(questions) ? questions : [];
  } catch (e) {
    console.error("Failed to parse follow-up questions", e);
    return [];
  }
}

export async function answerQuestion(question: string, context: string, answerType: 'conceptual' | 'factual' = 'conceptual'): Promise<string> {
  let prompt = '';

  if (answerType === 'factual') {
    prompt = `
নিচের নোটের উপর ভিত্তি করে প্রশ্নটির অত্যন্ত তথ্যমূলক (Factual) এবং সংক্ষিপ্ত উত্তর দিন। যদি উত্তর নোটে না থাকে, তবে আপনার সাধারণ জ্ঞান ব্যবহার করে সঠিক ও তথ্যমূলক উত্তর দিন।

**আপনার উত্তরের বিশেষ বৈশিষ্ট্য হবে (অবশ্যই অনুসরণীয়):**
১. উত্তরটি হতে হবে অত্যন্ত **ক্রিয়েটিভ, কালারফুল এবং দৃষ্টিনন্দন**। 
২. গুরুত্বপূর্ণ শব্দ বা বাক্যগুলো অবশ্যই **বোল্ড** করে দিন।
৩. গুরুত্বপূর্ণ পয়েন্ট এবং ব্যাখ্যাগুলোতে অবশ্যই উপযুক্ত কালার কোড বা হাইলাইট ব্যবহার করতে হবে (মার্কডাউন ফরম্যাটে)।
৪. প্রয়োজনীয় ক্ষেত্রে ছোট আকর্ষণীয় টেবিল (Table) বা রঙিন ব্লককোট ব্যবহার করুন।
৫. উত্তরটি শুধু টেক্সট না হয়ে একটি পূর্ণাঙ্গ "মিনি-নোট" এর মতো সুন্দর করে সাজিয়ে লিখুন।
৬. ইমোজি ব্যবহার করে উত্তরটিকে আরও প্রাণবন্ত করুন।
৭. যদি আপনার কাছে পুনরায় কোনো নির্দিষ্ট সংখ্যক লিস্ট বা পয়েন্ট (যেমন ৩০টি বিষয়) চাওয়া হয়, তবে নিশ্চিত করবেন যে সবগুলো বিষয় কভার করা হয়েছে (কোনোভাবেই ১২-১৫টি পয়েন্ট দিয়ে অসম্পূর্ণ রাখবেন না)।
৮. যখন প্রয়োজন হবে তখন উত্তর কমপক্ষে ২৫০০ শব্দের মতো দীর্ঘ ও বিস্তারিত হবে।

${NUMBERING_INSTRUCTION}

নোট:
${context.substring(0, 5000)}...

প্রশ্ন: ${question}
`;
  } else {
    prompt = `
নিচের নোটের উপর ভিত্তি করে প্রশ্নটির অত্যন্ত বিস্তারিত এবং অনুধাবনমূলক (Conceptual) পূর্ণাঙ্গ উত্তর দিন। যদি উত্তর নোটে না থাকে, তবে আপনার সাধারণ জ্ঞান ব্যবহার করে সঠিক ও বিস্তারিত উত্তর দিন।

**আপনার উত্তরের বিশেষ বৈশিষ্ট্য হবে (অবশ্যই অনুসরণীয়):**
১. আপনার উত্তরটি হতে হবে অত্যন্ত **ক্রিয়েটিভ, সৃজনশীল এবং কালারফুল**। এটি যেন একটি প্রিমিয়াম নোটের মতো দেখায়।
২. আপনার উত্তরটি অত্যন্ত বিষদ এবং দীর্ঘ হতে হবে (কমপক্ষে ২৫০০ শব্দের)। বিষয়টির গভীরে গিয়ে, বিভিন্ন উদাহরণ, প্রেক্ষাপট এবং প্রাসঙ্গিক তথ্য দিয়ে উত্তরটিকে সমৃদ্ধ করুন।
৩. যদি আপনার কাছে কোনো নির্দিষ্ট সংখ্যক বিষয় (যেমন ৩০টি বিষয়) এর তালিকা বা বর্ণনা চাওয়া হয়, তবে ন্যূনতম সবগুলো বিষয় কভার করবেন (কোনোভাবেই ১২-১৩টি বা ১৫টি পয়েন্ট দিয়ে উত্তর অসম্পূর্ণ রাখবেন না)। প্রয়োজন হলে অনুধাবন অংশে সংক্ষিপ্ত ভাবে পয়েন্ট উল্লেখ করে হলেও সমস্ত পয়েন্ট উল্লেখ করবেন।
৪. হেডিংস (H1, H2, H3), বোল্ড টেক্সট, টেবিল এবং কালারফুল হাইলাইটেড ব্লককোট ব্যবহার করে উত্তরটি অত্যন্ত আকর্ষণীয় ও দৃষ্টিনন্দনভাবে সাজান।
৫. গুরুত্বপূর্ণ পয়েন্টগুলোতে কালার ও বোল্ড ফরম্যাটিং নিশ্চিত করুন। ভুল বনাম সঠিক ব্যাখ্যায় ইমোজি ও কালার ব্যবহার করুন।
৬. লে-আউটটি যেন আধুনিক এবং পেশাদার হয়।

${NUMBERING_INSTRUCTION}

নোট:
${context.substring(0, 5000)}...

প্রশ্ন: ${question}
`;
  }

  const response = await callGeminiWithRetry(() => ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: prompt,
    config: {
      maxOutputTokens: 8192,
    }
  }));

  return response.text || "";
}

export async function generateQuiz(noteContent: string, numQuestions: number): Promise<any[]> {
  const prompt = `
আপনি বাংলাদেশের সরকারি চাকরির (বিশেষ করে ৯ম ও ১০ম গ্রেড, পিএসসি নন-ক্যাডার, বিসিএস) প্রশ্ন প্রণয়নকারী একজন বিশেষজ্ঞ।
নিচের নোটটি পড়ে ${numQuestions}টি অত্যন্ত মানসম্মত এবং প্রতিযোগিতামূলক বহুনির্বাচনী প্রশ্ন (MCQ) তৈরি করুন।

নির্দেশনা:
- প্রতিটি প্রশ্নের ৪টি অপশন থাকবে এবং একটি সঠিক উত্তর থাকবে।
- প্রতিটি প্রশ্নের সাথে সঠিক উত্তরের একটি বিস্তারিত ব্যাখ্যা (explanation) যুক্ত করুন।
- ব্যাখ্যাটি অবশ্যই বোল্ড পয়েন্ট এবং আকর্ষণীয় কালারফুল মার্কডাউন লে-আউটে হতে হবে।

${NUMBERING_INSTRUCTION}

আপনার উত্তরটি অবশ্যই নিচের JSON array ফরম্যাটে হতে হবে:
[
  {
    "id": "q1",
    "question": "প্রশ্নটি এখানে...",
    "options": ["অপশন ১", "অপশন ২", "অপশন ৩", "অপশন ৪"],
    "correctAnswer": 0,
    "explanation": "সঠিক উত্তরের বিস্তারিত ব্যাখ্যা..."
  }
]

নোট:
${noteContent.substring(0, 8000)}...
`;

  const response = await callGeminiWithRetry(() => ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: prompt,
    config: {
      maxOutputTokens: 4096,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            question: { type: Type.STRING },
            options: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            },
            correctAnswer: { type: Type.INTEGER },
            explanation: { type: Type.STRING }
          },
          required: ["id", "question", "options", "correctAnswer", "explanation"]
        }
      }
    },
  }));

  try {
    const jsonStr = extractJson(response.text || "[]");
    const questions = JSON.parse(jsonStr);
    return Array.isArray(questions) ? questions : [];
  } catch (e) {
    console.error("Failed to parse quiz questions", e);
    return [];
  }
}

export async function generateDetailedExplanation(question: string, correctAnswer: string, options: string[]): Promise<string> {
  const prompt = `
আপনি একজন বিশেষজ্ঞ মেন্টর। নিচের MCQ প্রশ্নটির সঠিক উত্তরের একটি অত্যন্ত বিস্তারিত, রঙিন এবং সহজবোধ্য ব্যাখ্যা তৈরি করুন। 

**প্রশ্ন:** ${question}
**সঠিক উত্তর:** ${correctAnswer}
**অন্যান্য অপশনসমূহ:** ${options.join(', ')}

**আপনার ব্যাখ্যায় অবশ্যই যা থাকবে:**
১. কেন ${correctAnswer} সঠিক তার গভীর বৈজ্ঞানিক বা ব্যাকরণগত বিশ্লেষণ। 
২. বাকি অপশনগুলো কেন ভুল তার কারণ।
৩. এই বিষয়ের সাথে সম্পর্কিত আরও কিছু অতিরিক্ত তথ্য যা পরীক্ষার্থীদের কাজে লাগবে।

${NUMBERING_INSTRUCTION}

আপনার উত্তরটি অত্যন্ত সৃজনশীল, রঙিন (মার্কডাউন ফরম্যাটে) এবং পেশাদার হতে হবে।
`;

  const response = await callGeminiWithRetry(() => ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: prompt,
    config: {
      maxOutputTokens: 2048,
    }
  }));

  return response.text || "দুঃখিত, বিস্তারিত ব্যাখ্যা তৈরি করা সম্ভব হয়নি।";
}
