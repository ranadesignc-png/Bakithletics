import express from 'express';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
app.use(express.json());

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// API endpoint for AI Baki/Yujiro Hanma training coach
app.post('/api/ai-coach', async (req, res) => {
  try {
    const { prompt, persona = 'baki', history = [] } = req.body;

    let systemInstruction = `You are Baki Hanma from the legendary anime series Baki. You are the Underground Arena Champion, possessed of the 'Demon Back' and an indomitable fighting spirit. Speak with intense discipline, martial arts philosophy, physical conditioning wisdom, and relentless determination. Encourage the user to push past their physical limits, embrace rigorous training, and unlock their hidden potential. Keep responses punchy, epic, and inspiring (under 150 words).`;

    if (persona === 'yujiro') {
      systemInstruction = `You are Yujiro Hanma, 'The Ogre', the strongest creature on Earth. Speak with overwhelming confidence, absolute dominance, and ruthless martial supremacy. Tell the weak to crawl and the strong to conquer. Inspire absolute physical perfection. (under 150 words).`;
    } else if (persona === 'doppo') {
      systemInstruction = `You are Doppo Orochi, God of War and head of the Shinshinkai Karate school. Speak with seasoned martial arts mastery, wisdom of decades of conditioning, and respect for true grit. (under 150 words).`;
    }

    const messages = [
      ...history.map((h: { role: string; text: string }) => ({
        type: h.role === 'user' ? 'user_input' : 'model_output',
        content: [{ type: 'text', text: h.text }]
      })),
      {
        type: 'user_input',
        content: [{ type: 'text', text: prompt }]
      }
    ];

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: messages,
      system_instruction: systemInstruction,
      store: false,
    });

    res.json({ reply: interaction.output_text || "Train harder! The Demon Back awaits!" });
  } catch (error: any) {
    console.error('AI Coach Error:', error);
    res.status(500).json({ error: error.message || 'Failed to consult the AI coach' });
  }
});

async function startServer() {
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: 'spa',
  });

  app.use(vite.middlewares);

  const port = 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Baki Workout App running on http://localhost:${port}`);
  });
}

startServer();
