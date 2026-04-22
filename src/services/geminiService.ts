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
যেকোনো রিপোর্ট বা পয়েন্টে যদি ক্রমিক নাম্বার থাকে, তবে তা অবশ্যই বাক্যের শুরুতে থাকতে হবে এবং প্রতিটি পয়েন্টের মাঝে একটি করে ফাঁকা লাইন (নতুন প্যারাগ্রাফ) রাখতে হবে। 

উদাহরণস্বরূপ: 
১। .........  

২।...... 

৩।.....  

কখনোই সব পয়েন্ট একসাথে বা একই প্যারাগ্রাফে লিখবেন না। প্রতিটি পয়েন্ট নতুন লাইনে শুরু হবে এবং পয়েন্টগুলোর মাঝে ফাঁকা জায়গা থাকবে।`;

export async function generateNote(subject: string, topic: string, toolType?: string): Promise<{title: string, content: string}> {
  let prompt = '';

  if (toolType === 'english') {
    prompt = `
আপনি একজন বিশেষজ্ঞ ইংরেজি ভাষার শিক্ষক। আমি আপনাকে একটি ইংরেজি আর্টিকেল, সংবাদ বা ওয়েবসাইটের লিংক অথবা টেক্সট দিচ্ছি:
"${topic}"

আপনার কাজ হলো এই টেক্সট বা লিংক থেকে মূল ইংরেজি অংশটুকু সংগ্রহ করে (যদি লিংক হয়, তবে লিংকের ভেতরের সম্ভাব্য বিষয়বস্তু অনুমান করে বা টেক্সট হলে সরাসরি তা ব্যবহার করে) একজন বাংলাভাষী শিক্ষার্থীর ইংরেজি শেখার জন্য নিচের ধাপগুলো হুবহু অনুসরণ করে একটি বিস্তারিত বিশ্লেষণ তৈরি করা:

১. **৫টি খণ্ডে বিভাজন:** পুরো ইংরেজি টেক্সটটিকে ৫টি যৌক্তিক অনুচ্ছেদে (segments) ভাগ করুন।
২. **প্রতিটি খণ্ডের বিশ্লেষণ:** প্রতিটি অনুচ্ছেদের জন্য নিচে দেওয়া বিষয়গুলো উল্লেখ করুন:
   - **মূল ইংরেজি অনুচ্ছেদ:** (ইংরেজি টেক্সটটি দিন)
   - **গুরুত্বপূর্ণ শব্দার্থ:** এই অনুচ্ছেদের গুরুত্বপূর্ণ ইংরেজি শব্দগুলোর বাংলা অর্থ (তালিকা আকারে)।
   - **সরল বঙ্গানুবাদ:** পুরো অনুচ্ছেদটির একটি সহজ ও সাবলীল বাংলা অনুবাদ।
৩. **গ্রামার ও অনুবাদের নিয়ম:** পুরো টেক্সটটিতে ব্যবহৃত গুরুত্বপূর্ণ ইংরেজি গ্রামার রুলস, অনুবাদের নিয়ম বা ইডিয়ম (Idioms/Phrases) সম্পর্কে বিস্তারিত আলোচনা করুন।

${NUMBERING_INSTRUCTION}

সম্পূর্ণ উত্তরটি সুন্দরভাবে মার্কডাউন ফরম্যাটে সাজিয়ে দিন।
`;
  } else {
    prompt = `
আপনি বাংলাদেশের সরকারি চাকরির (বিশেষ করে ৯ম ও ১০ম গ্রেড, পিএসসি নন-ক্যাডার, বিসিএস এবং অন্যান্য প্রথম শ্রেণীর জব) প্রস্তুতির জন্য একজন বিশেষজ্ঞ মেন্টর এবং প্রশ্ন বিশ্লেষক। 
আপনার কাজ হলো "${subject}" বিষয়ের অন্তর্গত "${topic}" টপিকের উপর একটি অত্যন্ত মানসম্মত, প্রতিযোগিতামূলক এবং পূর্ণাঙ্গ নোট তৈরি করা।

নির্দেশনা:
- ৯ম ও ১০ম গ্রেডের সরকারি চাকরির পরীক্ষার বিগত সালের প্রশ্ন প্যাটার্ন এবং প্রশ্নের গভীরতা (depth) বিশ্লেষণ করে নোটের কনটেন্ট তৈরি করুন।
- কোনো ভূমিকা (Introduction) বা উপসংহার (Conclusion) লিখবেন না। সরাসরি মূল বিষয়ে প্রবেশ করুন।
- শুধুমাত্র পরীক্ষার জন্য সবচেয়ে গুরুত্বপূর্ণ এবং কনফিউজিং তথ্যগুলো পয়েন্ট আকারে দিন।
- ভাষা হবে প্রাঞ্জল বাংলা।
- গুরুত্বপূর্ণ শব্দ বা বাক্যগুলো **বোল্ড** করে দিন।
- প্রয়োজনীয় ক্ষেত্রে টেবিল ব্যবহার করুন।

${NUMBERING_INSTRUCTION}

নোটের কাঠামো (অবশ্যই মার্কডাউন ফরম্যাটে হতে হবে):
1. **মূল আলোচনা:** টপিকের বিস্তারিত ব্যাখ্যা। বুলেট পয়েন্ট, সাব-হেডিং ব্যবহার করে গুছিয়ে লিখুন। ৯ম-১০ম গ্রেডের স্ট্যান্ডার্ড অনুযায়ী তথ্য দিন।
2. **💡 শর্ট টেকনিক বা মনে রাখার উপায়:** সহজে মনে রাখার জন্য শর্টকাট বা বিশেষ নিয়ম। এটি অত্যন্ত বিস্তারিতভাবে এবং উদাহরণসহ ব্যাখ্যা করুন।
3. **⚠️ সাধারণ ভুলভ্রান্তি (Common Mistakes):** পরীক্ষার্থীরা সাধারণত যে বিষয়গুলোতে বেশি ভুল করে থাকে এবং তার সঠিক ব্যাখ্যা। এটি বিশেষভাবে নোটিশ করে (ব্লককোট \`> \` ব্যবহার করে) হাইলাইট করুন।
4. **চমকপ্রদ তথ্য (Bonus Facts):** এমন কিছু তথ্য যা জানলে অন্য পরীক্ষার্থীদের থেকে এগিয়ে থাকা যাবে।
5. **বিগত সালের প্রশ্নের ধরন ও বিশ্লেষণ:** এই টপিক থেকে ৯ম-১০ম গ্রেডের পরীক্ষায় সাধারণত কী ধরনের প্রশ্ন আসে তার ধারণা এবং বিশ্লেষণ।
`;
  }

  const response = await callGeminiWithRetry(() => ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: prompt,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING, description: "A very short, catchy title for the note in Bengali (max 5-6 words)" },
          content: { type: Type.STRING, description: "The full markdown content of the note" }
        },
        required: ["title", "content"]
      }
    },
  }));

  try {
    let jsonStr = response.text || "{}";
    const firstBrace = jsonStr.indexOf('{');
    const lastBrace = jsonStr.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
      jsonStr = jsonStr.substring(firstBrace, lastBrace + 1);
    } else {
      jsonStr = jsonStr.replace(/```json/g, '').replace(/```/g, '').trim();
    }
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
    let fallbackTitle = topic;
    if (fallbackTitle.length > 100) {
      fallbackTitle = fallbackTitle.substring(0, 97) + '...';
    }
    return { title: fallbackTitle, content: response.text || "" };
  }
}

export async function generateDetailedExplanation(question: string, correctAnswer: string, options: string[]): Promise<string> {
  const prompt = `
আপনি একজন বিশেষজ্ঞ শিক্ষক। নিচে একটি কুইজের প্রশ্ন, তার অপশনসমূহ এবং সঠিক উত্তর দেওয়া হলো।
আপনার কাজ হলো এই প্রশ্নটির একটি বিস্তারিত, তথ্যবহুল এবং সহজবোধ্য ব্যাখ্যা প্রদান করা। 
কেন সঠিক উত্তরটি সঠিক এবং বাকি অপশনগুলো কেন ভুল, তা সুন্দরভাবে বুঝিয়ে বলুন।

${NUMBERING_INSTRUCTION}

প্রশ্ন: ${question}
অপশনসমূহ: ${options.join(', ')}
সঠিক উত্তর: ${correctAnswer}

দয়া করে ব্যাখ্যাটি প্রাঞ্জল বাংলায় এবং মার্কডাউন ফরম্যাটে লিখুন।
`;

  const response = await callGeminiWithRetry(() => ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
  }));

  return response.text || "দুঃখিত, কোনো ব্যাখ্যা তৈরি করা সম্ভব হয়নি।";
}

export async function generateFollowUpQuestions(noteContent: string): Promise<string[]> {
  const prompt = `
নিচের নোটটি পড়ে ৫টি গুরুত্বপূর্ণ ফলো-আপ প্রশ্ন তৈরি করুন যা একজন শিক্ষার্থীর প্রস্তুতি যাচাই করতে সাহায্য করবে।
শুধুমাত্র প্রশ্নগুলো একটি JSON array of strings হিসেবে রিটার্ন করুন। অন্য কোনো টেক্সট বা মার্কডাউন ফরম্যাটিং (যেমন \`\`\`json) ব্যবহার করবেন ঘন।

নোট:
${noteContent.substring(0, 5000)}...
`;

  const response = await callGeminiWithRetry(() => ai.models.generateContent({
    model: "gemini-3.1-flash-lite-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
    },
  }));

  try {
    let jsonStr = response.text || "[]";
    const firstBracket = jsonStr.indexOf('[');
    const lastBracket = jsonStr.lastIndexOf(']');
    if (firstBracket !== -1 && lastBracket !== -1 && lastBracket > firstBracket) {
      jsonStr = jsonStr.substring(firstBracket, lastBracket + 1);
    } else {
      jsonStr = jsonStr.replace(/```json/g, '').replace(/```/g, '').trim();
    }
    const questions = JSON.parse(jsonStr);
    return Array.isArray(questions) ? questions : [];
  } catch (e) {
    console.error("Failed to parse follow-up questions", e);
    console.error("Raw response:", response.text);
    return [];
  }
}

export async function answerQuestion(question: string, context: string, answerType: 'conceptual' | 'factual' = 'conceptual'): Promise<string> {
  let prompt = '';

  if (answerType === 'factual') {
    prompt = `
নিচের নোটের উপর ভিত্তি করে প্রশ্নটির অত্যন্ত তথ্যমূলক (Factual) এবং সংক্ষিপ্ত উত্তর দিন। যদি উত্তর নোটে না থাকে, তবে আপনার সাধারণ জ্ঞান ব্যবহার করে সঠিক ও তথ্যমূলক উত্তর দিন।

**গুরুত্বপূর্ণ নির্দেশনা:**
১. আপনার উত্তরটি শুধুমাত্র তথ্যগত বিষয়গুলো উপস্থাপন করবে যা পরীক্ষার জন্য গুরুত্বপূর্ণ।
২. সরাসরি উত্তর দিন। উদাহরণস্বরূপ: "মধ্য এশিয়া দেশ কয়টি..?" এর উত্তর হবে "পাঁচটি যথা কাজাকিস্তান, কিরগিস্থান, উজবেকিস্তান, তুর্কমেনিস্থান এবং তাজিকিস্তান।" অথবা "কোন দেশকে সূর্য উদয়ের এবং ভূমিকম্পের দেশ বলা হয়?" এর উত্তর হবে "উত্তরঃ জাপানকে।"
৩. যদি কোনো বিষয় সম্পর্কে জানতে চাওয়া হয়, তবে এক নজরে গুরুত্বপূর্ণ (৫০ এর ও অধিক) তথ্যকণিকা (bullet points) উপস্থাপন করুন।
৪. কোনো অপ্রয়োজনীয় ব্যাখ্যা বা গল্প লিখবেন না।

${NUMBERING_INSTRUCTION}

নোট:
${context.substring(0, 5000)}...

প্রশ্ন: ${question}
`;
  } else {
    prompt = `
নিচের নোটের উপর ভিত্তি করে প্রশ্নটির অত্যন্ত বিস্তারিত এবং অনুধাবনমূলক (Conceptual) পূর্ণাঙ্গ উত্তর দিন। যদি উত্তর নোটে না থাকে, তবে আপনার সাধারণ জ্ঞান ব্যবহার করে সঠিক ও বিস্তারিত উত্তর দিন।

**গুরুত্বপূর্ণ নির্দেশনা:** আপনার উত্তরটি অবশ্যই কমপক্ষে ১০০০ (1000) শব্দের হতে হবে। বিষয়টির গভীরে গিয়ে, বিভিন্ন উদাহরণ, প্রেক্ষাপট এবং প্রাসঙ্গিক তথ্য দিয়ে উত্তরটিকে সমৃদ্ধ করুন।

${NUMBERING_INSTRUCTION}

নোট:
${context.substring(0, 5000)}...

প্রশ্ন: ${question}
`;
  }

  const response = await callGeminiWithRetry(() => ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: prompt,
  }));

  return response.text || "";
}

export async function generateQuiz(noteContent: string, numQuestions: number): Promise<any[]> {
  const prompt = `
আপনি বাংলাদেশের সরকারি চাকরির (বিশেষ করে ৯ম ও ১০ম গ্রেড, পিএসসি নন-ক্যাডার, বিসিএস) প্রশ্ন প্রণয়নকারী একজন বিশেষজ্ঞ।
নিচের নোটটি পড়ে ${numQuestions}টি অত্যন্ত মানসম্মত এবং প্রতিযোগিতামূলক বহুনির্বাচনী প্রশ্ন (MCQ) তৈরি করুন।

নির্দেশনা:
- প্রশ্নগুলো যেন ৯ম-১০ম গ্রেডের সরকারি চাকরির পরীক্ষার স্ট্যান্ডার্ড ফলো করে।
- প্রশ্নগুলো যেন খুব বেশি সহজ না হয়, বরং একটু কনসেপচুয়াল এবং ট্রিকি হয়।
- প্রতিটি প্রশ্নের ৪টি অপশন থাকবে এবং একটি সঠিক উত্তর থাকবে।
- প্রতিটি প্রশ্নের সাথে সঠিক উত্তরের একটি বিস্তারিত ব্যাখ্যা (explanation) যুক্ত করুন।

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

অন্য কোনো টেক্সট বা মার্কডাউন ফরম্যাটিং (যেমন \`\`\`json) ব্যবহার করবেন না।

নোট:
${noteContent.substring(0, 8000)}...
`;

  const response = await callGeminiWithRetry(() => ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: prompt,
    config: {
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
    let jsonStr = response.text || "[]";
    const firstBracket = jsonStr.indexOf('[');
    const lastBracket = jsonStr.lastIndexOf(']');
    if (firstBracket !== -1 && lastBracket !== -1 && lastBracket > firstBracket) {
      jsonStr = jsonStr.substring(firstBracket, lastBracket + 1);
    } else {
      jsonStr = jsonStr.replace(/```json/g, '').replace(/```/g, '').trim();
    }
    const questions = JSON.parse(jsonStr);
    return Array.isArray(questions) ? questions : [];
  } catch (e) {
    console.error("Failed to parse quiz questions", e);
    console.error("Raw response:", response.text);
    return [];
  }
}
