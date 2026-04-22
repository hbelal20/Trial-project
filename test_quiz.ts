import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
dotenv.config();

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

async function generateQuiz(noteContent: string, numQuestions: number): Promise<any[]> {
  const prompt = `
নিচের নোটটি পড়ে ${numQuestions}টি বহুনির্বাচনী প্রশ্ন (MCQ) তৈরি করুন।
প্রতিটি প্রশ্নের ৪টি অপশন থাকবে এবং একটি সঠিক উত্তর থাকবে।
প্রতিটি প্রশ্নের সাথে সঠিক উত্তরের একটি বিস্তারিত ব্যাখ্যা (explanation) যুক্ত করুন।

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

  try {
    const response = await ai.models.generateContent({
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
    });

    let jsonStr = response.text || "[]";
    console.log("RAW RESPONSE:", jsonStr);
    jsonStr = jsonStr.replace(/^```json\s*/, '').replace(/\s*```$/, '');
    const questions = JSON.parse(jsonStr);
    return Array.isArray(questions) ? questions : [];
  } catch (e) {
    console.error("Failed to parse quiz questions", e);
    return [];
  }
}

generateQuiz("This is a test note about the history of Bangladesh. Bangladesh became independent in 1971. The capital is Dhaka.", 2).then(console.log);
