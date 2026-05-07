import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import multer from 'multer';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { query, initDb } from './db.js';
import { authenticateToken } from './authMiddleware.js';
import { processAndStoreDocument } from './documentProcessor.js';
import { retrieveContext, generateResponse } from './chatProcessor.js';

dotenv.config();

const app = express();
const port = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

const upload = multer({ dest: 'uploads/' });

// Initialize DB on startup
initDb();

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'RAG Assistant API is running' });
});

// Authentication Routes
app.post('/api/auth/register', async (req, res) => {
    try {
        const { name, email, password } = req.body;
        if (!name || !email || !password) {
            return res.status(400).json({ message: 'Missing required fields' });
        }

        // Check if user exists
        const userExists = await query('SELECT * FROM users WHERE email = $1', [email]);
        if (userExists.rows.length > 0) {
            return res.status(400).json({ message: 'User already exists' });
        }

        // Hash password
        const saltRounds = 10;
        const password_hash = await bcrypt.hash(password, saltRounds);

        // Insert user
        const newUser = await query(
            'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, name, email',
            [name, email, password_hash]
        );

        // Generate JWT
        const token = jwt.sign({ id: newUser.rows[0].id }, process.env.JWT_SECRET || 'fallback_secret', { expiresIn: '1d' });

        res.status(201).json({ user: newUser.rows[0], token });
    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});

app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return res.status(400).json({ message: 'Missing required fields' });
        }

        // Find user
        const user = await query('SELECT * FROM users WHERE email = $1', [email]);
        if (user.rows.length === 0) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        // Verify password
        const isMatch = await bcrypt.compare(password, user.rows[0].password_hash);
        if (!isMatch) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        // Generate JWT
        const token = jwt.sign({ id: user.rows[0].id }, process.env.JWT_SECRET || 'fallback_secret', { expiresIn: '1d' });

        res.json({ user: { id: user.rows[0].id, name: user.rows[0].name, email: user.rows[0].email }, token });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});

// Document Routes
app.post('/api/documents/upload', authenticateToken, upload.single('file'), async (req, res) => {
    if (!req.file) return res.status(400).json({ message: 'No file uploaded' });
    
    try {
        // Insert into DB
        const result = await query(
            'INSERT INTO documents (user_id, filename) VALUES ($1, $2) RETURNING id',
            [req.user.id, req.file.originalname]
        );
        const documentId = result.rows[0].id;

        // Process file (extract, chunk, embed, store in Chroma)
        const processResult = await processAndStoreDocument(req.file, documentId);

        res.status(201).json({ message: 'Document uploaded and processed', documentId, chunks: processResult.chunksCount });
    } catch (error) {
        console.error('Upload error:', error);
        res.status(500).json({ message: 'Error processing document' });
    }
});

app.get('/api/documents', authenticateToken, async (req, res) => {
    try {
        const result = await query('SELECT * FROM documents WHERE user_id = $1 ORDER BY upload_time DESC', [req.user.id]);
        res.json({ documents: result.rows });
    } catch (error) {
        console.error('Fetch documents error:', error);
        res.status(500).json({ message: 'Error fetching documents' });
    }
});

app.delete('/api/documents/:id', authenticateToken, async (req, res) => {
    try {
        const docId = req.params.id;
        
        // Check ownership
        const docCheck = await query('SELECT * FROM documents WHERE id = $1 AND user_id = $2', [docId, req.user.id]);
        if (docCheck.rows.length === 0) {
            return res.status(404).json({ message: 'Document not found or unauthorized' });
        }

        // Delete from Postgres
        await query('DELETE FROM documents WHERE id = $1', [docId]);

        // Delete from ChromaDB
        try {
            const { getOrCreateCollection } = await import('./chromaClient.js');
            const collection = await getOrCreateCollection();
            await collection.delete({
                where: { document_id: { $eq: Number(docId) } }
            });
        } catch (chromaErr) {
            console.error('Failed to delete from ChromaDB:', chromaErr);
            // Non-fatal, proceed
        }

        res.json({ message: 'Document deleted successfully' });
    } catch (error) {
        console.error('Delete document error:', error);
        res.status(500).json({ message: 'Error deleting document' });
    }
});

// Chat Routes
app.post('/api/chat/query', authenticateToken, async (req, res) => {
    try {
        const { query: userQuery } = req.body;
        if (!userQuery) return res.status(400).json({ message: 'Query is required' });

        // 1. Retrieve context
        const contexts = await retrieveContext(userQuery, req.user.id);
        
        // 2. Generate Response
        const responseText = await generateResponse(userQuery, contexts);

        // 3. Save to database
        const savedChat = await query(
            'INSERT INTO chats (user_id, query, response) VALUES ($1, $2, $3) RETURNING *',
            [req.user.id, userQuery, responseText]
        );

        // Map contexts to citations
        const citations = [...new Set(contexts.map(c => c.metadata.filename))];

        res.json({ 
            chat: savedChat.rows[0],
            citations
        });
    } catch (error) {
        console.error('Chat query error:', error);
        import('fs').then(fs => fs.writeFileSync('chat_error.log', String(error.stack || error)));
        res.status(500).json({ message: 'Error processing chat query' });
    }
});

app.get('/api/chat/history', authenticateToken, async (req, res) => {
    try {
        const result = await query('SELECT * FROM chats WHERE user_id = $1 ORDER BY created_at ASC', [req.user.id]);
        res.json({ history: result.rows });
    } catch (error) {
        console.error('Fetch chat history error:', error);
        res.status(500).json({ message: 'Error fetching chat history' });
    }
});

app.delete('/api/chat/history', authenticateToken, async (req, res) => {
    try {
        await query('DELETE FROM chats WHERE user_id = $1', [req.user.id]);
        res.json({ message: 'Chat history cleared successfully' });
    } catch (error) {
        console.error('Clear chat error:', error);
        res.status(500).json({ message: 'Error clearing chat history' });
    }
});

// Tools Routes
app.post('/api/tools/summarize-url', authenticateToken, async (req, res) => {
    try {
        const { url } = req.body;
        if (!url) return res.status(400).json({ message: 'URL is required' });

        // Fetch URL content
        const response = await fetch(url);
        if (!response.ok) throw new Error('Failed to fetch URL');
        
        const html = await response.text();
        
        // Very basic HTML to text (stripping scripts, styles, and tags)
        const text = html
            .replace(/<script[^>]*>([\s\S]*?)<\/script>/gi, '')
            .replace(/<style[^>]*>([\s\S]*?)<\/style>/gi, '')
            .replace(/<[^>]+>/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
            .substring(0, 30000); // Limit to ~30k chars to avoid token limits

        // Summarize with Gemini
        const { GoogleGenAI } = await import('@google/genai');
        const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
        
        const prompt = `Please provide a comprehensive but concise summary of the following web page content. Structure your summary with bullet points highlighting the key takeaways.\n\nContent:\n${text}`;
        
        let aiResponse = null;
        let attempt = 0;
        const maxRetries = 3;
        
        while (attempt < maxRetries) {
            try {
                aiResponse = await ai.models.generateContent({
                    model: 'gemini-2.5-flash',
                    contents: prompt,
                });
                break; // Success, exit loop
            } catch (error) {
                attempt++;
                if (attempt >= maxRetries || (error.status !== 503 && error.status !== 429)) {
                    throw error;
                }
                console.warn(`Summarize API Error ${error.status}. Retrying in ${attempt * 2} seconds...`);
                await new Promise(resolve => setTimeout(resolve, attempt * 2000));
            }
        }

        res.json({ summary: aiResponse.text });
    } catch (error) {
        console.error('Summarize URL error:', error);
        res.status(500).json({ message: 'Error summarizing URL' });
    }
});

app.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});
