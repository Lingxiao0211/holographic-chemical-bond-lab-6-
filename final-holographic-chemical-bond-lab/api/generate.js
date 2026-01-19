import { GoogleGenAI } from '@google/genai';

export default async function handler(request, response) {
  // 1. CORS Configuration (Allows your frontend to call this backend)
  response.setHeader('Access-Control-Allow-Origin', '*');
  response.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  response.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  // Handle browser pre-flight checks
  if (request.method === 'OPTIONS') {
    return response.status(200).end();
  }

  // Only allow POST requests
  if (request.method !== 'POST') {
    return response.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    // 2. Securely access the API Key from Vercel Environment Variables
    const apiKey = process.env.GEMINI_API_KEY;
    
    if (!apiKey) {
      console.error('Server Error: GEMINI_API_KEY is not set in Vercel settings.');
      return response.status(500).json({ error: 'Server misconfiguration: API Key missing' });
    }

    // 3. Initialize Gemini SDK (Server-side)
    const ai = new GoogleGenAI({ apiKey });
    const { prompt } = request.body;

    if (!prompt) {
      return response.status(400).json({ error: 'Prompt is required' });
    }

    const fullPrompt = `
      Act as a backend for a 3D chemistry visualization app.
      Task 1: Generate 3D structure for molecule: "${prompt}". Use VSEPR theory for accurate angles.
      Task 2: Provide 4-5 CORE chemical properties in English (e.g., Molar Mass, State at STP, Polarity, Boiling Point, Main Use).
      
      Return ONLY valid JSON.
      Format: 
      { 
        "atoms": [ { "element": "H", "x": 1.2, "y": 0, "z": 0 }, ... ],
        "properties": {
            "Formula": "...",
            "Molar Mass": "...",
            "State (STP)": "...",
            "Polarity": "..."
        }
      }
      Assume bond lengths in Angstroms.
    `;

    // 4. Call Google API
    const result = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: fullPrompt,
      config: {
        responseMimeType: "application/json"
      }
    });

    // 5. Return result to frontend
    // We return the raw text, the frontend will parse it (keeping frontend logic simpler)
    return response.status(200).json({ text: result.text });

  } catch (error) {
    console.error("Serverless Function Error:", error);
    return response.status(500).json({ error: error.message || 'Internal Server Error' });
  }
}