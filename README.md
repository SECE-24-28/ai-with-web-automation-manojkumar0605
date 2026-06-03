# Aetheria - Premium Gemini Chatbot

Aetheria is a beautiful, modern, premium chatbot application built using the Google Gemini API, Express.js, and vanilla HTML/CSS/JavaScript with an exquisite Glassmorphism user interface.

## Features

- 🌌 **Premium Glassmorphism UI**: High-end aesthetic with vibrant background gradients, frosted-glass panels, smooth micro-animations, and full responsiveness.
- ⚡ **Real-Time Streaming Responses**: Powered by Gemini API streaming (Server-Sent Events) to display responses word-by-word instantly.
- 🖼️ **Multimodal Support**: Upload or paste images alongside text instructions to ask Gemini about visual content.
- 🎙️ **Voice input (Speech-to-Text)**: Use your microphone to speak messages directly to the chatbot.
- 🔊 **Voice synthesis (Text-to-Speech)**: Read assistant messages aloud with high-quality synthesized speech controls.
- ⚙️ **Advanced Configuration**: Toggle different model options (e.g. `gemini-1.5-flash`), adjust temperature, and set system instructions directly from the sidebar.

## Project Structure

```
chatBot/
├── public/
│   ├── index.html   # Main structure and layout
│   ├── style.css    # Premium glassmorphic styling
│   └── app.js       # Core chat client and voice/image processing logic
├── .env             # Local environment variables (ignored by Git)
├── .env.example     # Template for environment configuration
├── .gitignore       # Tells Git what to ignore
├── package.json     # Node project configuration and dependencies
└── server.js        # Express server and Gemini streaming integration
```

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v18 or higher recommended)
- A Google Gemini API Key. You can get one for free at [Google AI Studio](https://aistudio.google.com/).

### Installation

1. Clone this repository (or copy the files to your local directory):
   ```bash
   git clone https://github.com/SECE-24-28/ai-with-web-automation-manojkumar0605.git
   cd ai-with-web-automation-manojkumar0605
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Configure environment variables:
   - Create a file named `.env` in the root directory (you can copy `.env.example` as a starting point):
     ```bash
     cp .env.example .env
     ```
   - Open `.env` and fill in your Gemini API key:
     ```env
     GEMINI_API_KEY=your_actual_api_key_here
     PORT=3000
     ```

### Running the Application

- **Development Mode** (auto-reloads on changes):
  ```bash
  npm run dev
  ```

- **Production Mode**:
  ```bash
  npm start
  ```

Once started, open your browser and navigate to `http://localhost:3000`.

## License

This project is licensed under the ISC License.
