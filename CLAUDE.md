# Sales Buddy - dentall 業務神隊友

## Build & Run
```bash
npm install    # 安裝依賴
npm run dev    # 開發模式（auto-reload）
npm start      # 正式啟動
```

## Tech Stack
- Express.js + EJS + MongoDB (Mongoose)
- Passport.js (local strategy) + bcryptjs
- Bootstrap 5 + Vanilla JS

## Environment Variables (.env)
```
MONGODB_URI=
SESSION_SECRET=
ADMIN_EMAIL=cccasper77@gmail.com
BASE_URL=
RESEND_API_KEY=
ZSEND_FROM=noreply@casper77chen.com
GOOGLE_MAPS_API_KEY=
FINANCE_EMAIL=
COMPANY_ADDRESS=
PORT=3000
```

## User Roles
- **admin**: Full access, user management
- **manager**: Dashboard, approve mileage claims, view all reps
- **sales**: Weekly calendar, visit logs, mileage claims

## Railway Deployment（2026-11-27 從 Zeabur 搬來）
- 正式網址：https://sales-buddy.casper77chen.com（舊 sales-buddy.zeabur.app 308 轉址）
- Railway 專案 sales（6a847a27-8b3a-478a-a0d0-4048df805dcf）、環境 production（fad96809-e4ca-4f8f-b7ad-c554be9db4d7）
- 服務 sales-buddy（3ea6ad2f-03fe-4e01-868d-ec9c796c2d7a）＋MongoDB（43ce776c-3714-408d-8593-66c7f2bb80ec，無 TCP proxy），新加坡
- **push main 自動部署**；Node 固定 22（package.json engines）
- MONGODB_URI＝${{MongoDB.MONGO_URL}}；SESSION_SECRET 鑰匙圈 sales-buddy-railway-session-secret；Resend key sales-buddy-railway（限 casper77chen.com）
- session 存記憶體：每次部署全員登出
- 搬家開關：REDIRECT_TO（全站 308）、DISABLE_JOBS=1（不跑行事曆同步）
- 部署後驗證：`curl -s -o /dev/null -w '%{http_code}' https://sales-buddy.casper77chen.com/auth/login` 應 200；`railway logs -s sales-buddy` 看到「MongoDB 已連線」與 [Calendar Sync]
- 舊 Zeabur 服務 6a07db7bd64413c4c61e5869 保留到搬家第 6 階段（已設 REDIRECT_TO＋DISABLE_JOBS）

## Project Structure
```
config/     - DB, Passport, Mailer, Maps API configs
middleware/ - Auth middleware (ensureAuth, ensureAdmin, ensureManager)
models/     - User, Client, Visit, MileageClaim
routes/     - auth, dashboard, visits, clients, mileage, manager, admin, api
views/      - EJS templates (layouts, partials, feature pages)
public/     - CSS, JS, uploads
```

## 戰情室整合（2026-07-28）
- 新增唯讀匯出 API（app.js 底部）：GET /api/export/clients、GET /api/export/visits?since=ISO，認證 `Authorization: Bearer $EXPORT_API_KEY`
- 供「台灣牙科戰情室」（dentcrm.casper77chen.com）每日同步拉取；改 Client/Visit schema 時注意這兩支的欄位映射
