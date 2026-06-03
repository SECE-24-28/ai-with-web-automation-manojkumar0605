import express from 'express';
import dotenv from 'dotenv';
import { GoogleGenerativeAI } from '@google/generative-ai';
import path from 'path';
import { fileURLToPath } from 'url';

// Load environment variables
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = process.env.PORT || 3000;

// Middleware to parse JSON with a larger limit to handle base64 image data
app.use(express.json({ limit: '20mb' }));

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));

// Initialize Gemini API
const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error("CRITICAL ERROR: GEMINI_API_KEY is not defined in the environment variables!");
  process.exit(1);
}
const genAI = new GoogleGenerativeAI(apiKey);

// Chat completions streaming endpoint
app.post('/api/chat', async (req, res) => {
  const { messages, model, systemInstruction, temperature } = req.body;

  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ error: "Missing or invalid 'messages' field." });
  }

  // Set up Server-Sent Events headers
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  try {
    const selectedModel = model || 'gemini-1.5-flash';
    
    // Format messages for the Gemini API
    // Gemini API structure for contents is:
    // [{ role: 'user' | 'model', parts: [{ text: '...' } | { inlineData: { mimeType: '...', data: '...' } }] }]
    const formattedContents = messages.map(msg => {
      return {
        role: msg.role === 'assistant' ? 'model' : 'user',
        parts: msg.parts.map(part => {
          if (part.text) {
            return { text: part.text };
          } else if (part.inlineData) {
            return {
              inlineData: {
                mimeType: part.inlineData.mimeType,
                data: part.inlineData.data
              }
            };
          }
          return {};
        })
      };
    });

    const generativeModel = genAI.getGenerativeModel({
      model: selectedModel,
      systemInstruction: systemInstruction || undefined,
      generationConfig: {
        temperature: typeof temperature === 'number' ? temperature : 0.7,
      }
    });

    const result = await generativeModel.generateContentStream({
      contents: formattedContents
    });

    for await (const chunk of result.stream) {
      const text = chunk.text();
      res.write(`data: ${JSON.stringify({ text })}\n\n`);
    }

    res.write('data: [DONE]\n\n');
  } catch (error) {
    console.error("Gemini API Error:", error);
    res.write(`data: ${JSON.stringify({ error: error.message || "An error occurred during generation." })}\n\n`);
  } finally {
    res.end();
  }
});

// Fallback to serve index.html for SPA routing if needed
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});
