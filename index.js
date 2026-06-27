// index.js - Main application entry point
const express = require('express');
const cors = require('cors');
const { sendDirectMessage } = require('./services/metaService');
const { getAIResponse } = require('./services/openaiService');

// Load environment variables
require('dotenv').config();

const app = express();
const port = process.env.PORT || 10000;
const VERIFY_TOKEN = process.env.VERIFY_TOKEN;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ============================================
// HEALTH CHECK ENDPOINT
// ============================================
app.get('/', (req, res) => {
    res.status(200).json({
        status: '✅ AI Automation Bot is running!',
        timestamp: new Date().toISOString(),
        version: '1.0.0'
    });
});

// ============================================
// WEBHOOK VERIFICATION (GET)
// ============================================
app.get('/webhook', (req, res) => {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];

    // Verify the token matches
    if (mode && token === VERIFY_TOKEN) {
        console.log('✅ Webhook verified successfully!');
        res.status(200).send(challenge);
    } else {
        console.error('❌ Webhook verification failed!');
        res.sendStatus(403);
    }
});

// ============================================
// WEBHOOK EVENT HANDLER (POST)
// ============================================
app.post('/webhook', async (req, res) => {
    const body = req.body;

    // Check if this is a page subscription
    if (body.object === 'page') {
        // Process each entry (can be multiple in one request)
        for (const entry of body.entry) {
            // Check for messaging events
            if (entry.messaging) {
                for (const event of entry.messaging) {
                    const senderId = event.sender.id;
                    const recipientId = event.recipient.id;
                    const messageText = event.message?.text;
                    const postback = event.postback;
                    
                    // Handle text messages
                    if (messageText) {
                        console.log(`📩 Message from ${senderId}: "${messageText}"`);
                        await processMessage(senderId, messageText);
                    }
                    
                    // Handle postbacks (button clicks)
                    if (postback) {
                        console.log(`🔘 Postback from ${senderId}: ${postback.payload}`);
                        await processMessage(senderId, `You clicked: ${postback.payload}`);
                    }
                }
            }
        }
        res.sendStatus(200);
    } else {
        console.warn('⚠️ Received non-page event:', body);
        res.sendStatus(404);
    }
});

// ============================================
// MESSAGE PROCESSING FUNCTION
// ============================================
async function processMessage(senderId, userMessage) {
    try {
        // Log the incoming message
        console.log(`🔄 Processing message from ${senderId}...`);
        
        // 1. Get AI Response
        const aiResponse = await getAIResponse(userMessage);
        console.log(`🤖 AI Response: "${aiResponse}"`);
        
        // 2. Send AI Response back to user
        await sendDirectMessage(senderId, aiResponse);
        console.log(`✅ Reply sent successfully to ${senderId}`);
        
    } catch (error) {
        console.error('❌ Error processing message:', error);
        
        // Send error message to user (optional)
        try {
            await sendDirectMessage(senderId, 
                "😅 I'm having a moment! Please try again in a bit."
            );
        } catch (sendError) {
            console.error('❌ Failed to send error message:', sendError);
        }
    }
}

// ============================================
// START THE SERVER
// ============================================
app.listen(port, () => {
    console.log(`🚀 Server is running on port ${port}`);
    console.log(`🔗 Webhook URL: http://localhost:${port}/webhook`);
    console.log(`✅ Health Check: http://localhost:${port}`);
    console.log('📋 Environment:');
    console.log(`   - OPENAI_API_KEY: ${process.env.OPENAI_API_KEY ? '✅ Set' : '❌ Missing'}`);
    console.log(`   - PAGE_ACCESS_TOKEN: ${process.env.PAGE_ACCESS_TOKEN ? '✅ Set' : '❌ Missing'}`);
    console.log(`   - VERIFY_TOKEN: ${process.env.VERIFY_TOKEN ? '✅ Set' : '❌ Missing'}`);
});