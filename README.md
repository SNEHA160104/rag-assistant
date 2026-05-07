# AI-Powered RAG Assistant

This repository contains the code for the AI-Powered Retrieval-Augmented Generation (RAG) Assistant as specified in the `RAG_Assistant_SRS.pdf`.

## Architecture
- **Frontend**: React.js (Vite)
- **Backend**: Node.js + Express
- **Database**: PostgreSQL
- **Vector Database**: ChromaDB (can be swapped with Pinecone)

## Setup

### Prerequisites
- Node.js (v18+)
- Docker (for PostgreSQL & ChromaDB)

### 1. Database & Vector DB Services
Start PostgreSQL and ChromaDB using Docker Compose:
```bash
docker-compose up -d
```

### 2. Backend Setup
```bash
cd backend
npm install
# Copy .env.example to .env and configure keys
cp .env.example .env
npm run dev
```

### 3. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```

## Supported Features (WIP)
- Authentication
- Document Uploads & Parsing
- Context-Grounded QA (RAG)
