// services/openaiService.js - Handles OpenAI API interactions
const axios = require('axios');

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-3.5-turbo';

// System prompt - customize this to change the bot's personality
const SYSTEM_PROMPT = `You are a helpful and friendly AI assistant for a business. 
Your responses should be:
- Professional but warm and approachable
- Concise (under 200 words when possible)
- Helpful and informative
- Appropriate for social media DMs

Never share personal information or make promises you can't keep.
If you don't know something, politely say so and offer to connect the user with a human.`;

/**
 * Get an AI response from OpenAI based on user input
 * @param {string} userMessage - The user's message
 * @returns {Promise<string>} - The AI-generated response
 */
async function getAIResponse(userMessage) {
    // Validate input
    if (!userMessage || userMessage.trim().length === 0) {
        throw new Error('User message is required');
    }
    if (!OPENAI_API_KEY) {
        throw new Error('OPENAI_API_KEY is not set in environment variables');
    }

    try {
        const response = await axios.post(
            'https://api.openai.com/v1/chat/completions',
            {
                model: OPENAI_MODEL,
                messages: [
                    { 
                        role: 'system', 
                        content: SYSTEM_PROMPT 
                    },
                    { 
                        role: 'user', 
                        content: userMessage 
                    }
                ],
                max_tokens: 250,
                temperature: 0.7, // Controls creativity (0-1)
                presence_penalty: 0.6, // Encourage diverse topics
                frequency_penalty: 0.3 // Avoid repetition
            },
            {
                headers: {
                    'Authorization': `Bearer ${OPENAI_API_KEY}`,
                    'Content-Type': 'application/json'
                },
                timeout: 15000 // 15 second timeout
            }
        );

        // Extract and clean the response
        const aiResponse = response.data.choices[0]?.message?.content?.trim();
        
        if (!aiResponse) {
            throw new Error('Empty response from OpenAI');
        }

        return aiResponse;

    } catch (error) {
        // Detailed error handling
        if (error.response) {
            // OpenAI API error
            console.error('❌ OpenAI API Error:', {
                status: error.response.status,
                statusText: error.response.statusText,
                data: error.response.data
            });

            const errorCode = error.response.data?.error?.code;
            if (errorCode === 'insufficient_quota') {
                throw new Error('OpenAI API quota exceeded. Please check your billing.');
            } else if (errorCode === 'rate_limit_exceeded') {
                throw new Error('Too many requests. Please try again later.');
            } else if (errorCode === 'invalid_api_key') {
                throw new Error('Invalid OpenAI API key. Please check your configuration.');
            }
            
        } else if (error.request) {
            // Network error
            console.error('❌ OpenAI No Response:', error.request);
            throw new Error('Network error - OpenAI API is not responding');
        }
        
        // Re-throw the error with a more user-friendly message
        throw new Error(`Failed to get AI response: ${error.message}`);
    }
}

/**
 * Get a streaming response from OpenAI (for larger messages)
 * @param {string} userMessage - The user's message
 * @param {Function} onChunk - Callback for each chunk of text
 */
async function getStreamingAIResponse(userMessage, onChunk) {
    // This is useful for very long responses
    if (!OPENAI_API_KEY) {
        throw new Error('OPENAI_API_KEY is not set');
    }

    const response = await axios.post(
        'https://api.openai.com/v1/chat/completions',
        {
            model: OPENAI_MODEL,
            messages: [
                { role: 'system', content: SYSTEM_PROMPT },
                { role: 'user', content: userMessage }
            ],
            max_tokens: 500,
            temperature: 0.7,
            stream: true
        },
        {
            headers: {
                'Authorization': `Bearer ${OPENAI_API_KEY}`,
                'Content-Type': 'application/json'
            },
            responseType: 'stream'
        }
    );

    // Process the stream
    let fullResponse = '';
    return new Promise((resolve, reject) => {
        response.data.on('data', (chunk) => {
            const lines = chunk.toString().split('\n');
            for (const line of lines) {
                if (line.startsWith('data: ') && line !== 'data: [DONE]') {
                    try {
                        const data = JSON.parse(line.slice(6));
                        const content = data.choices[0]?.delta?.content || '';
                        if (content) {
                            fullResponse += content;
                            if (onChunk) onChunk(content);
                        }
                    } catch (e) {
                        console.error('Error parsing stream chunk:', e);
                    }
                }
            }
        });

        response.data.on('end', () => {
            resolve(fullResponse);
        });

        response.data.on('error', (error) => {
            reject(error);
        });
    });
}

module.exports = { 
    getAIResponse,
    getStreamingAIResponse,
    SYSTEM_PROMPT
};