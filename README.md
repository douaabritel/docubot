# DocuBot

DocuBot is a document question-answering app built with React, TypeScript, FastAPI, and Gemini. It answers from indexed passages and lets you open the excerpt behind a citation. The retrieval inspector shows the cosine similarity for each passage supplied to the model.

This is my independent implementation, inspired by a document-search project I worked on with a team during an HPS hackathon. The repository ships fictional demo documents and a fictional employee profile. The employee index builder is included for experimentation.

![DocuBot showing a cited support-hours answer and two source excerpts](media/docubot-demo.png)

*Local demo with fictional documents and mocked Gemini responses. The scores shown here come from the test vectors.*

## Architecture

```mermaid
flowchart LR
  UI["React chat"] -->|"Question and recent turns"| API["FastAPI"]
  API -->|"Embed query and stream answer"| Gemini["Gemini API"]
  API -->|"Rank and filter"| Index["Local document index"]
  API -->|"Answer and passage metadata"| UI
  UI -->|"Save completed conversations"| Browser["Browser storage"]
```

The Node indexing script chunks Markdown and text files and writes embeddings to a local JSON index. FastAPI embeds each question with the index's embedding model, ranks passages by cosine similarity, and sends up to five qualifying passages to Gemini. With no qualifying passages, FastAPI sends an insufficient-evidence reply and skips text generation. The default cutoff is 0.55. It is a starting point for this corpus and can be set with `DOCUBOT_MIN_SIMILARITY` in `backend/.env`.

## Run locally

You’ll need Node.js 22.12 or newer, Python 3.11 or newer, and a Gemini API key.

```bash
npm ci
python3 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements.txt
cp backend/.env.example backend/.env
```

Set `GEMINI_API_KEY` in `backend/.env`. Generate the index from the sample documents and start FastAPI.

```bash
npm run embed
.venv/bin/python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

In another terminal, run `npm run dev -- --strictPort` and open [DocuBot](http://127.0.0.1:3000). Try **What are the support hours?** and click a numbered citation. Refresh the same address to see the conversation in **Recent chats**.

To rebuild the document index after editing the samples, run `npm run embed` and restart FastAPI. The optional `npm run embed:people` indexes the fictional employee profile. Both generated indexes are ignored by Git. Query embeddings and selected document excerpts are sent to Gemini, so use documents you have permission to send to the API.

## Tests

```bash
.venv/bin/python -m unittest discover -s tests -v
npx --no-install tsc
npm run build
```

The regression tests use a mocked Gemini transport and deterministic vectors. They check that support hours retain two sources, the Kaggle question keeps its guide, and a question about gym memberships skips generation when no match qualifies. Live retrieval scores vary with the query and index.

DocuBot runs as a local, single-user demo. Chat history stays in the current browser profile and origin. The app has no user accounts or cross-device history sync.
