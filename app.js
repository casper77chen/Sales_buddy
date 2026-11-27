require('dotenv').config();
const express = require('express');
const expressLayouts = require('express-ejs-layouts');
const session = require('express-session');
const flash = require('connect-flash');
const passport = require('passport');
const methodOverride = require('method-override');
const connectDB = require('./config/db');

const app = express();

// 搬家停寫開關：設 REDIRECT_TO 時全站 308 到新站同路徑，舊站不再寫入
const REDIRECT_TO = (process.env.REDIRECT_TO || '').replace(/\/$/, '');
if (REDIRECT_TO) app.use((req, res) => res.redirect(308, REDIRECT_TO + req.originalUrl));

// 連線資料庫
connectDB();

// Passport 設定
require('./config/passport')(passport);

// EJS
app.use(expressLayouts);
app.set('view engine', 'ejs');
app.set('layout', 'layouts/main');

// 靜態檔案
app.use(express.static('public'));

// Body parser
app.use(express.urlencoded({ extended: false }));
app.use(express.json());

// Method override (PUT/DELETE)
app.use(methodOverride('_method'));

// Session
app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
}));

// Passport middleware
app.use(passport.initialize());
app.use(passport.session());

// Flash messages
app.use(flash());

// 全域變數（讓 views 可用）
app.use((req, res, next) => {
  res.locals.success_msg = req.flash('success_msg');
  res.locals.error_msg = req.flash('error_msg');
  res.locals.error = req.flash('error');
  res.locals.user = req.user || null;
  next();
});

// Routes
app.use('/', require('./routes/dashboard'));
app.use('/auth', require('./routes/auth'));
app.use('/clients', require('./routes/clients'));
app.use('/visits', require('./routes/visits'));
app.use('/mileage', require('./routes/mileage'));
app.use('/manager', require('./routes/manager'));
app.use('/admin', require('./routes/admin'));
app.use('/api', require('./routes/api'));
app.use('/settings', require('./routes/settings'));

// 使用說明頁
app.get('/guide', (req, res) => {
  res.render('guide');
});

// 啟動 Google Calendar 定時同步
const { startCalendarSync } = require('./config/calendar-sync');
startCalendarSync();

// Dashboard pending count API
const User = require('./models/User');
const { timingSafeEqual: _tse, createHash: _ch } = require('crypto');
function dashSafeEqual(a, b) {
  const ha = _ch('sha256').update(String(a)).digest();
  const hb = _ch('sha256').update(String(b)).digest();
  return _tse(ha, hb);
}
app.get('/api/dashboard/pending', async (req, res) => {
  const expected = process.env.DASHBOARD_API_KEY;
  const auth = req.headers.authorization || '';
  const bearer = /^Bearer\s+/i.test(auth) ? auth.replace(/^Bearer\s+/i, '') : '';
  const bearerOk = !!expected && !!bearer && dashSafeEqual(bearer, expected);
  if (!bearerOk) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const count = await User.countDocuments({ isApproved: false });
    res.json({ count });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 戰情室同步用唯讀匯出 API（Bearer EXPORT_API_KEY，模式同 dashboard pending）
function exportAuthOk(req) {
  const expected = process.env.EXPORT_API_KEY;
  const auth = req.headers.authorization || '';
  const bearer = /^Bearer\s+/i.test(auth) ? auth.replace(/^Bearer\s+/i, '') : '';
  return !!expected && !!bearer && dashSafeEqual(bearer, expected);
}

app.get('/api/export/clients', async (req, res) => {
  if (!exportAuthOk(req)) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const Client = require('./models/Client');
    const clients = await Client.find().populate('assignedTo', 'name').lean();
    res.json({
      count: clients.length,
      clients: clients.map(c => ({
        id: String(c._id),
        institutionCode: c.institutionCode || null,
        name: c.name,
        phone: c.phone || null,
        address: c.address || null,
        city: c.city || null,
        district: c.district || null,
        website: c.website || null,
        facebook: c.facebook || null,
        isDigital: !!c.isDigital,
        hasDPlus: !!c.hasDPlus,
        dPlusContractDate: c.dPlusContractDate || null,
        dPlusStatus: c.dPlusStatus || null,
        hasHIS: !!c.hasHIS,
        isShareholder: !!c.isShareholder,
        managementCompany: c.managementCompany || null,
        owner: c.owner || null,
        contactPerson: c.contactPerson || null,
        notes: c.notes || null,
        assignedToName: c.assignedTo ? c.assignedTo.name : null,
        createdAt: c.createdAt || null,
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/export/visits', async (req, res) => {
  if (!exportAuthOk(req)) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const Visit = require('./models/Visit');
    const query = {};
    if (req.query.since) {
      const since = new Date(req.query.since);
      if (!isNaN(since)) query.updatedAt = { $gte: since };
    }
    const visits = await Visit.find(query)
      .populate('salesRep', 'name')
      .populate('client', 'name institutionCode')
      .lean();
    res.json({
      count: visits.length,
      visits: visits.map(v => ({
        id: String(v._id),
        clientId: v.client ? String(v.client._id) : null,
        clientName: v.client ? v.client.name : null,
        clientInstitutionCode: v.client ? (v.client.institutionCode || null) : null,
        date: v.date,
        timeSlot: v.timeSlot || null,
        status: v.status,
        contactPerson: v.contactPerson || null,
        content: v.content || null,
        followUp: v.followUp || null,
        salesRepName: v.salesRep ? v.salesRep.name : null,
        updatedAt: v.updatedAt || v.createdAt || null,
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`伺服器啟動於 http://localhost:${PORT}`));
