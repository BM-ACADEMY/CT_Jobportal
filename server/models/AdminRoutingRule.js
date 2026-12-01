const mongoose = require('mongoose');

const { RULE_KEYS } = require('../utils/needsActionOwners');

// "New items of this type go to this person." One rule per item type, or per request kind ('request:counselling').
const adminRoutingRuleSchema = new mongoose.Schema({
  kind: { type: String, enum: RULE_KEYS, required: true, unique: true },
  ownerId: { type: String, required: true },
  ownerName: { type: String, required: true, maxlength: 80 }
}, { timestamps: true });

module.exports = mongoose.model('AdminRoutingRule', adminRoutingRuleSchema);
