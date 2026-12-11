# DocuMind

Upload a PDF and ask questions about it. DocuMind is a RAG (Retrieval-Augmented Generation) app: it finds the most relevant parts of your document and gives them to an LLM, so answers are based on the document instead of guesses.

## How it works
1. **Upload:** the PDF text is extracted and split into overlapping chunks.
2. **Embed and store:** each chunk is converted to a vector with sentence-transformers and saved in ChromaDB, tagged with a document ID.
3. **Ask:** the question is embedded, the closest chunks from that document are retrieved, and they are sent to the LLM with an instruction to answer only from the context.
4. **Answer:** the reply is shown with the source snippets it used.

## Tech stack
- **Backend:** Python, FastAPI
- **Embeddings:** sentence-transformers (all-MiniLM-L6-v2)
- **Vector database:** ChromaDB
- **LLM:** Groq API
- **Frontend:** React (Vite)

## Setup

### 1. Backend
```bash
python -m venv venv
venv\Scripts\activate        # Windows
# source venv/bin/activate   # Mac/Linux
pip install -r requirements.txt
```
Create a `.env` file in the project root:
```
GROQ_API_KEY=your_key_here
```
Run the API:
```bash
uvicorn main:app --reload
```
API docs: http://127.0.0.1:8000/docs

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```
Open http://localhost:5173

## API
| Method | Endpoint | Description |
|---|---|---|
| POST | /upload | Upload a PDF. Returns a `document_id`. |
| POST | /ask | Send `document_id` and `question`. Returns an answer and sources. |

## Limitations
- Scanned PDFs (images only) are not supported yet, because there is no OCR.
- Stored documents are not cleaned up automatically.

## Roadmap
- Conversation memory in the chat
- Deployment (backend and frontend)
- Evaluation of answer quality