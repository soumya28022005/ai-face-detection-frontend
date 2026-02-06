/**
 * APP.JS - Main Application Controller
 * Coordinates camera, emotion analysis, speech, and backend communication
 */

class EmotionCompanionApp {
    constructor() {
        // Initialize managers
        this.camera = null;
        this.emotionAnalyzer = null;
        this.speech = null;
        
        // DOM Elements
        this.messageInput = document.getElementById('messageInput');
        this.sendBtn = document.getElementById('sendBtn');
        this.chatMessages = document.getElementById('chatMessages');
        this.clearChatBtn = document.getElementById('clearChatBtn');
        this.typingIndicator = document.getElementById('typingIndicator');
        this.summaryGrid = document.getElementById('summaryGrid');
        
        // State
        this.conversationHistory = [];
        this.dailySummary = {
            happy: 0,
            sad: 0,
            neutral: 0,
            angry: 0
        };
        
        // Initialize
        this.init();
    }
    
    async init() {
        console.log('🚀 Initializing Emotion Companion App...');
        
        // Wait for DOM and face-api to load
        await this.waitForDependencies();
        
        // Initialize components
        this.camera = new CameraManager();
        this.emotionAnalyzer = new TextEmotionAnalyzer();
        this.speech = new SpeechManager();
        
        // Setup event listeners
        this.setupEventListeners();
        
        // Load conversation history from backend
        await this.loadHistory();
        
        // Load daily summary
        await this.loadDailySummary();
        
        console.log('✅ App initialized successfully!');
    }
    
    /**
     * Wait for dependencies to load
     */
    async waitForDependencies() {
        // Wait for face-api.js to load
        return new Promise((resolve) => {
            const checkInterval = setInterval(() => {
                if (typeof faceapi !== 'undefined') {
                    clearInterval(checkInterval);
                    resolve();
                }
            }, 100);
        });
    }
    
    /**
     * Setup event listeners
     */
    setupEventListeners() {
        // Send message on button click
        this.sendBtn.addEventListener('click', () => this.sendMessage());
        
        // Send message on Enter (Shift+Enter for new line)
        this.messageInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.sendMessage();
            }
        });
        
        // Auto-resize textarea
        this.messageInput.addEventListener('input', () => {
            this.messageInput.style.height = 'auto';
            this.messageInput.style.height = this.messageInput.scrollHeight + 'px';
        });
        
        // Clear chat
        this.clearChatBtn.addEventListener('click', () => this.clearChat());
    }
    
    /**
     * Send user message and get AI response
     */
    async sendMessage() {
        const userText = this.messageInput.value.trim();
        
        if (!userText) {
            return;
        }
        
        // Clear input
        this.messageInput.value = '';
        this.messageInput.style.height = 'auto';
        
        // Add user message to UI
        this.addMessage('user', userText);
        
        // Analyze text emotion
        const textEmotion = this.emotionAnalyzer.analyze(userText);
        
        // Get current face emotion from camera
        const faceEmotion = this.camera.getCurrentEmotion();
        
        // Show typing indicator
        this.showTypingIndicator();
        
        try {
            // Send to backend for analysis and response
            const response = await fetch('/api/analyze', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    userText: userText,
                    textEmotion: textEmotion,
                    faceEmotion: faceEmotion,
                    timestamp: new Date().toISOString()
                })
            });
            
            const data = await response.json();
            
            // Hide typing indicator with delay for natural feel
            setTimeout(() => {
                this.hideTypingIndicator();
                
                // Add AI response to UI
                this.addMessage('ai', data.aiResponse);
                
                // Update daily summary
                this.updateDailySummary(data.detectedEmotion || textEmotion.emotion);
                
                // Store in conversation history
                this.conversationHistory.push({
                    userText,
                    aiResponse: data.aiResponse,
                    textEmotion,
                    faceEmotion,
                    timestamp: new Date()
                });
                
            }, 1000 + Math.random() * 500); // Random delay 1-1.5s for natural typing
            
        } catch (error) {
            console.error('Error sending message:', error);
            this.hideTypingIndicator();
            this.addMessage('ai', "I'm sorry, I'm having trouble connecting right now. Please try again.");
        }
    }
    
    /**
     * Add message to chat UI
     */
    addMessage(sender, text) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${sender}-message`;
        
        const avatarSVG = sender === 'ai' ? `
            <svg width="32" height="32" viewBox="0 0 40 40" fill="none">
                <circle cx="20" cy="20" r="18" stroke="currentColor" stroke-width="2"/>
                <circle cx="14" cy="16" r="2" fill="currentColor"/>
                <circle cx="26" cy="16" r="2" fill="currentColor"/>
                <path d="M12 24 Q20 28 28 24" stroke="currentColor" stroke-width="2" fill="none"/>
            </svg>
        ` : `
            <svg width="32" height="32" viewBox="0 0 40 40" fill="none">
                <circle cx="20" cy="20" r="18" stroke="currentColor" stroke-width="2"/>
                <circle cx="20" cy="16" r="6" fill="currentColor"/>
                <path d="M8 32 Q12 26 20 26 Q28 26 32 32" stroke="currentColor" stroke-width="2" fill="none"/>
            </svg>
        `;
        
        const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        
        messageDiv.innerHTML = `
            <div class="message-avatar">
                ${avatarSVG}
            </div>
            <div class="message-content">
                <div class="message-text">${this.escapeHtml(text)}</div>
                <div class="message-time">${time}</div>
            </div>
        `;
        
        this.chatMessages.appendChild(messageDiv);
        
        // Scroll to bottom
        this.scrollToBottom();
    }
    
    /**
     * Show typing indicator
     */
    showTypingIndicator() {
        this.typingIndicator.style.display = 'flex';
        this.scrollToBottom();
    }
    
    /**
     * Hide typing indicator
     */
    hideTypingIndicator() {
        this.typingIndicator.style.display = 'none';
    }
    
    /**
     * Scroll chat to bottom
     */
    scrollToBottom() {
        setTimeout(() => {
            this.chatMessages.scrollTop = this.chatMessages.scrollHeight;
        }, 100);
    }
    
    /**
     * Escape HTML to prevent XSS
     */
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
    
    /**
     * Clear chat history
     */
    clearChat() {
        if (confirm('Are you sure you want to clear the chat history?')) {
            // Keep welcome message, remove others
            const messages = this.chatMessages.querySelectorAll('.message');
            for (let i = 1; i < messages.length; i++) {
                messages[i].remove();
            }
            
            this.conversationHistory = [];
        }
    }
    
    /**
     * Update daily emotion summary
     */
    updateDailySummary(emotion) {
        if (this.dailySummary.hasOwnProperty(emotion)) {
            this.dailySummary[emotion]++;
            this.renderDailySummary();
        }
    }
    
    /**
     * Render daily summary UI
     */
    renderDailySummary() {
        const emotionIcons = {
            happy: '😊',
            sad: '😢',
            neutral: '😐',
            angry: '😠'
        };
        
        const emotionNames = {
            happy: 'Happy',
            sad: 'Sad',
            neutral: 'Neutral',
            angry: 'Angry'
        };
        
        this.summaryGrid.innerHTML = '';
        
        for (const [emotion, count] of Object.entries(this.dailySummary)) {
            const item = document.createElement('div');
            item.className = 'summary-item';
            item.innerHTML = `
                <div class="summary-emotion">${emotionIcons[emotion]} ${emotionNames[emotion]}</div>
                <div class="summary-count">${count} ${count === 1 ? 'time' : 'times'}</div>
            `;
            this.summaryGrid.appendChild(item);
        }
    }
    
    /**
     * Load conversation history from backend
     */
    async loadHistory() {
        try {
            const response = await fetch('/api/history?limit=10');
            const data = await response.json();
            
            if (data.history && data.history.length > 0) {
                console.log(`📜 Loaded ${data.history.length} previous conversations`);
                // Optionally display recent conversations
            }
        } catch (error) {
            console.error('Error loading history:', error);
        }
    }
    
    /**
     * Load daily emotion summary from backend
     */
    async loadDailySummary() {
        try {
            const response = await fetch('/api/summary');
            const data = await response.json();
            
            if (data.summary) {
                this.dailySummary = {
                    happy: data.summary.happy || 0,
                    sad: data.summary.sad || 0,
                    neutral: data.summary.neutral || 0,
                    angry: data.summary.angry || 0
                };
                this.renderDailySummary();
                console.log('📊 Daily summary loaded');
            }
        } catch (error) {
            console.error('Error loading summary:', error);
            // Use default empty summary
            this.renderDailySummary();
        }
    }
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.app = new EmotionCompanionApp();
});