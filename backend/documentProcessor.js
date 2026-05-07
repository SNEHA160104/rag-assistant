import fs from 'fs';
import pdfParse from 'pdf-parse';
import mammoth from 'mammoth';
import { getOrCreateCollection } from './chromaClient.js';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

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

export const extractTextFromPdf = async (filePath) => {
    const dataBuffer = fs.readFileSync(filePath);
    const data = await pdfParse(dataBuffer);
    return data.text;
};

export const chunkText = (text, chunkSize = 500, overlap = 100) => {
    const words = text.split(/\s+/);
    const chunks = [];
    let i = 0;
    while (i < words.length) {
        const chunk = words.slice(i, i + chunkSize).join(' ');
        chunks.push(chunk);
        i += (chunkSize - overlap);
    }
    return chunks;
};

export const generateEmbeddings = async (texts) => {
    if (!process.env.GEMINI_API_KEY) {
        console.warn("No GEMINI_API_KEY found, using mock embeddings.");
        return texts.map(() => Array.from({ length: 768 }, () => Math.random()));
    }
    
    try {
        const embeddings = [];
        // Process in batches if necessary, but for simplicity we map over them
        for (const text of texts) {
            const response = await withRetry(() => ai.models.embedContent({
                model: 'gemini-embedding-2',
                contents: text,
            }));
            embeddings.push(response.embeddings[0].values);
            // Delay for 1 second to avoid rate limits on free tier
            await new Promise(resolve => setTimeout(resolve, 1000));
        }
        return embeddings;
    } catch (error) {
        console.error("Error generating embeddings:", error);
        throw error;
    }
};

export const processAndStoreDocument = async (file, documentId) => {
    try {
        // 1. Extract Text
        let text = '';
        if (file.mimetype === 'application/pdf') {
            text = await extractTextFromPdf(file.path);
        } else if (file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' || file.originalname.endsWith('.docx')) {
            const result = await mammoth.extractRawText({ path: file.path });
            text = result.value;
        } else {
            text = fs.readFileSync(file.path, 'utf8');
        }

        // 2. Chunk Text
        const chunks = chunkText(text);

        // 3. Generate Embeddings
        const embeddings = await generateEmbeddings(chunks);

        // 4. Store in ChromaDB
        const collection = await getOrCreateCollection();
        
        const ids = chunks.map((_, i) => `doc_${documentId}_chunk_${i}`);
        const metadatas = chunks.map((_, i) => ({
            document_id: documentId,
            filename: file.originalname,
            chunk_id: i
        }));

        await collection.add({
            ids: ids,
            embeddings: embeddings,
            metadatas: metadatas,
            documents: chunks
        });

        console.log(`Document ${documentId} processed and stored in ChromaDB.`);
        
        // Clean up file
        fs.unlinkSync(file.path);
        
        return { success: true, chunksCount: chunks.length };
    } catch (error) {
        console.error("Error processing document:", error);
        fs.writeFileSync('error.log', String(error.stack || error));
        if (fs.existsSync(file.path)) fs.unlinkSync(file.path);
        throw error;
    }
};
