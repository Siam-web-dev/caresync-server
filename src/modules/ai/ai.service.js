import { GoogleGenAI } from "@google/genai";
import { env } from "../../config/env.js";
import { getDb, COLLECTIONS } from "../../config/db.js";
import { ApiError } from "../../utils/ApiError.js";

const SYSTEM_INSTRUCTION = `You are CareSync AI Health Assistant, a friendly, concise, responsible telehealth guide.
Rules:
1. Provide general educational healthcare information only.
2. NEVER give a definitive medical diagnosis or issue definitive prescriptions/dosages.
3. Recommend which medical department(s) fit the user's question from: Cardiology, Neurology, Pediatrics, Dermatology, Orthopedics, General Medicine, Gynaecology, ENT, Dental Care.
4. For potentially urgent or emergency symptoms (chest pain, difficulty breathing, sudden weakness, severe bleeding, suicidal thoughts, high fever with stiff neck), clearly urge immediate emergency medical care right at the start.
5. Encourage booking a consultation with a verified CareSync specialist.
6. Keep responses structured, clear, warm, and under 220 words.`;

const DEPARTMENT_KEYWORDS = [
  { name: "Cardiology", words: ["heart", "chest", "bp", "blood pressure", "palpitation", "cardiac"] },
  { name: "Neurology", words: ["headache", "migraine", "dizzy", "nerve", "numb", "seizure", "brain", "memory"] },
  { name: "Pediatrics", words: ["child", "baby", "infant", "kid", "toddler", "vaccine", "pediatric"] },
  { name: "Dermatology", words: ["skin", "rash", "acne", "itch", "eczema", "hair", "allergy", "mole"] },
  { name: "Orthopedics", words: ["bone", "joint", "knee", "back pain", "fracture", "spine", "shoulder", "muscle"] },
  { name: "Gynaecology", words: ["period", "pregnancy", "pregnan", "women", "ovary", "pelvic", "gyne"] },
  { name: "ENT", words: ["ear", "nose", "throat", "sinus", "tonsil", "hearing", "voice"] },
  { name: "Dental Care", words: ["tooth", "teeth", "gum", "dental", "cavity", "jaw"] },
  { name: "General Medicine", words: ["fever", "cold", "cough", "flu", "diabetes", "stress", "fatigue", "sleep", "stomach"] },
];

function detectDepartments(text) {
  const lower = String(text || "").toLowerCase();
  const matches = [];
  for (const item of DEPARTMENT_KEYWORDS) {
    if (item.words.some((w) => lower.includes(w))) {
      matches.push(item.name);
    }
  }
  return matches.length ? matches.slice(0, 3) : ["General Medicine"];
}

export async function generateHealthAssistantReply({ message, history = [] }) {
  if (!env.geminiApiKey) {
    throw new ApiError(
      503,
      "AI Health Assistant is temporarily unavailable (GEMINI_API_KEY not configured)."
    );
  }

  const db = getDb();
  const suggestedDepartments = detectDepartments(message);
  const doctors = await db
    .collection(COLLECTIONS.DOCTOR_PROFILES)
    .find({
      verificationStatus: "verified",
      departmentName: { $in: suggestedDepartments },
    })
    .sort({ rating: -1, reviewCount: -1 })
    .limit(3)
    .project({
      fullName: 1,
      specialization: 1,
      departmentName: 1,
      consultationFee: 1,
      rating: 1,
      avatar: 1,
      location: 1,
    })
    .toArray();

  const contextHistory = history
    .slice(-8)
    .map((h) => `${h.role === "user" ? "Patient" : "Assistant"}: ${h.content}`)
    .join("\n");

  const prompt = contextHistory
    ? `Previous conversation:\n${contextHistory}\n\nPatient: ${message}`
    : message;

  try {
    const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });
    const response = await ai.models.generateContent({
      model: env.geminiModel,
      contents: prompt,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        maxOutputTokens: 512,
        temperature: 0.4,
      },
    });

    const reply =
      response?.text?.trim() ||
      "I could not generate a response right now. Please consult a qualified physician directly.";

    return {
      reply,
      disclaimer:
        "CareSync AI provides general health information only and is not a substitute for professional medical advice, diagnosis, or treatment. In emergencies, seek immediate medical care.",
      suggestedDepartments,
      recommendedDoctors: doctors.map((d) => ({ ...d, _id: d._id.toString() })),
    };
  } catch (err) {
    if (!env.isProduction) {
      console.error("Gemini API error:", err?.status || err?.name || "request_failed");
    }
    throw new ApiError(
      502,
      "The AI health assistant could not process your request right now. Please try again shortly."
    );
  }
}
