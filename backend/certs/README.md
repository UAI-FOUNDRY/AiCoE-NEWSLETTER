# Database SSL certificate

Put Supabase's CA certificate here as `prod-ca-2021.crt`.

1. Open the Supabase dashboard → your project → **Project Settings → Database → SSL Configuration**.
2. Click **Download certificate**.
3. Save the file in this folder as `prod-ca-2021.crt`.

The backend loads `backend/certs/prod-ca-2021.crt` automatically. To keep it elsewhere, set
`DB_SSL_CA_PATH` in `backend/.env` (absolute path, or relative to the `backend` folder).

This is Supabase's public CA certificate, not a secret, so it is safe to commit.
