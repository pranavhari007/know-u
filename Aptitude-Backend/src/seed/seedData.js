const User = require('../models/User');
const Category = require('../models/Category');
const Topic = require('../models/Topic');
const Question = require('../models/Question');
const MockTest = require('../models/MockTest');

async function seedIfEmpty() {
  const existingCategories = await Category.countDocuments();
  if (existingCategories > 0) return;

  const categoriesData = [
    {
      name: 'Quantitative Aptitude',
      description: 'Core arithmetic, algebra, geometry, probability, and speed-math techniques tested in placement & competitive exams.',
      iconName: 'Calculator',
      accentColor: 'blue',
      order: 1,
    },
    {
      name: 'Logical Reasoning',
      description: 'Analytical puzzles, seating arrangements, syllogisms, blood relations, and structured deductive reasoning.',
      iconName: 'GitBranch',
      accentColor: 'teal',
      order: 2,
    },
    {
      name: 'Verbal Ability',
      description: 'Reading comprehension, grammar precision, para-jumbles, sentence correction, and contextual vocabulary.',
      iconName: 'BookOpen',
      accentColor: 'indigo',
      order: 3,
    },
    {
      name: 'Data Interpretation',
      description: 'Multi-variable tables, bar/line charts, pie breakdowns, and caselet-based quantitative synthesis.',
      iconName: 'BarChart3',
      accentColor: 'amber',
      order: 4,
    },
  ];

  const categories = await Category.insertMany(categoriesData);
  const catByName = Object.fromEntries(categories.map((c) => [c.name, c]));

  const topicsData = [
    { name: 'Percentages & Profit Loss', category: catByName['Quantitative Aptitude']._id, description: 'Successive percentage changes, markups, discounts, and margin problems.', difficultyFocus: 'foundational', estimatedMinutes: 25, order: 1 },
    { name: 'Time, Speed & Distance', category: catByName['Quantitative Aptitude']._id, description: 'Relative speed, trains, boats & streams, and circular track problems.', difficultyFocus: 'intermediate', estimatedMinutes: 30, order: 2 },
    { name: 'Permutations & Probability', category: catByName['Quantitative Aptitude']._id, description: 'Combinatorics, conditional probability, and Bayes-style counting.', difficultyFocus: 'advanced', estimatedMinutes: 35, order: 3 },
    { name: 'Time & Work', category: catByName['Quantitative Aptitude']._id, description: 'Work efficiency, pipes & cisterns, and man-day scheduling.', difficultyFocus: 'foundational', estimatedMinutes: 25, order: 4 },

    { name: 'Seating Arrangements', category: catByName['Logical Reasoning']._id, description: 'Linear, circular, and multi-row constraint-based seating puzzles.', difficultyFocus: 'intermediate', estimatedMinutes: 30, order: 1 },
    { name: 'Syllogisms & Logic', category: catByName['Logical Reasoning']._id, description: 'Venn diagram deductions, possibility cases, and binary logic.', difficultyFocus: 'foundational', estimatedMinutes: 20, order: 2 },
    { name: 'Coding-Decoding & Series', category: catByName['Logical Reasoning']._id, description: 'Alphanumeric patterns, matrix coding, and number series.', difficultyFocus: 'foundational', estimatedMinutes: 20, order: 3 },

    { name: 'Reading Comprehension', category: catByName['Verbal Ability']._id, description: 'Inference, tone analysis, main idea, and critical reasoning passages.', difficultyFocus: 'intermediate', estimatedMinutes: 30, order: 1 },
    { name: 'Sentence Correction', category: catByName['Verbal Ability']._id, description: 'Subject-verb agreement, modifiers, parallelism, and tense consistency.', difficultyFocus: 'foundational', estimatedMinutes: 20, order: 2 },
    { name: 'Para-Jumbles', category: catByName['Verbal Ability']._id, description: 'Coherent paragraph sequencing and logical transition identification.', difficultyFocus: 'intermediate', estimatedMinutes: 25, order: 3 },

    { name: 'Tabular Data Analysis', category: catByName['Data Interpretation']._id, description: 'Ratio comparisons, growth rates, and missing-value tables.', difficultyFocus: 'intermediate', estimatedMinutes: 30, order: 1 },
    { name: 'Charts & Caselets', category: catByName['Data Interpretation']._id, description: 'Mixed bar-line graphs, pie distributions, and business caselets.', difficultyFocus: 'advanced', estimatedMinutes: 35, order: 2 },
  ];

  const topics = await Topic.insertMany(topicsData);
  const topicByName = Object.fromEntries(topics.map((t) => [t.name, t]));

  const sampleQuestions = [
    {
      questionText: 'A software product is marked 40% above its cost price and sold at a discount of 15%. What is the net profit percentage?',
      category: catByName['Quantitative Aptitude']._id,
      topic: topicByName['Percentages & Profit Loss']._id,
      difficulty: 'easy',
      questionType: 'mcq_single',
      options: [
        { label: 'A', text: '19%', isCorrect: true },
        { label: 'B', text: '21%', isCorrect: false },
        { label: 'C', text: '25%', isCorrect: false },
        { label: 'D', text: '15%', isCorrect: false },
      ],
      correctAnswer: 'A',
      explanation: 'Let CP = 100. MP = 140. SP = 140 * 0.85 = 119. Net profit = 19%.',
      marks: 1,
      negativeMarks: 0.25,
      tags: ['TCS NQT', 'Infosys'],
    },
    {
      questionText: 'Two trains of lengths 180 m and 220 m run on parallel tracks in opposite directions at 54 km/h and 36 km/h. How long will they take to cross each other completely?',
      category: catByName['Quantitative Aptitude']._id,
      topic: topicByName['Time, Speed & Distance']._id,
      difficulty: 'medium',
      questionType: 'mcq_single',
      options: [
        { label: 'A', text: '12 seconds', isCorrect: false },
        { label: 'B', text: '16 seconds', isCorrect: true },
        { label: 'C', text: '18 seconds', isCorrect: false },
        { label: 'D', text: '20 seconds', isCorrect: false },
      ],
      correctAnswer: 'B',
      explanation: 'Total distance = 400 m. Relative speed = 90 km/h = 25 m/s. Time = 400 / 25 = 16 s.',
      marks: 1,
      negativeMarks: 0.25,
      tags: ['Amazon', 'CAT'],
    },
    {
      questionText: 'All analysts are engineers. Some engineers are designers. Which conclusion(s) logically follow? I. Some analysts are designers. II. All engineers are analysts.',
      category: catByName['Logical Reasoning']._id,
      topic: topicByName['Syllogisms & Logic']._id,
      difficulty: 'easy',
      questionType: 'mcq_single',
      options: [
        { label: 'A', text: 'Only I follows', isCorrect: false },
        { label: 'B', text: 'Only II follows', isCorrect: false },
        { label: 'C', text: 'Both I and II follow', isCorrect: false },
        { label: 'D', text: 'Neither I nor II follows', isCorrect: true },
      ],
      correctAnswer: 'D',
      explanation: 'No definite overlap between analysts and designers is guaranteed, nor is the converse of "All A are E" valid.',
      marks: 1,
      negativeMarks: 0.25,
      tags: ['Accenture', 'Wipro'],
    },
    {
      questionText: 'Identify the grammatically correct sentence:',
      category: catByName['Verbal Ability']._id,
      topic: topicByName['Sentence Correction']._id,
      difficulty: 'medium',
      questionType: 'mcq_single',
      options: [
        { label: 'A', text: 'Neither the manager nor the analysts was aware of the deadline.', isCorrect: false },
        { label: 'B', text: 'Neither the manager nor the analysts were aware of the deadline.', isCorrect: true },
        { label: 'C', text: 'Neither the manager or the analysts were aware of the deadline.', isCorrect: false },
        { label: 'D', text: 'Neither the manager nor the analysts is aware of the deadline.', isCorrect: false },
      ],
      correctAnswer: 'B',
      explanation: 'With "neither...nor", the verb agrees with the nearer subject ("analysts", plural).',
      marks: 1,
      negativeMarks: 0.25,
      tags: ['Deloitte', 'GMAT'],
    },
  ];

  const insertedQuestions = await Question.insertMany(sampleQuestions);

  await MockTest.insertMany([
    {
      title: 'Full-Length Placement Aptitude Mock #01',
      description: 'Balanced 60-minute simulation covering Quantitative Aptitude, Logical Reasoning, Verbal Ability, and Data Interpretation.',
      category: null,
      difficulty: 'mixed',
      durationMinutes: 60,
      totalQuestions: 45,
      totalMarks: 45,
      negativeMarkingEnabled: true,
      companyTags: ['TCS NQT', 'Infosys', 'Cognizant'],
      isFeatured: true,
      questions: insertedQuestions.map((q) => q._id),
      sections: [
        { title: 'Quantitative Aptitude', category: catByName['Quantitative Aptitude']._id, questionCount: 15, durationMinutes: 20 },
        { title: 'Logical Reasoning', category: catByName['Logical Reasoning']._id, questionCount: 15, durationMinutes: 20 },
        { title: 'Verbal Ability', category: catByName['Verbal Ability']._id, questionCount: 15, durationMinutes: 20 },
      ],
    },
    {
      title: 'Quantitative Speed & Accuracy Sprint',
      description: 'High-frequency arithmetic and time-speed-distance drill designed for product-company screening rounds.',
      category: catByName['Quantitative Aptitude']._id,
      difficulty: 'medium',
      durationMinutes: 30,
      totalQuestions: 25,
      totalMarks: 25,
      negativeMarkingEnabled: true,
      companyTags: ['Amazon', 'Microsoft', 'Flipkart'],
      isFeatured: true,
    },
    {
      title: 'Logical Reasoning & Puzzle Benchmark',
      description: 'Timed analytical reasoning set focusing on seating arrangements, syllogisms, and deduction speed.',
      category: catByName['Logical Reasoning']._id,
      difficulty: 'medium',
      durationMinutes: 25,
      totalQuestions: 20,
      totalMarks: 20,
      negativeMarkingEnabled: true,
      companyTags: ['Accenture', 'Deloitte'],
      isFeatured: false,
    },
    {
      title: 'Data Interpretation & Caselet Mastery',
      description: 'Advanced chart synthesis and tabular approximation test modeled on CAT & consulting assessments.',
      category: catByName['Data Interpretation']._id,
      difficulty: 'hard',
      durationMinutes: 40,
      totalQuestions: 24,
      totalMarks: 72,
      negativeMarkingEnabled: true,
      companyTags: ['CAT', 'ZS Associates', 'McKinsey'],
      isFeatured: false,
    },
  ]);

  const adminEmail = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  if (adminEmail && adminPassword) {
    const adminExists = await User.findOne({ email: adminEmail });
    if (!adminExists) {
      await User.create({
        name: process.env.SEED_ADMIN_NAME?.trim() || 'Platform Admin',
        email: adminEmail,
        passwordHash: adminPassword,
        role: 'admin',
        targetExam: 'Platform Operations',
      });
    }
  }

  const studentEmail = process.env.SEED_STUDENT_EMAIL?.trim().toLowerCase();
  const studentPassword = process.env.SEED_STUDENT_PASSWORD;
  if (studentEmail && studentPassword) {
    const studentExists = await User.findOne({ email: studentEmail });
    if (!studentExists) {
      await User.create({
        name: process.env.SEED_STUDENT_NAME?.trim() || 'Seed Student',
        email: studentEmail,
        passwordHash: studentPassword,
        role: 'student',
        targetExam: 'Campus Placements',
      });
    }
  }
}

if (require.main === module) {
  const { connectDB, disconnectDB } = require('../config/db');
  connectDB()
    .then(() => seedIfEmpty())
    .then(() => {
      console.log('Seed completed successfully');
      return disconnectDB();
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}

module.exports = { seedIfEmpty };
