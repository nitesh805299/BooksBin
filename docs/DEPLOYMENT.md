# BooksBin — Free deployment guide

Teen hisse hain, aur teeno ke free plans use honge:

| Hissa | Service | Free plan ki limit |
| --- | --- | --- |
| Database (PostgreSQL) | **Neon** — neon.tech | 0.5 GB storage. Kuch der use na ho to "so jaata" hai, pehli query par 1-2 second mein jaagta hai. |
| Backend (Express API) | **Render** — render.com | 15 minute koi request na aaye to server so jaata hai; agli request par ~30-50 second lagte hain jaagne mein. |
| Frontend (Next.js) | **Vercel** — vercel.com | Personal (Hobby) projects ke liye free. |

Request ka raasta deployment ke baad:

```
Browser ──> Vercel (Next.js)  ──/api/* rewrite──>  Render (Express)  ──>  Neon (PostgreSQL)
```

Browser sirf Vercel ka domain dekhta hai. `/api/...` requests Next.js backend tak "proxy" karta hai
(`frontend/next.config.ts` ka `rewrites`). Isliye login cookie first-party rehti hai aur CORS ki
jhanjhat nahi hoti.

> Pehle code GitHub par hona chahiye — teeno services GitHub repo se hi deploy karti hain.
> `.env` files Git mein nahi jaati (`.gitignore`), isliye secrets har service ke dashboard mein
> alag se daalne hote hain.

---

## Step 1 — Neon par database

1. neon.tech par GitHub se sign up karo, **New project** banao. Region: *AWS Asia Pacific (Singapore)*
   (India ke sabse paas).
2. Database name `booksbin` rakho.
3. Dashboard par **Connection string** copy karo. Woh aisa dikhta hai:
   `postgresql://USER:PASSWORD@ep-xxxx.ap-southeast-1.aws.neon.tech/booksbin?sslmode=require`
4. Yeh string kisi ko mat bhejo — isme database ka password hai.

## Step 2 — Render par backend

1. render.com par GitHub se sign up karo.
2. **New → Blueprint** chuno aur apna BooksBin repo do. Render repo ki `render.yaml` padh kar
   `booksbin-api` service bana dega.
3. Do values maangega:
   - `DATABASE_URL` = Step 1 ki Neon connection string
   - `FRONTEND_URL` = abhi ke liye `https://example.vercel.app` likh do; Step 3 ke baad asli URL se badlenge.
4. Deploy hone do. Start command pehle `prisma migrate deploy` chalata hai — yeh Neon mein saari
   tables bana deta hai.
5. Check karo: `https://booksbin-api.onrender.com/api/health` kholne par `"status":"ok"` aana chahiye.

### Catalogue daalna (sirf ek baar)

Render dashboard → `booksbin-api` → **Shell** tab mein (ya apne computer se, `DATABASE_URL` ko Neon
wali string par set karke):

```
SEED_ADMIN_EMAIL=you@example.com SEED_ADMIN_PASSWORD='choose-a-strong-one' \
SEED_CUSTOMER_EMAIL=reader@example.com SEED_CUSTOMER_PASSWORD='another-one' \
npx prisma db seed
```

Isse 593 books, 12 categories, demo stock, admin account aur 2 coupons ban jaate hain.
Admin ka password khud chuno aur kahin safe rakho.

## Step 3 — Vercel par frontend

1. vercel.com par GitHub se sign up → **Add New → Project** → BooksBin repo import karo.
2. **Root Directory** = `frontend` chuno (zaroori!). Framework apne aap Next.js pehchan lega.
3. **Environment Variables** mein:
   - `BACKEND_URL` = `https://booksbin-api.onrender.com` (aakhir mein `/` nahi)
4. **Deploy**. Mila hua URL (jaise `https://booksbin.vercel.app`) note karo.

## Step 4 — Dono ko jodna

1. Render → `booksbin-api` → Environment → `FRONTEND_URL` ko Step 3 ke asli Vercel URL se badlo
   → **Save** (service restart hogi).
2. Vercel URL kholo, sign up karo, ek book bag mein daal kar order karke dekho.
3. Admin: Step 2 mein jo admin email/password diya tha, usse sign in karo → `/admin`.

---

## Kuch zaroori baatein

- **Pehli request dheemi:** Render free server 15 minute bina request ke so jaata hai. Isse bachne ke
  liye `.github/workflows/keep-alive.yml` har 10 minute par `/api/health` ko ping karta hai. Isko chalane
  ke liye GitHub repo → Settings → Secrets and variables → Actions → **Variables** mein `BACKEND_URL`
  (Render ka URL) daalo. Ek service 24×7 jaagi rahe to bhi Render ke 750 free ghante/mahina mein aati hai.
- **Payment demo hai:** `PAYMENT_PROVIDER=demo` — koi asli paisa nahi lagta. Asli gateway (jaise
  Razorpay) ke liye merchant account, KYC aur `PaymentService` mein unka webhook format jodna hoga.
- **Email:** abhi koi email service nahi. Password-reset link Render ke **Logs** mein dikhta hai.
- **Rate limiting ke liye `TRUST_PROXY_HOPS=2`:** request pehle Vercel, phir Render ke proxy se aati hai.
  Agar login bina wajah "Too many attempts" de, to Render logs dekh kar yeh number check karna.
- **Book covers** Open Library se seedhe load hote hain. Asli dukaan ke liye image rights verify karne honge.
- **Kabhi deploy na karo** jab tak `npm test` (backend) aur `npm run build` (frontend) pass na hon.

## Naya schema change deploy karna

1. Local par `npx prisma migrate dev --name what_changed` → nayi migration file banti hai.
2. Commit + push. Render naya deploy karega aur start par `prisma migrate deploy` nayi migration lagayega.
3. Neon dashboard se deploy se pehle **branch/backup** lena achhi aadat hai.
