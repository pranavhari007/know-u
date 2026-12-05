// Safe, opt-in topic seeding. This script is never run by the application.
// Requires an explicitly supplied non-production MongoDB URI plus both flags:
//   ALLOW_NON_PRODUCTION_TOPIC_CREATION=yes
//   node scripts/create_aptitude_topics.js --apply --confirm-non-production
const mongoose = require('mongoose');
const Category = require('../src/models/Category');
const Topic = require('../src/models/Topic');

const TOPICS = [
  ['Quantitative Aptitude', 'Percentages'],
  ['Quantitative Aptitude', 'Profit and Loss'],
  ['Quantitative Aptitude', 'Ratio and Proportion'],
  ['Quantitative Aptitude', 'Averages'],
  ['Quantitative Aptitude', 'Simple Interest'],
  ['Quantitative Aptitude', 'Compound Interest'],
  ['Quantitative Aptitude', 'Time and Work'],
  ['Quantitative Aptitude', 'Time, Speed and Distance'],
  ['Quantitative Aptitude', 'Problems on Ages'],
  ['Quantitative Aptitude', 'Number System'],
  ['Quantitative Aptitude', 'HCF and LCM'],
  ['Quantitative Aptitude', 'Mixtures and Alligation'],
  ['Quantitative Aptitude', 'Permutation and Combination'],
  ['Quantitative Aptitude', 'Probability'],
  ['Quantitative Aptitude', 'Mensuration'],
  ['Quantitative Aptitude', 'Simple Equations'],
  ['Quantitative Aptitude', 'Partnership'],
  ['Quantitative Aptitude', 'Calendar'],
  ['Quantitative Aptitude', 'Clocks'],
  ['Logical Reasoning', 'Number Series'],
  ['Logical Reasoning', 'Coding-Decoding'],
  ['Logical Reasoning', 'Blood Relations'],
  ['Logical Reasoning', 'Direction Sense'],
  ['Logical Reasoning', 'Syllogism'],
  ['Logical Reasoning', 'Alphabet Test'],
  ['Verbal Ability', 'Synonyms'],
  ['Verbal Ability', 'Antonyms'],
  ['Verbal Ability', 'One-Word Substitution'],
  ['Verbal Ability', 'Fill in the Blanks (Grammar)'],
].map(([categoryName, name]) => ({ categoryName, name }));

async function main() {
  if (!process.argv.includes('--apply') || !process.argv.includes('--confirm-non-production')) {
    throw new Error('No changes made. To apply, pass --apply and --confirm-non-production explicitly.');
  }
  if (process.env.ALLOW_NON_PRODUCTION_TOPIC_CREATION !== 'yes') {
    throw new Error('No changes made. Set ALLOW_NON_PRODUCTION_TOPIC_CREATION=yes after confirming the target database is non-production.');
  }
  if (process.env.NODE_ENV === 'production') throw new Error('Refusing to run with NODE_ENV=production.');
  const uri = process.env.MONGODB_URI;
  if (!uri || !/^mongodb(?:\+srv)?:\/\//i.test(uri) || /prod(?:uction)?/i.test(uri)) {
    throw new Error('No changes made. Supply an explicit non-production MONGODB_URI (production-looking URIs are rejected).');
  }

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  try {
    const categoryNames = [...new Set(TOPICS.map((topic) => topic.categoryName))];
    const categories = await Category.find({ name: { $in: categoryNames } }).select('_id name');
    const categoriesByName = new Map(categories.map((category) => [category.name, category]));
    const missingCategories = categoryNames.filter((name) => !categoriesByName.has(name));
    if (missingCategories.length) throw new Error(`No topics created. Missing categories: ${missingCategories.join(', ')}`);

    let created = 0;
    let skipped = 0;
    for (const item of TOPICS) {
      const category = categoriesByName.get(item.categoryName);
      // Check by case-insensitive name and generated slug so existing topics are never overwritten.
      const escapedName = item.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const existing = await Topic.findOne({
        category: category._id,
        $or: [
          { name: { $regex: `^${escapedName}$`, $options: 'i' } },
          { slug: item.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') },
        ],
      }).select('_id');
      if (existing) {
        skipped += 1;
        continue;
      }
      try {
        await Topic.create({ name: item.name, category: category._id });
        created += 1;
      } catch (error) {
        // Another run may have inserted the unique category/slug pair between check and create.
        if (error.code === 11000) skipped += 1;
        else throw error;
      }
    }
    console.log(`Topic preparation complete. Created: ${created}; skipped existing: ${skipped}.`);
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
