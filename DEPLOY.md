# Raja Rani Game — Deploy Steps (Tanglish)

Sreejith, indha 3 steps dhaan. **DATABASE_URL-a chat-la illa GitHub-la
paste pannaadha** — Render dashboard-la mattum dhaan podanum.

## Step 1: GitHub repo

1. GitHub-la pudhu repo create pannu: `raja-rani-game` (public ok — code-la
   secret edhuvum illa, `.gitignore` node_modules/.env/database-a block pannum).
2. Indha project files ellame andha repo-ku push pannu.

## Step 2: Neon database (free)

1. [neon.tech](https://neon.tech) la login panni **New Project** create pannu.
2. Region: **Singapore** select pannu. "Just Postgres" option podhum.
3. Project create aana apram **Connection string** copy panniko
   (`postgresql://...` nu start aagum). Idhu dhaan DATABASE_URL.
   Yaarukum anupaadha, chat-layum paste pannaadha.

## Step 3: Render deploy (free)

1. [render.com](https://render.com) la **New → Blueprint** select pannu.
2. GitHub repo `raja-rani-game` connect pannu. Render `render.yaml`-a
   paathu `raja-rani-game-codeqor` service-a create pannum.
3. Deploy screen-la **DATABASE_URL** kekkum — anga mattum Neon connection
   string-a paste pannu.
4. **Apply / Deploy** tap pannu. Konja nerathula live aagidum:
   **https://raja-rani-game-codeqor.onrender.com**

## Deploy aana apram check pannu

1. Link open pannu — game home screen varanum.
2. `https://raja-rani-game-codeqor.onrender.com/api/health` open panna
   `{"ok":true,...,"db":"postgres"}` varanum.
3. **Create Room** panni code eduthu, innoru phone-la link open panni
   join panni paaru. Card ovvoruthar phone-layum secret-a varanum.
4. Friends-ku **link + room code** renduume anupu. Avanga browser-la
   open panni vilayadalam, venumna home screen-layum add pannikalam.

## Oru mukkiyamana vishayam

Render **free** plan: konja neram yaarum use pannalana service sleep
aagidum. Apram first time link open panna **oru nimisham** aagalam —
adhu normal dhaan, error illa. Game data Neon database-la irukum,
sleep aanaalum names/scores/rooms safe-a irukum (room 24 hours
use pannalana mattum auto-delete aagum).
