const Category = require('../models/Category');
const Company = require('../models/Company');
const User = require('../models/User');
const Claim = require('../models/Claim');
const crypto = require('crypto');

const starterCategories = [
  { name: 'Fuel', limitPerClaim: 5000 },
  { name: 'Travel', limitPerClaim: 10000 },
  { name: 'Meals', limitPerClaim: 2500 },
  { name: 'Petty Cash', limitPerClaim: 5000 }
];

exports.ensureStarterCategories = async (companyId) => {
  for (const category of starterCategories) {
    await Category.updateOne(
      { companyId, name: category.name },
      { $setOnInsert: { ...category, companyId, isActive: true } },
      { upsert: true }
    );
  }
};

exports.migrateLegacyCompanyData = async (bootstrapAdminConfigured) => {
  const unassignedFilter = {
    $or: [{ companyId: { $exists: false } }, { companyId: null }]
  };
  const [unassignedUsers, unassignedCategories, unassignedClaims, companyCount] = await Promise.all([
    User.exists(unassignedFilter),
    Category.exists(unassignedFilter),
    Claim.exists(unassignedFilter),
    Company.countDocuments()
  ]);
  const hasLegacyData = unassignedUsers || unassignedCategories || unassignedClaims;
  let company = await Company.findOne({ migrationKey: 'legacy-v1' });
  if (!hasLegacyData && !company && (companyCount > 0 || !bootstrapAdminConfigured)) {
    return null;
  }

  if (!company) {
    company = await Company.create({
      name: process.env.COMPANY_NAME || process.env.INVOICE_COMPANY_NAME || 'Existing Company',
      code: crypto.randomBytes(6).toString('hex').toUpperCase(),
      migrationKey: 'legacy-v1'
    });
  }

  await Promise.all([
    User.updateMany(unassignedFilter, { $set: { companyId: company._id } }),
    Category.updateMany(unassignedFilter, { $set: { companyId: company._id } }),
    Claim.updateMany(unassignedFilter, {
      $set: { companyId: company._id, companyName: company.name }
    }),
    Claim.updateMany(
      {
        companyId: company._id,
        $or: [
          { companyName: { $exists: false } },
          { companyName: null },
          { companyName: '' }
        ]
      },
      { $set: { companyName: company.name } }
    )
  ]);
  await ensureStarterCategories(company._id);
  return company;
};

exports.ensureTenantCategoryIndex = async () => {
  await Category.createCollection();
  const indexes = await Category.collection.indexes();
  const globalUniqueNameIndex = indexes.find((index) => (
    index.unique
    && Object.keys(index.key).length === 1
    && index.key.name === 1
  ));
  if (globalUniqueNameIndex) {
    await Category.collection.dropIndex(globalUniqueNameIndex.name);
  }
  await Category.collection.createIndex({ companyId: 1, name: 1 }, { unique: true });
};
