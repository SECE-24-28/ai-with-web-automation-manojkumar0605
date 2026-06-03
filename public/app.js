// Aetheria Chatbot Frontend Logic

// --- Global State ---
let chats = []; // Array of chat objects: { id, title, messages }
let activeChatId = null;
let selectedImageData = null; // Stored as { mimeType, data } base64
let recognition = null; // Web Speech Recognition object
let speechPlayingMessageId = null; // Track currently speaking message

// --- Settings State (stored in localStorage) ---
const settings = {
  systemInstruction: localStorage.getItem('systemInstruction') || "You are Aetheria, a highly intelligent, visual, and helpful AI companion. Format your responses using markdown. Keep your code blocks clean and well-structured.",
  temperature: parseFloat(localStorage.getItem('temperature')) || 0.7,
  model: localStorage.getItem('model') || "gemini-2.5-flash",
  autoRead: localStorage.getItem('autoRead') === 'true',
  selectedVoice: localStorage.getItem('selectedVoice') || ""
};

// --- DOM Elements ---
const sidebar = document.getElementById('sidebar');
const toggleSidebarBtn = document.getElementById('toggle-sidebar-btn');
const newChatBtn = document.getElementById('new-chat-btn');
const chatList = document.getElementById('chat-list');
const openSettingsBtn = document.getElementById('open-settings-btn');
const closeSettingsBtn = document.getElementById('close-settings-btn');
const settingsModal = document.getElementById('settings-modal');
const activeChatTitle = document.getElementById('active-chat-title');
const statusText = document.getElementById('status-text');
const modelSelect = document.getElementById('model-select');
const messagesContainer = document.getElementById('messages-container');
const welcomeScreen = document.getElementById('welcome-screen');
const chatForm = document.getElementById('chat-form');
const userInput = document.getElementById('user-input');
const fileInput = document.getElementById('file-input');
const attachBtn = document.getElementById('attach-btn');
const imagePreviewBar = document.getElementById('image-preview-bar');
const imagePreview = document.getElementById('image-preview');
const imageName = document.getElementById('image-name');
const removeImageBtn = document.getElementById('remove-image-btn');
const voiceInputBtn = document.getElementById('voice-input-btn');
const micIcon = document.getElementById('mic-icon');
const sendBtn = document.getElementById('send-btn');

// Settings Fields
const systemInstructionInput = document.getElementById('system-instruction-input');
const temperatureSlider = document.getElementById('temperature-slider');
const temperatureVal = document.getElementById('temperature-val');
const autoReadToggle = document.getElementById('auto-read-toggle');
const voiceSelect = document.getElementById('voice-select');
const voiceSelectWrapper = document.getElementById('voice-select-wrapper');
const clearAllDataBtn = document.getElementById('clear-all-data-btn');

// --- Markdown Config ---
const renderer = new marked.Renderer();

// Custom code block renderer with copy button
renderer.code = (code, infostring) => {
  const lang = infostring || 'text';
  const escapedCode = code.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return `
    <div class="code-wrapper">
      <div class="code-header">
        <span class="code-lang">${lang}</span>
        <button type="button" class="btn-copy-code" onclick="copyCode(this)">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="icon-xs">
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
          </svg>
          Copy
        </button>
      </div>
      <pre class="language-${lang}"><code class="language-${lang}">${escapedCode}</code></pre>
    </div>
  `;
};

marked.setOptions({
  renderer: renderer,
  breaks: true,
  gfm: true
});

// Global copy code utility
window.copyCode = (btn) => {
  const code = btn.closest('.code-wrapper').querySelector('code').innerText;
  navigator.clipboard.writeText(code).then(() => {
    btn.innerHTML = `
      <svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" class="icon-xs" fill="none">
        <polyline points="20 6 9 17 4 12"></polyline>
      </svg>
      Copied!
    `;
    btn.style.color = '#10b981';
    setTimeout(() => {
      btn.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="icon-xs">
          <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
        </svg>
        Copy
      `;
      btn.style.color = '';
    }, 2000);
  });
};

// --- Initialization ---
function init() {
  loadChatsFromStorage();
  loadSettingsUI();
  setupEventListeners();
  setupSpeechRecognition();
  setupSpeechSynthesis();
  
  if (chats.length > 0) {
    selectChat(chats[0].id);
  } else {
    createNewChat();
  }
}

// --- Local Storage & Session State ---
function loadChatsFromStorage() {
  const stored = localStorage.getItem('chats');
  if (stored) {
    try {
      chats = JSON.parse(stored);
    } catch (e) {
      console.error("Failed to parse chats history", e);
      chats = [];
    }
  }
}

function saveChatsToStorage() {
  localStorage.setItem('chats', JSON.stringify(chats));
}

function loadSettingsUI() {
  systemInstructionInput.value = settings.systemInstruction;
  temperatureSlider.value = settings.temperature;
  temperatureVal.textContent = settings.temperature;
  autoReadToggle.checked = settings.autoRead;
  modelSelect.value = settings.model;
  
  if (settings.autoRead) {
    voiceSelectWrapper.style.display = 'block';
  }
}

// --- Render Helper Functions ---
function renderChatList() {
  chatList.innerHTML = '';
  chats.forEach(chat => {
    const item = document.createElement('div');
    item.className = `chat-item ${chat.id === activeChatId ? 'active' : ''}`;
    item.setAttribute('data-id', chat.id);
    
    // Create inner structure
    item.innerHTML = `
      <div class="chat-item-content">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="icon-md text-secondary">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
        </svg>
        <span class="chat-item-title">${escapeHTML(chat.title)}</span>
      </div>
      <div class="chat-item-actions">
        <button class="btn-delete-chat" title="Delete conversation">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="icon-sm">
            <polyline points="3 6 5 6 21 6"></polyline>
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
          </svg>
        </button>
      </div>
    `;
    
    // Add Click listener to select chat
    item.querySelector('.chat-item-content').addEventListener('click', () => {
      selectChat(chat.id);
      if (window.innerWidth <= 768) {
        sidebar.classList.remove('open');
      }
    });
    
    // Add Click listener to delete chat
    item.querySelector('.btn-delete-chat').addEventListener('click', (e) => {
      e.stopPropagation();
      deleteChat(chat.id);
    });
    
    chatList.appendChild(item);
  });
}

function renderActiveMessages() {
  // Clear previous message elements
  // Retain only welcome-screen if chat is empty
  const currentChat = chats.find(c => c.id === activeChatId);
  
  if (!currentChat || currentChat.messages.length === 0) {
    messagesContainer.innerHTML = '';
    messagesContainer.appendChild(welcomeScreen);
    welcomeScreen.style.display = 'flex';
    return;
  }
  
  welcomeScreen.style.display = 'none';
  messagesContainer.innerHTML = '';
  
  currentChat.messages.forEach(msg => {
    appendMessageElement(msg);
  });
  
  scrollToBottom();
}

function appendMessageElement(msg) {
  const msgDiv = document.createElement('div');
  msgDiv.className = `message message-${msg.role}`;
  msgDiv.id = `msg-${msg.id}`;
  
  // Icon/Avatar
  const avatar = document.createElement('div');
  avatar.className = `avatar avatar-${msg.role}`;
  if (msg.role === 'user') {
    avatar.innerHTML = 'U';
  } else {
    avatar.innerHTML = 'A';
  }
  
  const wrapper = document.createElement('div');
  wrapper.className = 'message-bubble-wrapper';
  
  const bubble = document.createElement('div');
  bubble.className = 'message-bubble';
  
  // Check if image data is present
  const userImagePart = msg.parts.find(p => p.inlineData);
  if (userImagePart && userImagePart.inlineData) {
    const img = document.createElement('img');
    img.className = 'message-image-attachment';
    img.src = `data:${userImagePart.inlineData.mimeType};base64,${userImagePart.inlineData.data}`;
    bubble.appendChild(img);
  }
  
  // Parse text content with markdown
  const textPart = msg.parts.find(p => p.text);
  const textContent = textPart ? textPart.text : '';
  
  const textDiv = document.createElement('div');
  textDiv.className = 'markdown-content';
  textDiv.innerHTML = msg.isGenerating ? textContent : marked.parse(textContent);
  bubble.appendChild(textDiv);
  
  wrapper.appendChild(bubble);
  
  // Add actions for Assistant responses
  if (msg.role === 'assistant' && !msg.isGenerating) {
    const actions = document.createElement('div');
    actions.className = 'message-actions';
    
    // Copy Text button
    const copyBtn = document.createElement('button');
    copyBtn.className = 'btn-msg-action';
    copyBtn.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="icon-xs">
        <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
      </svg>
      Copy
    `;
    copyBtn.addEventListener('click', () => {
      navigator.clipboard.writeText(textContent).then(() => {
        copyBtn.innerHTML = 'Copied!';
        setTimeout(() => {
          copyBtn.innerHTML = `
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="icon-xs">
              <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
            </svg>
            Copy
          `;
        }, 1500);
      });
    });
    
    // Voice Speak button
    const speakBtn = document.createElement('button');
    speakBtn.className = 'btn-msg-action';
    speakBtn.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="icon-xs">
        <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
        <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path>
      </svg>
      Speak
    `;
    
    speakBtn.addEventListener('click', () => {
      if (speechPlayingMessageId === msg.id) {
        stopSpeech();
      } else {
        playSpeech(msg.id, textContent, speakBtn);
      }
    });
    
    actions.appendChild(copyBtn);
    actions.appendChild(speakBtn);
    wrapper.appendChild(actions);
  }
  
  msgDiv.appendChild(avatar);
  msgDiv.appendChild(wrapper);
  
  messagesContainer.appendChild(msgDiv);
  
  // Highlight code block scripts dynamically if Prism is loaded
  if (window.Prism && !msg.isGenerating) {
    Prism.highlightAllUnder(msgDiv);
  }
}

// --- Action Functions ---
function createNewChat() {
  const newChat = {
    id: Date.now().toString(),
    title: 'New Conversation',
    messages: []
  };
  chats.unshift(newChat);
  saveChatsToStorage();
  selectChat(newChat.id);
  renderChatList();
}

function selectChat(id) {
  activeChatId = id;
  const chat = chats.find(c => c.id === id);
  if (chat) {
    activeChatTitle.textContent = chat.title;
  }
  renderChatList();
  renderActiveMessages();
  stopSpeech();
}

function deleteChat(id) {
  chats = chats.filter(c => c.id !== id);
  saveChatsToStorage();
  
  if (activeChatId === id) {
    if (chats.length > 0) {
      selectChat(chats[0].id);
    } else {
      createNewChat();
    }
  } else {
    renderChatList();
  }
}

function clearAllData() {
  if (confirm("Are you sure you want to clear all conversations? This cannot be undone.")) {
    chats = [];
    saveChatsToStorage();
    createNewChat();
    settingsModal.style.display = 'none';
    stopSpeech();
  }
}

// --- Event Listeners Setup ---
function setupEventListeners() {
  // Sidebar toggler for mobile
  toggleSidebarBtn.addEventListener('click', () => {
    sidebar.classList.toggle('open');
  });

  // Create new chat
  newChatBtn.addEventListener('click', createNewChat);

  // Settings Modal controls
  openSettingsBtn.addEventListener('click', () => {
    settingsModal.style.display = 'flex';
  });
  closeSettingsBtn.addEventListener('click', () => {
    settingsModal.style.display = 'none';
  });
  settingsModal.addEventListener('click', (e) => {
    if (e.target === settingsModal) {
      settingsModal.style.display = 'none';
    }
  });

  // Settings modification listeners
  systemInstructionInput.addEventListener('change', (e) => {
    settings.systemInstruction = e.target.value;
    localStorage.setItem('systemInstruction', settings.systemInstruction);
  });
  
  temperatureSlider.addEventListener('input', (e) => {
    settings.temperature = parseFloat(e.target.value);
    temperatureVal.textContent = settings.temperature;
    localStorage.setItem('temperature', settings.temperature);
  });

  modelSelect.addEventListener('change', (e) => {
    settings.model = e.target.value;
    localStorage.setItem('model', settings.model);
  });

  autoReadToggle.addEventListener('change', (e) => {
    settings.autoRead = e.target.checked;
    localStorage.setItem('autoRead', settings.autoRead);
    voiceSelectWrapper.style.display = settings.autoRead ? 'block' : 'none';
  });

  voiceSelect.addEventListener('change', (e) => {
    settings.selectedVoice = e.target.value;
    localStorage.setItem('selectedVoice', settings.selectedVoice);
  });

  clearAllDataBtn.addEventListener('click', clearAllData);

  // Suggested Prompts Click listeners
  document.querySelectorAll('.suggested-prompt-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const text = btn.querySelector('.prompt-text').textContent;
      userInput.value = text;
      userInput.focus();
      adjustTextareaHeight();
    });
  });

  // Image Upload listeners
  attachBtn.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', handleImageUpload);
  removeImageBtn.addEventListener('click', clearImageAttachment);

  // Auto grow textarea
  userInput.addEventListener('input', adjustTextareaHeight);

  // Form Submit (Send Message)
  chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    handleSendMessage();
  });

  // Textarea submission on Enter key
  userInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      chatForm.dispatchEvent(new Event('submit'));
    }
  });
}

// --- Textarea Auto-Resize ---
function adjustTextareaHeight() {
  userInput.style.height = 'auto';
  userInput.style.height = (userInput.scrollHeight - 10) + 'px';
}

// --- Image Attachment Logic ---
function handleImageUpload(e) {
  const file = e.target.files[0];
  if (!file) return;

  if (!file.type.match('image.*')) {
    alert("Please select an image file (JPEG, PNG, WebP).");
    return;
  }

  const reader = new FileReader();
  reader.onload = (event) => {
    selectedImageData = {
      mimeType: file.type,
      data: event.target.result.split(',')[1] // Extract raw base64 string
    };
    imagePreview.src = event.target.result;
    imageName.textContent = file.name;
    imagePreviewBar.style.display = 'flex';
  };
  reader.readAsDataURL(file);
}

function clearImageAttachment() {
  selectedImageData = null;
  fileInput.value = '';
  imagePreview.src = '';
  imageName.textContent = '';
  imagePreviewBar.style.display = 'none';
}

// --- Speech Recognition (Speech-to-Text) ---
function setupSpeechRecognition() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    voiceInputBtn.style.display = 'none';
    console.log("Speech recognition not supported in this browser.");
    return;
  }

  recognition = new SpeechRecognition();
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.lang = 'en-US';

  recognition.onstart = () => {
    voiceInputBtn.classList.add('recording');
    micIcon.setAttribute('stroke', '#ef4444');
    statusText.textContent = "Listening...";
  };

  recognition.onerror = (e) => {
    console.error("Speech recognition error", e);
    stopRecognition();
  };

  recognition.onend = () => {
    stopRecognition();
  };

  recognition.onresult = (e) => {
    const transcript = e.results[0][0].transcript;
    userInput.value = (userInput.value + " " + transcript).trim();
    userInput.focus();
    adjustTextareaHeight();
  };

  voiceInputBtn.addEventListener('click', () => {
    if (voiceInputBtn.classList.contains('recording')) {
      recognition.stop();
    } else {
      recognition.start();
    }
  });
}

function stopRecognition() {
  voiceInputBtn.classList.remove('recording');
  micIcon.setAttribute('stroke', 'currentColor');
  statusText.textContent = "Gemini Ready";
}

// --- Speech Synthesis (Text-to-Speech) ---
function setupSpeechSynthesis() {
  if (!window.speechSynthesis) {
    autoReadToggle.closest('.setting-group').style.display = 'none';
    return;
  }

  function populateVoices() {
    const voices = window.speechSynthesis.getVoices();
    voiceSelect.innerHTML = '';
    voices.forEach(voice => {
      const option = document.createElement('option');
      option.value = voice.name;
      option.textContent = `${voice.name} (${voice.lang})`;
      if (voice.name === settings.selectedVoice) {
        option.selected = true;
      }
      voiceSelect.appendChild(option);
    });
  }

  populateVoices();
  if (window.speechSynthesis.onvoiceschanged !== undefined) {
    window.speechSynthesis.onvoiceschanged = populateVoices;
  }
}

function playSpeech(msgId, text, btnElement) {
  stopSpeech();
  
  // Clean markdown out of the spoken text
  const cleanText = text
    .replace(/[*_`#]/g, '')
    .replace(/\[(.*?)\]\(.*?\)/g, '$1')
    .replace(/<\/?[^>]+(>|$)/g, ""); // Strip HTML tags
    
  const utterance = new SpeechSynthesisUtterance(cleanText);
  const voices = window.speechSynthesis.getVoices();
  const selectedVoiceName = voiceSelect.value;
  const voice = voices.find(v => v.name === selectedVoiceName);
  
  if (voice) utterance.voice = voice;
  
  utterance.onend = () => {
    stopSpeech();
  };

  utterance.onerror = () => {
    stopSpeech();
  };

  speechPlayingMessageId = msgId;
  btnElement.innerHTML = `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="icon-xs">
      <rect x="6" y="4" width="4" height="16"></rect>
      <rect x="14" y="4" width="4" height="16"></rect>
    </svg>
    Stop
  `;
  btnElement.classList.add('speaking');
  
  window.speechSynthesis.speak(utterance);
}

function stopSpeech() {
  window.speechSynthesis.cancel();
  if (speechPlayingMessageId) {
    const speakBtn = document.querySelector(`#msg-${speechPlayingMessageId} .message-actions button.speaking`);
    if (speakBtn) {
      speakBtn.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="icon-xs">
          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
          <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path>
        </svg>
        Speak
      `;
      speakBtn.classList.remove('speaking');
    }
  }
  speechPlayingMessageId = null;
}

// --- Main Chat Send Message logic ---
async function handleSendMessage() {
  const text = userInput.value.trim();
  if (!text && !selectedImageData) return;

  const currentChat = chats.find(c => c.id === activeChatId);
  if (!currentChat) return;

  // Stop any playing speech
  stopSpeech();

  // Construct parts for this message
  const parts = [];
  if (text) {
    parts.push({ text: text });
  }
  if (selectedImageData) {
    parts.push({
      inlineData: {
        mimeType: selectedImageData.mimeType,
        data: selectedImageData.data
      }
    });
  }

  // Construct message object
  const userMsg = {
    id: Date.now().toString(),
    role: 'user',
    parts: parts
  };

  // Add to active chat
  currentChat.messages.push(userMsg);
  
  // Set chat title if it's the first message
  if (currentChat.messages.length === 1 && text) {
    currentChat.title = text.length > 22 ? text.substring(0, 22) + '...' : text;
  }

  saveChatsToStorage();
  renderChatList();
  renderActiveMessages();

  // Clear inputs immediately
  userInput.value = '';
  adjustTextareaHeight();
  clearImageAttachment();

  // Set typing indicator
  statusText.textContent = "Gemini thinking...";
  const indicator = document.querySelector('.workspace-header .status-indicator');
  indicator.className = "status-indicator thinking";

  // Create temporary empty assistant response
  const assistantMsgId = (Date.now() + 1).toString();
  const assistantMsg = {
    id: assistantMsgId,
    role: 'assistant',
    parts: [{ text: '' }],
    isGenerating: true
  };
  currentChat.messages.push(assistantMsg);
  appendMessageElement(assistantMsg);
  scrollToBottom();

  const assistantBubble = document.getElementById(`msg-${assistantMsgId}`);
  const mdContentDiv = assistantBubble.querySelector('.markdown-content');
  
  // Add typing dots in the response container
  mdContentDiv.innerHTML = `
    <div class="typing-indicator">
      <div class="typing-dot"></div>
      <div class="typing-dot"></div>
      <div class="typing-dot"></div>
    </div>
  `;

  try {
    // Send standard request for streaming API
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: currentChat.messages.slice(0, -1), // Send all messages except the active generation one
        model: settings.model,
        systemInstruction: settings.systemInstruction,
        temperature: settings.temperature
      })
    });

    if (!response.ok) {
      throw new Error(`HTTP Error status: ${response.status}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let assistantText = '';
    let isFirstChunk = true;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value, { stream: true });
      const lines = chunk.split('\n');

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const dataStr = line.slice(6).trim();
          if (dataStr === '[DONE]') {
            continue;
          }
          
          try {
            const data = JSON.parse(dataStr);
            if (data.error) {
              throw new Error(data.error);
            }
            if (data.text) {
              if (isFirstChunk) {
                // Clear typing indicator on first token
                mdContentDiv.innerHTML = '';
                isFirstChunk = false;
              }
              assistantText += data.text;
              
              // Incrementally render markdown
              mdContentDiv.innerHTML = marked.parse(assistantText);
              scrollToBottom();
            }
          } catch (e) {
            console.error("Error parsing stream chunk:", e);
          }
        }
      }
    }

    // Completion cleanup
    assistantMsg.isGenerating = false;
    assistantMsg.parts[0].text = assistantText;
    saveChatsToStorage();
    
    // Rerender active messages to insert final markup, syntax highlighting and play button bindings
    renderActiveMessages();

    // Trigger TTS if auto-read is set
    if (settings.autoRead) {
      const speakBtn = document.querySelector(`#msg-${assistantMsgId} .message-actions button.btn-msg-action:nth-child(2)`);
      if (speakBtn) {
        playSpeech(assistantMsgId, assistantText, speakBtn);
      }
    }

  } catch (error) {
    console.error("Generation Error:", error);
    mdContentDiv.innerHTML = `<span style="color: var(--danger)"><strong>Error:</strong> Failed to fetch response. ${error.message}</span>`;
    assistantMsg.isGenerating = false;
    assistantMsg.parts[0].text = `Error: ${error.message}`;
    saveChatsToStorage();
  } finally {
    statusText.textContent = "Gemini Ready";
    indicator.className = "status-indicator online";
  }
}

// --- Helper Utilities ---
function scrollToBottom() {
  messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

function escapeHTML(str) {
  return str.replace(/[&<>'"]/g, 
    tag => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[tag] || tag)
  );
}

// Start application
window.addEventListener('DOMContentLoaded', init);
