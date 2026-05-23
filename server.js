require('dotenv').config();
const express = require('express');
const path = require('path');
const cors = require('cors');
const fs = require('fs');
const fsp = require('fs/promises');
const crypto = require('crypto');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

// Database Models
const { User, Message, Course, Schedule, Progress, UsedCode } = require('./models');

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// CORS configuration supporting local testing and production urls
const allowedOrigins = new Set([
    `http://localhost:${PORT}`,
    `http://127.0.0.1:${PORT}`,
    `http://localhost:3000`,
    `http://127.0.0.1:3000`,
    'https://acadimity.onrender.com',
    'https://acadimity.vercel.app'
]);

app.use(cors({
    origin(origin, callback) {
        if (!origin || allowedOrigins.has(origin)) return callback(null, true);
        return callback(new Error('Not allowed by CORS'));
    },
}));

// Body parsing with 50mb limit for media sharing
app.use(express.json({ limit: '50mb' }));

// Security Headers (Helmet) with custom CSP to allow Google Fonts, Cloudinary, YouTube and FontAwesome
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'", "https://cdnjs.cloudflare.com", "https://cdn.jsdelivr.net", "https://unpkg.com"],
            styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com", "https://cdnjs.cloudflare.com", "https://use.fontawesome.com"],
            fontSrc: ["'self'", "https://fonts.gstatic.com", "https://cdnjs.cloudflare.com", "https://use.fontawesome.com"],
            imgSrc: ["'self'", "data:", "https://res.cloudinary.com", "https://dhidwwbzb.image/upload", "https://*.cloudinary.com"],
            mediaSrc: ["'self'", "data:", "https://res.cloudinary.com", "https://*.cloudinary.com"],
            connectSrc: ["'self'", "https://openrouter.ai", "https://*.openrouter.ai"],
            frameSrc: ["'self'", "https://www.youtube.com", "https://youtube.com", "https://drive.google.com"],
        }
    }
}));

// Rate Limiting to prevent spam/brute-force attacks
const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 200, // Limit each IP to 200 requests per windowMs
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests, please try again after 15 minutes.' }
});

// Apply rate limiter to authentication and messaging routes
app.use('/login', apiLimiter);
app.use('/register', apiLimiter);
app.use('/reset-password', apiLimiter);
app.use('/chat', apiLimiter);

// Path constants for JSON migration
const COURSES_PATH = path.join(__dirname, 'courses.json');
const SCHEDULE_PATH = path.join(__dirname, 'schedule.json');
const USERS_PATH = path.join(__dirname, 'users.json');
const MESSAGES_PATH = path.join(__dirname, 'messages.json');
const PROGRESS_PATH = path.join(__dirname, 'user_progress.json');
const USED_CODES_PATH = path.join(__dirname, 'used_codes.json');

const DEFAULT_AVATAR = 'https://res.cloudinary.com/dbe87dsd4/image/upload/v1779112594/Slice_15_kt34tw.png';
const VALID_GIFT_CODES = ['ACADEMY-PRO-100', 'ACADEMY-PRO-200', 'ACADEMY-YEAR-300', 'VIP-ACCESS-999'];
const VALID_MESSAGE_TYPES = new Set(['text', 'image', 'audio', 'video', 'file']);
const VALID_REACTIONS = new Set(['👍', '❤️', '😂', '😮', '😢', 'ðŸ‘ ', 'â ¤ï¸ ', 'ðŸ˜‚', 'ðŸ˜®', 'ðŸ˜¢']);

// Mongoose Connection
mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/acadimity')
    .then(() => {
        console.log("DB Connected");
        migrateJsonToMongo();
    })
    .catch(console.error);

// Read JSON Helper (used for migration)
async function readJson(filePath, fallback) {
    try {
        if (!fs.existsSync(filePath)) return structuredClone(fallback);
        const raw = await fsp.readFile(filePath, 'utf8');
        if (!raw.trim()) return structuredClone(fallback);
        return JSON.parse(raw);
    } catch (error) {
        console.error(`Failed to read JSON store ${path.basename(filePath)}:`, error.message);
        return structuredClone(fallback);
    }
}

// Data Migration Script
async function migrateJsonToMongo() {
    try {
        console.log("Checking if data needs to be migrated from JSON to MongoDB...");

        // 1. Users Migration
        const userCount = await User.countDocuments();
        if (userCount === 0 && fs.existsSync(USERS_PATH)) {
            const rawUsers = await readJson(USERS_PATH, []);
            if (rawUsers.length > 0) {
                console.log(`Migrating ${rawUsers.length} users to MongoDB...`);
                await User.insertMany(rawUsers);
            }
        }

        // 2. Messages Migration
        const messageCount = await Message.countDocuments();
        if (messageCount === 0 && fs.existsSync(MESSAGES_PATH)) {
            const rawMessages = await readJson(MESSAGES_PATH, []);
            if (rawMessages.length > 0) {
                console.log(`Migrating ${rawMessages.length} messages to MongoDB...`);
                await Message.insertMany(rawMessages);
            }
        }

        // 3. Courses Migration
        const courseCount = await Course.countDocuments();
        if (courseCount === 0 && fs.existsSync(COURSES_PATH)) {
            const rawCourses = await readJson(COURSES_PATH, {});
            const courseDocs = [];
            for (const [key, val] of Object.entries(rawCourses)) {
                courseDocs.push({ key, ...val });
            }
            if (courseDocs.length > 0) {
                console.log(`Migrating ${courseDocs.length} courses to MongoDB...`);
                await Course.insertMany(courseDocs);
            }
        }

        // 4. Schedules Migration
        const scheduleCount = await Schedule.countDocuments();
        if (scheduleCount === 0 && fs.existsSync(SCHEDULE_PATH)) {
            const rawSchedules = await readJson(SCHEDULE_PATH, {});
            const scheduleDocs = [];
            for (const [userId, val] of Object.entries(rawSchedules)) {
                scheduleDocs.push({ userId, ...val });
            }
            if (scheduleDocs.length > 0) {
                console.log(`Migrating ${scheduleDocs.length} schedules to MongoDB...`);
                await Schedule.insertMany(scheduleDocs);
            }
        }

        // 5. Progress Migration
        const progressCount = await Progress.countDocuments();
        if (progressCount === 0 && fs.existsSync(PROGRESS_PATH)) {
            const rawProgress = await readJson(PROGRESS_PATH, {});
            const progressDocs = [];
            for (const [userId, val] of Object.entries(rawProgress)) {
                progressDocs.push({ userId, ...val });
            }
            if (progressDocs.length > 0) {
                console.log(`Migrating ${progressDocs.length} progress records to MongoDB...`);
                await Progress.insertMany(progressDocs);
            }
        }

        // 6. Used Codes Migration
        const usedCodesCount = await UsedCode.countDocuments();
        if (usedCodesCount === 0 && fs.existsSync(USED_CODES_PATH)) {
            const rawCodes = await readJson(USED_CODES_PATH, []);
            if (rawCodes.length > 0) {
                console.log(`Migrating ${rawCodes.length} used codes to MongoDB...`);
                const codeDocs = rawCodes.map(code => ({ code }));
                await UsedCode.insertMany(codeDocs);
            }
        }

        console.log("Migration check completed.");
    } catch (err) {
        console.error("Error during JSON to MongoDB migration:", err);
    }
}

// Helpers
function asyncRoute(handler) {
    return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

function asCleanString(value, maxLength = 500) {
    if (typeof value !== 'string') return '';
    return value.trim().replace(/\0/g, '').slice(0, maxLength);
}

function escapeHtml(value) {
    return asCleanString(value, 5000)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function isNumericString(value) {
    return typeof value === 'string' && /^\d+$/.test(value);
}

function parseUserId(value) {
    const id = Number(value);
    return Number.isSafeInteger(id) ? id : null;
}

// Support Bcrypt for new passwords and scrypt for backward compatibility
function hashPassword(password) {
    return bcrypt.hashSync(password, 10);
}

function verifyPassword(password, storedPassword = '') {
    if (!storedPassword) return false;

    // Check if it's the old scrypt format (contains ':')
    if (storedPassword.includes(':')) {
        const [salt, hash] = storedPassword.split(':');
        if (!salt || !hash) return false;
        const hashedAttempt = crypto.scryptSync(password, salt, 64);
        const storedBuffer = Buffer.from(hash, 'hex');
        return storedBuffer.length === hashedAttempt.length && crypto.timingSafeEqual(storedBuffer, hashedAttempt);
    }

    // Check if it's plain text (fallback)
    if (!storedPassword.startsWith('$2a$') && !storedPassword.startsWith('$2b$')) {
        return password === storedPassword;
    }

    // Verify using bcrypt
    try {
        return bcrypt.compareSync(password, storedPassword);
    } catch (err) {
        console.error("Bcrypt verification failed:", err);
        return false;
    }
}

function publicUser(user) {
    if (!user) return null;
    return {
        id: user.id,
        username: user.username,
        fullName: user.fullName,
        seatNumber: user.seatNumber,
        level: user.level,
        faculty: user.faculty,
        role: user.role,
        avatar: user.avatar,
        isPremium: Boolean(user.isPremium)
    };
}

function userListItem(user) {
    return {
        id: user.id,
        username: user.username,
        fullName: user.fullName,
        role: user.role,
        avatar: user.avatar,
        isPremium: Boolean(user.isPremium),
    };
}

function normalizeAvatar(value) {
    const avatar = asCleanString(value, 2_000_000);
    if (!avatar) return DEFAULT_AVATAR;
    if (/^https:\/\/res\.cloudinary\.com\//.test(avatar)) return avatar;
    if (/^data:image\/(png|jpe?g|gif|webp);base64,[a-z0-9+/=]+$/i.test(avatar)) return avatar;
    return DEFAULT_AVATAR;
}

function normalizeMedia(type, media) {
    const value = asCleanString(media, 10_000_000);
    if (!value) return null;
    if (type === 'image' && /^data:image\/(png|jpe?g|gif|webp);base64,[a-z0-9+/=]+$/i.test(value)) return value;
    if (type === 'audio' && /^data:audio\/[a-z0-9.+-]+;base64,[a-z0-9+/=]+$/i.test(value)) return value;
    if (type === 'video' && /^data:video\/[a-z0-9.+-]+;base64,[a-z0-9+/=]+$/i.test(value)) return value;
    if (type === 'file' && /^data:application\/[a-z0-9.+-]+;base64,[a-z0-9+/=]+$/i.test(value)) return value;
    return null;
}

function normalizeSchedulePayload(payload) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        return { academic: {}, exams: {}, private: {} };
    }
    return payload;
}

// Authentication Middleware
function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) return res.status(401).json({ error: 'Access token required' });

    jwt.verify(token, process.env.JWT_SECRET || 'f3bca8d96328372eb0f177c442cf89a5840bd8319f6a7d5c907310d7a048a12e', (err, user) => {
        if (err) return res.status(403).json({ error: 'Invalid or expired token' });
        req.user = user;
        next();
    });
}

// Request Logger
app.use((req, res, next) => {
    console.info(`${new Date().toISOString()} ${req.method} ${req.originalUrl}`);
    next();
});

// Serve Static Site Files
app.use(express.static(__dirname));

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

app.get('/acadimity', (req, res) => {
    res.sendFile(path.join(__dirname, 'acadimity.html'));
});

// =============================================
// PROGRESS TRACKING
// =============================================

app.post('/update-progress', authenticateToken, asyncRoute(async (req, res) => {
    const userId = asCleanString(String(req.body.userId || ''), 80);
    const courseId = asCleanString(req.body.courseId, 120);
    const lectureTitle = asCleanString(req.body.lectureTitle, 300);
    const secondsWatched = Math.max(0, Math.min(Number(req.body.secondsWatched) || 0, 60 * 60 * 8));
    const isCompleted = Boolean(req.body.isCompleted);

    if (!userId) return res.status(400).json({ error: 'User ID required' });

    let progress = await Progress.findOne({ userId });
    if (!progress) {
        progress = new Progress({ userId, courses: {}, dailyStats: {} });
    }

    const today = new Date().toISOString().split('T')[0];
    progress.dailyStats[today] = (progress.dailyStats[today] || 0) + secondsWatched;

    if (courseId) {
        if (!progress.courses[courseId]) {
            progress.courses[courseId] = { lectures: {}, totalSeconds: 0 };
        }

        const course = progress.courses[courseId];
        course.totalSeconds = (course.totalSeconds || 0) + secondsWatched;

        if (lectureTitle) {
            if (!course.lectures[lectureTitle]) {
                course.lectures[lectureTitle] = { watchedSeconds: 0, completed: false };
            }
            course.lectures[lectureTitle].watchedSeconds += secondsWatched;
            if (isCompleted) course.lectures[lectureTitle].completed = true;
        }
    }

    progress.markModified('dailyStats');
    progress.markModified('courses');
    await progress.save();

    res.json({ success: true, stats: progress });
}));

app.get('/progress/:userId', authenticateToken, asyncRoute(async (req, res) => {
    const progress = await Progress.findOne({ userId: req.params.userId });
    res.json(progress || { courses: {}, dailyStats: {} });
}));

// =============================================
// AUTHENTICATION SYSTEM
// =============================================

app.post('/register', asyncRoute(async (req, res) => {
    const username = asCleanString(req.body.username, 60);
    const password = asCleanString(req.body.password, 200);
    const fullName = asCleanString(req.body.fullName, 120);
    const seatNumber = asCleanString(req.body.seatNumber, 40);
    const level = asCleanString(req.body.level, 80) || 'First Year';
    const faculty = asCleanString(req.body.faculty, 160) || 'Faculty of Computers and Information';
    const avatar = normalizeAvatar(req.body.avatar);

    if (!username || !password || !fullName || !seatNumber) {
        return res.status(400).json({ error: 'All academic fields are required' });
    }

    if (!isNumericString(seatNumber)) {
        return res.status(400).json({ error: 'Seat number must be numeric only' });
    }

    if (password.length < 4) {
        return res.status(400).json({ error: 'Password must be at least 4 characters long' });
    }

    const normalizedUsername = username.toLowerCase();
    const duplicateUser = await User.findOne({
        $or: [
            { username: { $regex: new RegExp(`^${normalizedUsername}$`, 'i') } },
            { seatNumber }
        ]
    });

    if (duplicateUser) {
        if (duplicateUser.username.toLowerCase() === normalizedUsername) {
            return res.status(400).json({ error: 'Username already exists' });
        }
        if (duplicateUser.seatNumber === seatNumber) {
            return res.status(400).json({ error: 'Seat number is already registered' });
        }
    }

    const created = await User.create({
        id: Date.now(),
        username,
        password: hashPassword(password),
        fullName,
        seatNumber,
        level,
        faculty,
        role: 'Student',
        avatar,
        isPremium: false
    });

    const token = jwt.sign(
        { id: created.id, username: created.username, role: created.role },
        process.env.JWT_SECRET || 'f3bca8d96328372eb0f177c442cf89a5840bd8319f6a7d5c907310d7a048a12e',
        { expiresIn: '7d' }
    );

    res.json({ success: true, token, user: publicUser(created) });
}));

app.post('/reset-password', asyncRoute(async (req, res) => {
    const seatNumber = asCleanString(req.body.seatNumber, 40);
    const newPassword = asCleanString(req.body.newPassword, 200);

    if (!seatNumber || !newPassword) {
        return res.status(400).json({ error: 'All fields are required' });
    }

    if (newPassword.length < 4) {
        return res.status(400).json({ error: 'New password must be at least 4 characters long' });
    }

    const user = await User.findOne({ seatNumber });
    if (!user) {
        return res.status(404).json({ error: 'Seat number not found' });
    }

    user.password = hashPassword(newPassword);
    await user.save();

    const token = jwt.sign(
        { id: user.id, username: user.username, role: user.role },
        process.env.JWT_SECRET || 'f3bca8d96328372eb0f177c442cf89a5840bd8319f6a7d5c907310d7a048a12e',
        { expiresIn: '7d' }
    );

    res.json({ success: true, token, user: publicUser(user) });
}));

app.post('/login', asyncRoute(async (req, res) => {
    const username = asCleanString(req.body.username, 60);
    const password = asCleanString(req.body.password, 200);

    const user = await User.findOne({ username: { $regex: new RegExp(`^${username.toLowerCase()}$`, 'i') } });
    if (!user || !verifyPassword(password, user.password)) {
        return res.status(401).json({ error: 'Incorrect credentials' });
    }

    const token = jwt.sign(
        { id: user.id, username: user.username, role: user.role },
        process.env.JWT_SECRET || 'f3bca8d96328372eb0f177c442cf89a5840bd8319f6a7d5c907310d7a048a12e',
        { expiresIn: '7d' }
    );

    res.json({ success: true, token, user: publicUser(user) });
}));

app.get('/users', authenticateToken, asyncRoute(async (req, res) => {
    const users = await User.find();
    res.json(users.map(userListItem));
}));

app.post('/users/:id/update', authenticateToken, asyncRoute(async (req, res) => {
    const userId = parseUserId(req.params.id);
    if (userId === null) return res.status(400).json({ error: 'Invalid User ID' });

    // Allow user to edit their own profile, or admins
    if (req.user.id !== userId && req.user.role !== 'Admin') {
        return res.status(403).json({ error: 'Forbidden: Cannot edit other users profile.' });
    }

    const user = await User.findOne({ id: userId });
    if (!user) return res.status(404).json({ error: 'User not found' });

    const { fullName, avatar, password, seatNumber, level, faculty } = req.body;

    if (fullName !== undefined) user.fullName = asCleanString(fullName, 120) || user.fullName;
    if (avatar !== undefined) user.avatar = normalizeAvatar(avatar);
    if (password !== undefined && asCleanString(password, 200)) user.password = hashPassword(asCleanString(password, 200));
    if (seatNumber !== undefined) {
        const cleanSeat = asCleanString(seatNumber, 40);
        if (!isNumericString(cleanSeat)) {
            return res.status(400).json({ error: 'Seat number must be numeric only' });
        }
        const duplicateSeat = await User.findOne({ id: { $ne: userId }, seatNumber: cleanSeat });
        if (duplicateSeat) {
            return res.status(400).json({ error: 'Seat number is already registered' });
        }
        user.seatNumber = cleanSeat;
    }
    if (level !== undefined) user.level = asCleanString(level, 80) || user.level;
    if (faculty !== undefined) user.faculty = asCleanString(faculty, 160) || user.faculty;

    await user.save();

    res.json({ success: true, user: publicUser(user) });
}));

app.delete('/users/:id', authenticateToken, asyncRoute(async (req, res) => {
    const userId = parseUserId(req.params.id);
    if (userId === null) return res.status(400).json({ error: 'Invalid User ID' });

    if (req.user.id !== userId && req.user.role !== 'Admin') {
        return res.status(403).json({ error: 'Forbidden: Cannot delete other users.' });
    }

    const result = await User.deleteOne({ id: userId });
    if (result.deletedCount === 0) return res.status(404).json({ error: 'User not found' });
    res.json({ success: true });
}));

// =============================================
// SUBSCRIPTION / GIFT CODES
// =============================================

app.post('/redeem-code', authenticateToken, asyncRoute(async (req, res) => {
    const userId = parseUserId(req.body.userId);
    const code = asCleanString(req.body.code, 60).toUpperCase();

    if (userId === null) return res.status(400).json({ success: false, message: 'Invalid user.' });
    if (!VALID_GIFT_CODES.includes(code)) {
        return res.status(400).json({ success: false, message: 'Invalid or expired code.' });
    }

    const alreadyUsed = await UsedCode.findOne({ code });
    if (alreadyUsed) {
        return res.status(400).json({ success: false, message: 'This code has already been used.' });
    }

    const user = await User.findOne({ id: userId });
    if (!user) {
        return res.status(404).json({ success: false, message: 'User not found.' });
    }

    user.isPremium = true;
    await user.save();
    await UsedCode.create({ code });

    res.json({ success: true, message: 'Code accepted! Welcome to Premium.', user: publicUser(user) });
}));

// =============================================
// MESSAGING SYSTEM
// =============================================

app.get('/messages', authenticateToken, asyncRoute(async (req, res) => {
    const messages = await Message.find().sort({ id: 1 });
    res.json(messages);
}));

app.post('/messages', authenticateToken, asyncRoute(async (req, res) => {
    const senderId = parseUserId(req.body.senderId);
    const senderName = escapeHtml(req.body.senderName || 'Unknown');
    const type = VALID_MESSAGE_TYPES.has(req.body.type) ? req.body.type : 'text';
    const text = escapeHtml(req.body.text || '');
    const media = normalizeMedia(type, req.body.media);

    if (senderId === null) return res.status(400).json({ error: 'Invalid sender' });
    if (type !== 'text' && !media) return res.status(400).json({ error: 'Invalid media payload' });
    if (!text && !media) return res.status(400).json({ error: 'Message cannot be empty' });

    const newMsg = await Message.create({
        id: Date.now(),
        senderId,
        senderName,
        text,
        type,
        media,
        timestamp: new Date().toISOString(),
        reactions: {}
    });

    res.json({ success: true, message: newMsg });
}));

app.post('/messages/:id/react', authenticateToken, asyncRoute(async (req, res) => {
    const msgId = parseUserId(req.params.id);
    const userId = parseUserId(req.body.userId);
    const emoji = asCleanString(req.body.emoji, 20);

    if (msgId === null || userId === null) return res.status(400).json({ error: 'Invalid reaction request' });
    if (!VALID_REACTIONS.has(emoji)) return res.status(400).json({ error: 'Invalid reaction' });

    const msg = await Message.findOne({ id: msgId });
    if (!msg) return res.status(404).json({ error: 'Message not found' });

    if (!msg.reactions) msg.reactions = {};
    if (msg.reactions[userId] === emoji) {
        delete msg.reactions[userId];
    } else {
        msg.reactions[userId] = emoji;
    }

    msg.markModified('reactions');
    await msg.save();

    res.json({ success: true, reactions: msg.reactions });
}));

// =============================================
// COURSES & SCHEDULE
// =============================================

app.get('/courses', authenticateToken, asyncRoute(async (req, res) => {
    const courses = await Course.find();
    const coursesMap = {};
    courses.forEach(c => {
        coursesMap[c.key] = {
            title: c.title,
            code: c.code,
            image: c.image,
            description: c.description,
            progress: c.progress,
            lectures: c.lectures,
            assignments: c.assignments,
            books: c.books
        };
    });
    res.json(coursesMap);
}));

app.post('/update-courses', authenticateToken, asyncRoute(async (req, res) => {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
        return res.status(400).json({ error: 'Invalid courses payload' });
    }

    const payload = req.body;
    await Course.deleteMany({ key: { $nin: Object.keys(payload) } });

    for (const [key, val] of Object.entries(payload)) {
        await Course.findOneAndUpdate(
            { key },
            {
                key,
                title: val.title,
                code: val.code,
                image: val.image,
                description: val.description,
                progress: val.progress,
                lectures: val.lectures,
                assignments: val.assignments,
                books: val.books
            },
            { upsert: true, new: true }
        );
    }

    res.json({ success: true });
}));

app.get('/schedule/:userId', authenticateToken, asyncRoute(async (req, res) => {
    const { userId } = req.params;
    let schedule = await Schedule.findOne({ userId });
    if (!schedule) {
        schedule = await Schedule.findOne({ userId: 'DEFAULT' });
    }
    res.json(schedule || { academic: {}, exams: {}, private: {} });
}));

app.post('/update-schedule/:userId', authenticateToken, asyncRoute(async (req, res) => {
    const userId = asCleanString(req.params.userId, 80);
    if (!userId) return res.status(400).json({ error: 'Invalid user' });

    const payload = normalizeSchedulePayload(req.body);
    await Schedule.findOneAndUpdate(
        { userId },
        { academic: payload.academic, exams: payload.exams, private: payload.private },
        { upsert: true, new: true }
    );

    res.json({ success: true });
}));

// =============================================
// AI CHAT
// =============================================
app.post('/chat', authenticateToken, asyncRoute(async (req, res) => {
    const message = asCleanString(req.body.message, 2000);
    const openRouterKey = process.env.OPENROUTER_KEY;

    if (!message) return res.status(400).json({ error: 'Message is required' });
    if (!openRouterKey) {
        return res.status(503).json({ error: 'AI service is not configured' });
    }

    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${openRouterKey}`,
        },
        body: JSON.stringify({
            model: process.env.OPENROUTER_MODEL || 'openrouter/free',
            messages: [
                {
                    role: 'system',
                    content: 'You are a smart academic assistant for university students. Answer in English with emojis.',
                },
                {
                    role: 'user',
                    content: message,
                  
                },
            ],
        }),
    });

    if (!response.ok) {
        console.error(`AI service failed with status ${response.status}`);
        return res.status(502).json({ error: 'AI Service Error' });
    }

    const data = await response.json();
    res.json({ response: data.choices?.[0]?.message?.content || "Sorry, I couldn't process your request." });
}));

// Global Error Handler
app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);

    const status = err.status || 500;
    const publicMessage = status < 500 ? err.message : 'Internal server error';
    if (status >= 500) console.error(err);

    res.status(status).json({ error: publicMessage, success: false, message: publicMessage });
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Academy Server running at http://localhost:${PORT}`);
});
