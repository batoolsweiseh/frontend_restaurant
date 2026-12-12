# Restaurant app

Next.js frontend for the restaurant application. Data requests go through the
Next.js API routes to the Express backend; the frontend does not connect to
Neon directly.

## Local setup

1. In `backend_resturant`, copy `.env.example` to `.env` and set
   `DATABASE_URL` to the pooled connection string from your Neon dashboard.
   Keep the connection string private.
2. Run `backend_resturant/database/schema.sql` against your Neon database using
   the Neon SQL Editor.
3. Start the backend from `backend_resturant`:

   ```powershell
   npm install
   npm run dev
   ```

4. In this directory, copy `.env.example` to `.env.local`. For local
   development it sets `BACKEND_API_URL=http://localhost:3001`.
5. Start the frontend:

   ```powershell
   npm install
   npm run dev
   ```

Open `http://localhost:3000`. Check that the backend is running at
`http://localhost:3001/api/v1/health`. Database-backed requests need a valid
Neon `DATABASE_URL` and the schema installed; without them, they return
`503` even though the backend health endpoint responds.

For production, set `BACKEND_API_URL` to the deployed backend URL in the
frontend server environment. Configure `DATABASE_URL` only in the backend
environment, never in a `NEXT_PUBLIC_*` variable.
