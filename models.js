const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
    id: { type: Number, required: true, unique: true },
    username: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    fullName: { type: String, required: true },
    seatNumber: { type: String, required: true, unique: true },
    level: { type: String, default: 'First Year' },
    faculty: { type: String, default: 'Faculty of Computers and Information' },
    role: { type: String, default: 'Student' },
    avatar: { type: String },
    isPremium: { type: Boolean, default: false }
}, { timestamps: true });

const MessageSchema = new mongoose.Schema({
    id: { type: Number, required: true, unique: true },
    senderId: { type: Number, required: true },
    senderName: { type: String, required: true },
    text: { type: String, default: '' },
    type: { type: String, default: 'text' },
    media: { type: String },
    timestamp: { type: String, default: () => new Date().toISOString() },
    reactions: { type: mongoose.Schema.Types.Mixed, default: {} }
}, { timestamps: true });

const CourseSchema = new mongoose.Schema({
    key: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    code: { type: String, required: true },
    image: { type: String },
    description: { type: String },
    progress: { type: Number, default: 0 },
    lectures: { type: [mongoose.Schema.Types.Mixed], default: [] },
    assignments: { type: [mongoose.Schema.Types.Mixed], default: [] },
    books: { type: [mongoose.Schema.Types.Mixed], default: [] }
}, { timestamps: true });

const ScheduleSchema = new mongoose.Schema({
    userId: { type: String, required: true, unique: true },
    academic: { type: mongoose.Schema.Types.Mixed, default: {} },
    exams: { type: mongoose.Schema.Types.Mixed, default: {} },
    private: { type: mongoose.Schema.Types.Mixed, default: {} }
}, { timestamps: true });

const ProgressSchema = new mongoose.Schema({
    userId: { type: String, required: true, unique: true },
    courses: { type: mongoose.Schema.Types.Mixed, default: {} },
    dailyStats: { type: mongoose.Schema.Types.Mixed, default: {} }
}, { timestamps: true });

const UsedCodeSchema = new mongoose.Schema({
    code: { type: String, required: true, unique: true }
}, { timestamps: true });

const User = mongoose.model('User', UserSchema);
const Message = mongoose.model('Message', MessageSchema);
const Course = mongoose.model('Course', CourseSchema);
const Schedule = mongoose.model('Schedule', ScheduleSchema);
const Progress = mongoose.model('Progress', ProgressSchema);
const UsedCode = mongoose.model('UsedCode', UsedCodeSchema);

module.exports = {
    User,
    Message,
    Course,
    Schedule,
    Progress,
    UsedCode
};
