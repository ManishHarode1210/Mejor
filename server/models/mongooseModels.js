const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['citizen', 'admin'], default: 'citizen' },
    preferredLanguage: { type: String, enum: ['en', 'hi'], default: 'en' },
    city: { type: String, default: '' },
    address: { type: String, default: '' },
  },
  { timestamps: true }
);

const applicationSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    type: { type: String, enum: ['rti', 'first_appeal'], default: 'rti' },
    title: { type: String, required: true, trim: true },
    department: { type: String, required: true, trim: true },
    location: { type: String, default: '' },
    language: { type: String, enum: ['en', 'hi'], default: 'en' },
    description: { type: String, default: '' },
    period: { type: String, default: '' },
    applicantName: { type: String, default: '' },
    applicantAddress: { type: String, default: '' },
    applicantEmail: { type: String, default: '' },
    applicantPhone: { type: String, default: '' },
    isBpl: { type: Boolean, default: false },
    draftText: { type: String, required: true },
    status: {
      type: String,
      enum: [
        'Draft',
        'Reviewed & Ready',
        'Submitted Externally',
        'Reply Received',
        'First Appeal Drafted',
        'Closed',
      ],
      default: 'Draft',
    },
    filedDate: { type: String, default: '' },
    acknowledgementNo: { type: String, default: '' },
    notes: { type: String, default: '' },
    qualityScore: { type: Number, default: 0 },
    llmProviderUsed: { type: String, default: 'builtin' },
    // First Appeal specific fields
    originalRtiDate: { type: String, default: '' },
    appealReason: { type: String, default: '' },
    pioResponseDate: { type: String, default: '' },
  },
  { timestamps: true }
);

const documentSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    applicationId: { type: String, default: null },
    fileName: { type: String, required: true },
    mimeType: { type: String, default: 'text/plain' },
    sizeBytes: { type: Number, default: 0 },
    extractedText: { type: String, default: '' },
    summary: { type: Object, default: {} },
    llmProviderUsed: { type: String, default: 'builtin' },
  },
  { timestamps: true }
);

const chatMessageSchema = new mongoose.Schema(
  {
    userId: { type: String, default: 'anonymous', index: true },
    role: { type: String, enum: ['user', 'assistant'], required: true },
    language: { type: String, enum: ['en', 'hi'], default: 'en' },
    content: { type: String, required: true },
    references: { type: [String], default: [] },
    providerUsed: { type: String, default: 'builtin' },
  },
  { timestamps: true }
);

const departmentSchema = new mongoose.Schema(
  {
    id: { type: String, unique: true, sparse: true },
    name: { type: String, required: true, trim: true },
    level: { type: String, default: 'State / Central' },
    category: { type: String, default: 'General' },
    jurisdiction: { type: String, default: '' },
    pioDesignation: { type: String, required: true },
    faaDesignation: { type: String, default: '' },
    topics: { type: [String], default: [] },
    officialPortal: { type: String, default: 'https://rtionline.gov.in' },
    sampleRecords: { type: [String], default: [] },
    verified: { type: Boolean, default: true },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

const usageLogSchema = new mongoose.Schema(
  {
    userId: { type: String, default: 'guest' },
    action: { type: String, required: true },
    provider: { type: String, default: 'builtin' },
    language: { type: String, default: 'en' },
    success: { type: Boolean, default: true },
    durationMs: { type: Number, default: 0 },
    errorCode: { type: String, default: '' },
  },
  { timestamps: true }
);

const User = mongoose.models.User || mongoose.model('User', userSchema);
const Application = mongoose.models.Application || mongoose.model('Application', applicationSchema);
const DocumentRecord = mongoose.models.DocumentRecord || mongoose.model('DocumentRecord', documentSchema);
const ChatMessage = mongoose.models.ChatMessage || mongoose.model('ChatMessage', chatMessageSchema);
const Department = mongoose.models.Department || mongoose.model('Department', departmentSchema);
const UsageLog = mongoose.models.UsageLog || mongoose.model('UsageLog', usageLogSchema);

module.exports = {
  User,
  Application,
  DocumentRecord,
  ChatMessage,
  Department,
  UsageLog,
};
