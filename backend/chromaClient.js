import { ChromaClient } from 'chromadb';
import dotenv from 'dotenv';

dotenv.config();

const chromaClient = new ChromaClient({ path: process.env.CHROMA_DB_URL || 'http://localhost:8000' });

export const getOrCreateCollection = async (collectionName = 'rag_documents') => {
    try {
        const collection = await chromaClient.getOrCreateCollection({
            name: collectionName,
            metadata: { "hnsw:space": "cosine" }
        });
        return collection;
    } catch (error) {
        console.error('Error connecting to ChromaDB:', error);
        throw error;
    }
};

export default chromaClient;
