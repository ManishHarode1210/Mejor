/**
 * Unified Database Layer
 * - Uses MongoDB via Mongoose whenever MONGODB_URI is configured and reachable.
 * - Automatically falls back to a persistent local JSON store (server/data/db.json)
 *   so the full-stack application runs cleanly out-of-the-box without requiring a
 *   separately running MongoDB daemon.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const config = require('./env');
const { SEED_DEPARTMENTS } = require('../data/seedData');
const models = require('../models/mongooseModels');

let mode = 'json'; // 'mongodb' | 'json'
let jsonStore = null;

function generateId(prefix = 'id') {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

function nowIso() {
  return new Date().toISOString();
}

function defaultJsonState() {
  return {
    users: [],
    applications: [],
    documents: [],
    chatMessages: [],
    departments: [],
    usageLogs: [],
  };
}

function persistJson() {
  if (!jsonStore) return;
  const dir = path.dirname(config.dataFilePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(config.dataFilePath, JSON.stringify(jsonStore, null, 2), 'utf8');
}

function loadJson() {
  try {
    if (fs.existsSync(config.dataFilePath)) {
      const raw = fs.readFileSync(config.dataFilePath, 'utf8');
      const parsed = JSON.parse(raw);
      jsonStore = { ...defaultJsonState(), ...parsed };
    } else {
      jsonStore = defaultJsonState();
      persistJson();
    }
  } catch {
    jsonStore = defaultJsonState();
    persistJson();
  }
}

function normalizeDoc(doc) {
  if (!doc) return null;
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  obj.id = obj.id || (obj._id ? String(obj._id) : undefined);
  if (obj._id) delete obj._id;
  if (obj.__v !== undefined) delete obj.__v;
  return obj;
}

function createRepo(collectionKey, Model) {
  return {
    async findAll(filter = {}, options = {}) {
      if (mode === 'mongodb') {
        let query = Model.find(filter);
        if (options.sort) query = query.sort(options.sort);
        if (options.limit) query = query.limit(options.limit);
        const docs = await query.exec();
        return docs.map(normalizeDoc);
      }
      let items = jsonStore[collectionKey].filter((item) =>
        Object.entries(filter).every(([k, v]) => {
          if (v === undefined) return true;
          if (k === 'id') return item.id === v || item._id === v;
          return item[k] === v;
        })
      );
      if (options.sort) {
        const [[field, dir]] = Object.entries(options.sort);
        items = [...items].sort((a, b) => {
          const av = a[field] ?? '';
          const bv = b[field] ?? '';
          if (av < bv) return dir === -1 ? 1 : -1;
          if (av > bv) return dir === -1 ? -1 : 1;
          return 0;
        });
      }
      if (options.limit) {
        items = items.slice(0, options.limit);
      }
      return items.map((x) => ({ ...x }));
    },

    async findOne(filter = {}) {
      if (mode === 'mongodb') {
        const q = { ...filter };
        if (q.id && mongoose.Types.ObjectId.isValid(q.id)) {
          q._id = q.id;
          delete q.id;
        }
        const doc = await Model.findOne(q).exec();
        return normalizeDoc(doc);
      }
      const found = jsonStore[collectionKey].find((item) =>
        Object.entries(filter).every(([k, v]) => item[k] === v)
      );
      return found ? { ...found } : null;
    },

    async findById(id) {
      if (!id) return null;
      if (mode === 'mongodb') {
        if (mongoose.Types.ObjectId.isValid(id)) {
          const doc = await Model.findById(id).exec();
          if (doc) return normalizeDoc(doc);
        }
        const byCustom = await Model.findOne({ id }).exec();
        return normalizeDoc(byCustom);
      }
      const found = jsonStore[collectionKey].find((item) => item.id === id);
      return found ? { ...found } : null;
    },

    async create(data) {
      if (mode === 'mongodb') {
        const doc = await Model.create(data);
        return normalizeDoc(doc);
      }
      const ts = nowIso();
      const record = {
        id: data.id || generateId(collectionKey.slice(0, 4)),
        ...data,
        createdAt: data.createdAt || ts,
        updatedAt: data.updatedAt || ts,
      };
      jsonStore[collectionKey].push(record);
      persistJson();
      return { ...record };
    },

    async updateById(id, patch) {
      if (mode === 'mongodb') {
        let doc = null;
        if (mongoose.Types.ObjectId.isValid(id)) {
          doc = await Model.findByIdAndUpdate(id, { $set: patch }, { new: true }).exec();
        }
        if (!doc) {
          doc = await Model.findOneAndUpdate({ id }, { $set: patch }, { new: true }).exec();
        }
        return normalizeDoc(doc);
      }
      const idx = jsonStore[collectionKey].findIndex((item) => item.id === id);
      if (idx === -1) return null;
      const updated = {
        ...jsonStore[collectionKey][idx],
        ...patch,
        id: jsonStore[collectionKey][idx].id,
        updatedAt: nowIso(),
      };
      jsonStore[collectionKey][idx] = updated;
      persistJson();
      return { ...updated };
    },

    async deleteById(id) {
      if (mode === 'mongodb') {
        let res = null;
        if (mongoose.Types.ObjectId.isValid(id)) {
          res = await Model.findByIdAndDelete(id).exec();
        }
        if (!res) {
          res = await Model.findOneAndDelete({ id }).exec();
        }
        return Boolean(res);
      }
      const before = jsonStore[collectionKey].length;
      jsonStore[collectionKey] = jsonStore[collectionKey].filter((item) => item.id !== id);
      const deleted = jsonStore[collectionKey].length < before;
      if (deleted) persistJson();
      return deleted;
    },

    async count(filter = {}) {
      if (mode === 'mongodb') {
        return Model.countDocuments(filter).exec();
      }
      return jsonStore[collectionKey].filter((item) =>
        Object.entries(filter).every(([k, v]) => item[k] === v)
      ).length;
    },
  };
}

const db = {
  users: createRepo('users', models.User),
  applications: createRepo('applications', models.Application),
  documents: createRepo('documents', models.DocumentRecord),
  chatMessages: createRepo('chatMessages', models.ChatMessage),
  departments: createRepo('departments', models.Department),
  usageLogs: createRepo('usageLogs', models.UsageLog),
  getMode: () => mode,
};

async function seedInitialData() {
  // 1. Seed verified departments if empty
  const deptCount = await db.departments.count();
  if (deptCount === 0) {
    for (const dept of SEED_DEPARTMENTS) {
      await db.departments.create({ ...dept });
    }
  }

  // 2. Seed demo citizen & admin accounts if not present
  const citizenEmail = 'citizen@smartrti.demo';
  const existingCitizen = await db.users.findOne({ email: citizenEmail });
  let citizenUser = existingCitizen;
  if (!existingCitizen) {
    const passwordHash = await bcrypt.hash('Citizen@123', 10);
    citizenUser = await db.users.create({
      name: 'Demo Citizen',
      email: citizenEmail,
      passwordHash,
      role: 'citizen',
      preferredLanguage: 'en',
      city: 'Bhopal',
      address: 'Ward 14, Arera Colony, Bhopal, Madhya Pradesh',
    });
  }

  const adminEmail = 'admin@smartrti.demo';
  const existingAdmin = await db.users.findOne({ email: adminEmail });
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash('Admin@123', 10);
    await db.users.create({
      name: 'SMART RTI Admin',
      email: adminEmail,
      passwordHash,
      role: 'admin',
      preferredLanguage: 'en',
      city: 'Bhopal',
      address: 'SMART RTI Operations Desk',
    });
  }

  // 3. Seed one illustrative sample RTI application for the demo citizen if they have none
  if (citizenUser) {
    const appCount = await db.applications.count({ userId: citizenUser.id });
    if (appCount === 0) {
      await db.applications.create({
        userId: citizenUser.id,
        type: 'rti',
        title: 'Road Repair Work & Expenditure — Arera Colony',
        department: 'Municipal Corporation / Nagar Nigam',
        location: 'Bhopal, Madhya Pradesh',
        language: 'en',
        description:
          'Please provide information about road repair work in my area, including the work order, contractor, dates and expenditure.',
        period: 'April 2025 to March 2026',
        applicantName: 'Demo Citizen',
        applicantAddress: 'Ward 14, Arera Colony, Bhopal, Madhya Pradesh',
        draftText: `To,
The Public Information Officer (PIO),
Municipal Corporation / Nagar Nigam,
Bhopal, Madhya Pradesh

Subject: Request for information under the Right to Information Act, 2005

Sir/Madam,

I am a citizen of India and request the following records under Section 6(1) of the Right to Information Act, 2005 regarding road repair work in Ward 14, Arera Colony during April 2025 to March 2026:

1. Copy of the approved work order and administrative sanction.
2. Name of the contractor / executing agency.
3. Recorded start date and completion status of the work.
4. Copies of bills and expenditure records maintained for the said work.
5. Copy of the inspection or completion report, if available.

I enclose the prescribed application fee of Rs. 10/- through the official payment mode. Please provide the information within 30 days as stipulated under Section 7(1) of the RTI Act, 2005. If any part of the request pertains to another public authority, kindly transfer it under Section 6(3) within 5 days.

Yours faithfully,

Demo Citizen
Ward 14, Arera Colony, Bhopal, Madhya Pradesh
Date: ${new Date().toISOString().slice(0, 10)}`,
        status: 'Reviewed & Ready',
        qualityScore: 95,
        llmProviderUsed: 'builtin',
        notes: 'Illustrative sample matching Slide 8 of the SMART RTI project presentation.',
      });
    }
  }
}

async function connectDB() {
  if (config.mongodbUri) {
    try {
      await mongoose.connect(config.mongodbUri, { serverSelectionTimeoutMS: 4000 });
      mode = 'mongodb';
      console.log('[DB] Connected to MongoDB.');
    } catch (err) {
      console.warn('[DB] MongoDB unavailable, falling back to local JSON store:', err.message);
      mode = 'json';
      loadJson();
    }
  } else {
    mode = 'json';
    loadJson();
    console.log(`[DB] Using persistent local JSON store at ${config.dataFilePath} (set MONGODB_URI to use MongoDB).`);
  }

  await seedInitialData();
}

module.exports = {
  db,
  connectDB,
  generateId,
};
