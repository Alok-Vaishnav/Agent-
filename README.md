# AI Code Fix Agent

The project has two separate JavaScript applications:

- `backend/` — Express API, NVIDIA NIM service, MongoDB user accounts and quota.
- `client/` — Next.js interface for registration, login, and the AI assistant.

## Configure MongoDB and backend environment

Copy `backend/.env.example` to `backend/.env` if you do not already have a backend `.env`. Set:

- `MONGODB_URI` to a running MongoDB connection string. The example uses a local MongoDB database; for MongoDB Atlas, use the connection string from your Atlas cluster and allow your development IP in Atlas Network Access.
- `JWT_SECRET` to a long random secret. Keep it server-side.
- `GEMINI_API_KEY` to your Google Gemini API key when using Gemini. Keep it only in `backend/.env`.
- `GEMINI_MODEL` is optional and defaults to `gemini-2.5-flash`.
- `NVIDIA_API_KEY` to your NVIDIA API key when using NVIDIA NIM. Keep it only in `backend/.env`.
- `NVIDIA_MODEL` is set to `meta/llama-3.3-70b-instruct` in the example.
- `DEFAULT_AI_PROVIDER` is optional and defaults to `gemini`; choose `gemini` or `nvidia`. The selected provider must have its API key configured.
- `CLIENT_ORIGIN` should match the client URL, normally `http://localhost:3000`.
- `COOKIE_SAME_SITE` defaults to `lax` for local development and same-site deployments. For a frontend and API hosted on different sites, use `none` with HTTPS so the HttpOnly cookie can be sent cross-site; production mode enables the `Secure` cookie flag.

The current development `.env` has a local MongoDB URI. Start MongoDB locally or replace that URI with your Atlas connection string before starting the backend. Do not commit either `.env` file.

## Start the backend

```powershell
cd backend
npm install
npm run dev
```

The API runs at `http://localhost:5000`; the health endpoint is `http://localhost:5000/api/health`.

## Start the client

In a second terminal:

```powershell
cd client
Copy-Item .env.example .env.local
npm install
npm run dev
```

Open `http://localhost:3000`. `NEXT_PUBLIC_API_URL` in `client/.env.local` should point to the backend, normally `http://localhost:5000`.

Register an account. The HttpOnly session cookie is shared with the API using credentialed requests; the client never receives a JWT or NVIDIA key. The assistant accepts a natural-language request plus optional code, language, and error message.

## Daily question limit

The API reserves one of each user's 20 daily requests in MongoDB before contacting NVIDIA NIM. A successful response converts the reservation into a used request. If the provider fails, the reservation is released. The user/date usage document has a unique index, and reservation updates are atomic, so concurrent requests cannot exceed the limit. The date key is UTC; a new quota starts at midnight UTC. `GET /api/usage` and successful agent responses include usage information.

Authentication routes are `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, and `GET /api/auth/me`. AI requests require the HttpOnly session cookie at `POST /api/agent/ask`.

## Tests

Run backend integration tests with `cd backend; npm test`. They use an ephemeral MongoDB instance and mock NVIDIA responses to verify account handling and quota enforcement without spending AI credits. The real NVIDIA integration can be verified separately by submitting a request in the assistant after configuring MongoDB and the API key.
