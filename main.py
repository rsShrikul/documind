import os
import uuid

from dotenv import load_dotenv
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from groq import Groq
from pydantic import BaseModel
from pypdf import PdfReader
from sentence_transformers import SentenceTransformer
import chromadb

load_dotenv()

app = FastAPI(title="DocuMind")

# Allow the React frontend (runs on a different port) to call this API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Loaded once when the server starts
embed_model = SentenceTransformer("all-MiniLM-L6-v2")
groq_client = Groq(api_key=os.getenv("GROQ_API_KEY"))
db_client = chromadb.PersistentClient(path="./chroma_db")
collection = db_client.get_or_create_collection(name="documind")

MODEL_NAME = "openai/gpt-oss-20b"


class Question(BaseModel):
    document_id: str
    question: str


def extract_text(file_obj):
    reader = PdfReader(file_obj)
    pages = [page.extract_text() or "" for page in reader.pages]
    return "\n".join(pages)


def chunk_text(text, chunk_size=1000, overlap=200):
    chunks = []
    start = 0
    while start < len(text):
        chunks.append(text[start:start + chunk_size])
        start += chunk_size - overlap
    return chunks


@app.post("/upload")
async def upload_pdf(file: UploadFile = File(...)):
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Please upload a PDF file.")

    try:
        text = extract_text(file.file)
    except Exception:
        raise HTTPException(status_code=400, detail="Could not read this PDF.")

    if not text.strip():
        raise HTTPException(
            status_code=400,
            detail="No text found. This may be a scanned PDF (images only).",
        )

    chunks = chunk_text(text)
    document_id = str(uuid.uuid4())

    embeddings = embed_model.encode(chunks).tolist()
    collection.add(
        ids=[f"{document_id}_{i}" for i in range(len(chunks))],
        embeddings=embeddings,
        documents=chunks,
        metadatas=[
            {"document_id": document_id, "filename": file.filename}
            for _ in chunks
        ],
    )

    return {
        "document_id": document_id,
        "filename": file.filename,
        "chunks_created": len(chunks),
    }


@app.post("/ask")
def ask_question(request: Question):
    query_embedding = embed_model.encode(request.question).tolist()

    results = collection.query(
        query_embeddings=[query_embedding],
        n_results=3,
        where={"document_id": request.document_id},
    )

    chunks = results["documents"][0]
    if not chunks:
        raise HTTPException(
            status_code=404,
            detail="Document not found. Upload a PDF first.",
        )

    context = "\n\n".join(chunks)
    prompt = f"""Answer the question using ONLY the context below.
If the answer isn't in the context, say "I don't have that information in this document."

Context:
{context}

Question: {request.question}

Answer:"""

    response = groq_client.chat.completions.create(
        model=MODEL_NAME,
        messages=[{"role": "user", "content": prompt}],
    )

    return {
        "answer": response.choices[0].message.content,
        "sources": [c[:200] for c in chunks],
    }