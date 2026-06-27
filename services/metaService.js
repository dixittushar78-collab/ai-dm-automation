// services/metaService.js - Handles Meta API interactions
const axios = require('axios');

// Get the page access token from environment variables
const PAGE_ACCESS_TOKEN = process.env.PAGE_ACCESS_TOKEN;
const API_VERSION = 'v18.0'; // Using latest stable version

/**
 * Send a direct message to a user on Instagram or Facebook
 * @param {string} recipientId - The user's PSID (Page Scoped ID)
 * @param {string} messageText - The message to send
 * @returns {Promise} - The response from Meta API
 */
async function sendDirectMessage(recipientId, messageText) {
    // Validate inputs
    if (!recipientId) {
        throw new Error('Recipient ID is required');
    }
    if (!messageText || messageText.trim().length === 0) {
        throw new Error('Message text is required and cannot be empty');
    }
    if (!PAGE_ACCESS_TOKEN) {
        throw new Error('PAGE_ACCESS_TOKEN is not set in environment variables');
    }

    const url = `https://graph.facebook.com/${API_VERSION}/me/messages?access_token=${PAGE_ACCESS_TOKEN}`;
    
    const requestData = {
        recipient: { 
            id: recipientId 
        },
        message: { 
            text: messageText.substring(0, 2000) // Meta limits messages to 2000 chars
        },
        messaging_type: 'RESPONSE'
    };

    try {
        const response = await axios.post(url, requestData, {
            headers: {
                'Content-Type': 'application/json'
            },
            timeout: 10000 // 10 second timeout
        });
        
        console.log(`📤 Message sent to ${recipientId}: ${response.data.message_id}`);
        return {
            success: true,
            messageId: response.data.message_id,
            recipientId: recipientId,
            timestamp: new Date().toISOString()
        };
        
    } catch (error) {
        // Detailed error logging
        if (error.response) {
            // The request was made and the server responded with a status code
            // that falls out of the range of 2xx
            console.error('❌ Meta API Error Response:', {
                status: error.response.status,
                statusText: error.response.statusText,
                data: error.response.data
            });
            
            // Check for specific error codes
            const errorCode = error.response.data?.error?.code;
            if (errorCode === 10 || errorCode === 190) {
                throw new Error('Invalid or expired access token. Please regenerate your PAGE_ACCESS_TOKEN.');
            } else if (errorCode === 100) {
                throw new Error('Invalid recipient ID or message parameters.');
            } else if (errorCode === 551) {
                throw new Error('User has blocked the page or cannot be messaged.');
            }
        } else if (error.request) {
            // The request was made but no response was received
            console.error('❌ Meta API No Response:', error.request);
            throw new Error('Network error - Meta API is not responding');
        } else {
            // Something happened in setting up the request
            console.error('❌ Meta API Request Error:', error.message);
            throw error;
        }
        
        throw error;
    }
}

/**
 * Get user profile information
 * @param {string} userId - The user's PSID
 * @returns {Promise} - User profile data
 */
async function getUserProfile(userId) {
    if (!userId) {
        throw new Error('User ID is required');
    }
    if (!PAGE_ACCESS_TOKEN) {
        throw new Error('PAGE_ACCESS_TOKEN is not set');
    }

    const url = `https://graph.facebook.com/${API_VERSION}/${userId}?fields=first_name,last_name,profile_pic,locale,timezone,gender&access_token=${PAGE_ACCESS_TOKEN}`;

    try {
        const response = await axios.get(url, {
            timeout: 10000
        });
        return response.data;
    } catch (error) {
        console.error('❌ Failed to get user profile:', error.response?.data || error.message);
        throw error;
    }
}

module.exports = { 
    sendDirectMessage,
    getUserProfile
};