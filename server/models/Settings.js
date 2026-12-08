const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema({
  key: { type: String, default: 'global', unique: true },
  gstPercentage: { type: Number, default: 0, min: 0, max: 100 },
  gstNumber: { type: String, default: '' },
  address: { type: String, default: '' },
  pincode: { type: String, default: '' },
  email: { type: String, default: '' },
  phone: { type: String, default: '' },
  billingName: { type: String, default: '' },
  // Price of a stall at our own job fairs, in rupees. Blank (null) until the owner decides; nothing in code sets or assumes a value.
  fairStallPrice: { type: Number, default: null, min: 0 },
  // AI agents panel: keys of agents the Super Admin has paused, and the monthly AI spend limit in rupees (null = use AGENT_MONTHLY_BUDGET_INR, default 1000).
  agentsPaused: { type: [String], default: [] },
  agentMonthlyBudgetInr: { type: Number, default: null, min: 0 },
}, { timestamps: true });

module.exports = mongoose.model('Settings', settingsSchema);
