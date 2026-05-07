import { getOrCreateCollection } from './chromaClient.js';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import { query } from './db.js';

dotenv.config();

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || 'mock_key' });

const withRetry = async (fn, maxRetries = 3) => {
    let attempt = 0;
    while (attempt < maxRetries) {
        try {
            return await fn();
        } catch (error) {
            attempt++;
            if (attempt >= maxRetries || (error.status !== 503 && error.status !== 429)) {
                throw error;
            }
            console.warn(`API Error ${error.status}. Retrying in ${attempt * 2} seconds...`);
            await new Promise(resolve => setTimeout(resolve, attempt * 2000));
        }
    }
};

export const generateQueryEmbedding = async (text) => {
    if (!process.env.GEMINI_API_KEY) {
        console.warn("No GEMINI_API_KEY found, using mock embeddings for query.");
        return Array.from({ length: 768 }, () => Math.random());
    }
    
    try {
        await new Promise(resolve => setTimeout(resolve, 1000)); // Rate limit protection
        const response = await withRetry(() => ai.models.embedContent({
            model: 'gemini-embedding-2',
            contents: text,
        }));
        return response.embeddings[0].values;
    } catch (error) {
        console.error("Error generating query embedding:", error);
        throw error;
    }
};

export const retrieveContext = async (queryText, userId) => {
    try {
        // Find documents belonging to the user
        const docsResult = await query('SELECT id FROM documents WHERE user_id = $1', [userId]);
        const userDocIds = docsResult.rows.map(row => row.id);
        
        if (userDocIds.length === 0) {
            return []; // No documents to search
        }

        const queryEmbedding = await generateQueryEmbedding(queryText);
        const collection = await getOrCreateCollection();

        // Query ChromaDB
        const results = await collection.query({
            queryEmbeddings: [queryEmbedding],
            nResults: 5,
            where: {
                document_id: { $in: userDocIds }
            }
        });

        // Combine the retrieved document chunks
        const contexts = [];
        if (results.documents && results.documents[0]) {
            for (let i = 0; i < results.documents[0].length; i++) {
                contexts.push({
                    text: results.documents[0][i],
                    metadata: results.metadatas[0][i]
                });
            }
        }
        
        return contexts;
    } catch (error) {
        console.error("Error retrieving context:", error);
        throw error;
    }
};

export const generateResponse = async (userQuery, contexts) => {
    if (!process.env.GEMINI_API_KEY) {
        return "This is a mock response. Please provide a GEMINI_API_KEY in the .env file to enable real AI generation. Retrieved " + contexts.length + " context chunks.";
    }

    try {
        const contextString = contexts.map((c, i) => `[Source: ${c.metadata.filename}]\n${c.text}`).join('\n\n');
        
        const prompt = `
You are a helpful AI assistant. Use the following context retrieved from the user's documents to answer their question.
If the answer is not contained in the context, say "I couldn't find the answer in your uploaded documents."
Do not make up information.

Context:
${contextString}

User Question: ${userQuery}
`;

        await new Promise(resolve => setTimeout(resolve, 1000)); // Rate limit protection
        const response = await withRetry(() => ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
        }));

        return response.text;
    } catch (error) {
        console.error("Error generating LLM response:", error);
        throw error;
    }
};
