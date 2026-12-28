#!/usr/bin/env node
/**
 * Seed script: Creates 100 service requests with quotes, chat rooms, and wallet transactions.
 * Links everything between the configured customer and tradie.
 *
 * Usage:
 *   node bin/data/seed.js
 *
 * Also creates Auth emulator accounts (same UIDs + phones) so the seeded
 * users can sign in with phone OTP.
 *
 * Prerequisites:
 *   - Firebase emulators running, including Auth: npm run e2e:emulators
 *   - .env file with Firebase config (run: cp .env.local .env)
 */

require('dotenv').config();
const { admin, db, collection, addDoc, doc, setDoc, Timestamp } = require('./fb');
const config = require('./config');

// --- Data generators ---
const TRADES = ['Plumbing', 'Electrical', 'Carpentry', 'Painting', 'Tiling', 'Roofing', 'Landscaping', 'HVAC', 'Flooring', 'Fencing'];
const POSTCODES = ['2026', '2027', '2029', '2030', '2031', '2035', '2037', '2040', '2042', '2050'];
const URGENCY = ['low', 'medium', 'high'];
const DESCRIPTIONS = [
  'Kitchen tap is leaking badly, water pooling under cabinet',
  'Power outlet sparking in bedroom, need urgent fix',
  'Need custom shelving built in living room, 3 shelves',
  'Bathroom tiles cracked and need replacing, approx 5sqm',
  'Fence panels blown down in storm, need 3 panels replaced',
  'Air conditioning not cooling, making rattling noise',
  'Garden needs complete redesign, new lawn and plants',
  'Interior painting needed, 3 bedrooms and hallway',
  'Install 4 new LED downlights in kitchen',
  'Floorboards squeaking badly in hallway',
  'Hot water system not working, no hot water at all',
  'Deck boards rotting, need replacement of 10 boards',
  'Gutter cleaning and repair, some sections sagging',
  'Install new shower screen in main bathroom',
  'Tree removal in backyard, large eucalyptus',
  'Render repair on external wall, approx 3sqm',
  'Install ceiling fan in master bedroom',
  'Fix leaking roof, water coming in during rain',
  'Build pergola in backyard, 4x3 meters',
  'Replace old toilet with new dual flush',
];

function random(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function randomNum(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function randomDate(daysBack = 30) {
  const now = Date.now();
  return new Date(now - Math.random() * daysBack * 24 * 60 * 60 * 1000);
}

// Local 04xxxxxxxx → E.164 (+614xxxxxxxx), matching LoginScreen's formatting.
function toE164(phone) {
  return phone.startsWith('0') ? '+61' + phone.substring(1) : phone;
}

// Creates Auth emulator accounts whose UIDs match the seeded users docs, so
// phone-OTP login lands on the seeded profile instead of a fresh signup.
// Emulator only — never touches real Firebase Auth.
async function seedAuthAccounts(users) {
  if (!config.emulator.useEmulator) {
    console.log('  ⏭️  Skipping Auth accounts (not using the emulator)');
    return;
  }
  const auth = admin.auth();
  for (const u of users) {
    // disabled: false undoes a suspension from an earlier test run.
    const props = { phoneNumber: toE164(u.phoneNumber), displayName: u.displayName, disabled: false };
    try {
      await auth.updateUser(u.uid, props);
    } catch (err) {
      if (err.code !== 'auth/user-not-found') throw err;
      await auth.createUser({ uid: u.uid, ...props });
    }
  }
  console.log(`  ✅ ${users.length} Auth emulator accounts (phone OTP login)`);
}

// --- Main seed function ---
async function seed() {
  console.log('🌱 Starting seed...\n');

  // 1. Create/update test users
  console.log('👤 Creating test users...');
  await setDoc(doc(db, 'users', config.customer.userId), {
    id: config.customer.userId,
    phoneNumber: config.customer.phoneNumber,
    userType: 'customer',
    firstName: config.customer.firstName,
    lastName: config.customer.lastName,
    email: config.customer.email,
    postcode: config.customer.postcode,
    status: 'active',
    onboardingCompleted: true,
    createdAt: Timestamp.fromDate(new Date('2025-01-01')),
    updatedAt: Timestamp.now(),
  });

  await setDoc(doc(db, 'users', config.tradie.userId), {
    id: config.tradie.userId,
    phoneNumber: config.tradie.phoneNumber,
    userType: 'tradie',
    firstName: config.tradie.firstName,
    lastName: config.tradie.lastName,
    email: config.tradie.email,
    businessName: config.tradie.businessName,
    licenseNumber: config.tradie.licenseNumber,
    interestedTrades: config.tradie.trades,
    interestedSuburbs: config.tradie.suburbs,
    walletBalance: config.tradie.walletBalance,
    rating: config.tradie.rating,
    totalJobs: config.tradie.totalJobs,
    onboardingCompleted: true,
    isApproved: true,
    signupBonusGranted: true,
    status: 'active',
    createdAt: Timestamp.fromDate(new Date('2025-01-01')),
    updatedAt: Timestamp.now(),
  });

  // Admin user (for the admin dashboard). Uses a fixed id; sign in maps via Auth UID.
  await setDoc(doc(db, 'users', 'admin_test_001'), {
    id: 'admin_test_001',
    phoneNumber: '0400000000',
    userType: 'admin',
    firstName: 'Ava',
    lastName: 'Admin',
    email: 'admin@test.com',
    status: 'active',
    createdAt: Timestamp.fromDate(new Date('2025-01-01')),
    updatedAt: Timestamp.now(),
  });

  // Reporting v2 switch + thresholds (read by the getTradieReportV2 function).
  // Off by default in production until this doc is created there.
  await setDoc(doc(db, 'config', 'reporting'), {
    v2Enabled: true, minJobs: 5, minQuotingTradies: 3, minRankTradies: 3, minLosses: 3,
  });

  // A couple of pending (unapproved) tradies so the admin has approvals to action.
  for (let p = 1; p <= 2; p++) {
    await setDoc(doc(db, 'users', `tradie_pending_${p}`), {
      id: `tradie_pending_${p}`,
      phoneNumber: `040000111${p}`,
      userType: 'tradie',
      firstName: ['Jordan', 'Riley'][p - 1],
      lastName: 'Newbie',
      email: `pending${p}@test.com`,
      interestedTrades: ['Plumbing'],
      interestedSuburbs: ['2026'],
      walletBalance: 10,
      rating: 0,
      totalJobs: 0,
      onboardingCompleted: true,
      isApproved: false,
      signupBonusGranted: true,
      status: 'active',
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });
  }
  console.log('  ✅ Customer:', config.customer.firstName, config.customer.lastName);
  console.log('  ✅ Tradie:', config.tradie.firstName, config.tradie.lastName);
  console.log('  ✅ Admin + 2 pending tradies');

  // A few more active tradies so chat/quotes show varied names (not just Mike).
  const extraTradies = [
    { id: 'tradie_test_002', firstName: 'Dave', lastName: 'Rivera', businessName: "Rivera Electrical", trades: ['Electrical', 'Air Conditioning'] },
    { id: 'tradie_test_003', firstName: 'Sam', lastName: 'Kelly', businessName: "Kelly Carpentry", trades: ['Carpentry', 'Flooring'] },
    { id: 'tradie_test_004', firstName: 'Tom', lastName: 'Nguyen', businessName: "Nguyen Tiling", trades: ['Tiling', 'Painting'] },
  ];
  for (let t = 0; t < extraTradies.length; t++) {
    const et = extraTradies[t];
    await setDoc(doc(db, 'users', et.id), {
      id: et.id,
      phoneNumber: `04060000${t}${t}`,
      userType: 'tradie',
      firstName: et.firstName,
      lastName: et.lastName,
      email: `${et.firstName.toLowerCase()}@test.com`,
      businessName: et.businessName,
      interestedTrades: et.trades,
      interestedSuburbs: ['2026', '2030', '2042'],
      walletBalance: randomNum(15, 60),
      rating: Math.round((3.8 + Math.random()) * 10) / 10,
      totalJobs: randomNum(3, 25),
      onboardingCompleted: true,
      isApproved: true,
      signupBonusGranted: true,
      status: 'active',
      createdAt: Timestamp.fromDate(new Date('2025-02-01')),
      updatedAt: Timestamp.now(),
    });
  }
  // Pool of tradie identities used when creating chat rooms.
  const tradiePool = [
    { id: config.tradie.userId, name: `${config.tradie.firstName} ${config.tradie.lastName}`, firstName: config.tradie.firstName, rating: config.tradie.rating },
    ...extraTradies.map((et) => ({ id: et.id, name: `${et.firstName} ${et.lastName}`, firstName: et.firstName, rating: 4.3 })),
  ];
  console.log(`  ✅ ${extraTradies.length} additional active tradies`);

  await seedAuthAccounts([
    { uid: config.customer.userId, phoneNumber: config.customer.phoneNumber, displayName: `${config.customer.firstName} ${config.customer.lastName}` },
    { uid: config.tradie.userId, phoneNumber: config.tradie.phoneNumber, displayName: `${config.tradie.firstName} ${config.tradie.lastName}` },
    { uid: 'admin_test_001', phoneNumber: '0400000000', displayName: 'Ava Admin' },
    { uid: config.lightCustomer.userId, phoneNumber: config.lightCustomer.phoneNumber, displayName: `${config.lightCustomer.firstName} ${config.lightCustomer.lastName}` },
    ...[1, 2].map((p) => ({ uid: `tradie_pending_${p}`, phoneNumber: `040000111${p}`, displayName: `${['Jordan', 'Riley'][p - 1]} Newbie` })),
    ...extraTradies.map((et, t) => ({ uid: et.id, phoneNumber: `04060000${t}${t}`, displayName: `${et.firstName} ${et.lastName}` })),
  ]);

  // 2. Create 100 service requests with flat intel_* fields
  console.log('\n📋 Creating 100 service requests...');
  const requests = [];

  for (let i = 0; i < 100; i++) {
    const trade = random(TRADES);
    const postcode = random(POSTCODES);
    const description = random(DESCRIPTIONS);
    const urgency = random(URGENCY);
    const createdAt = randomDate(90); // 90-day spread for reporting trends
    const numQuotes = randomNum(0, 8);

    // Generate mock quote data for intelligence
    const prices = Array.from({ length: numQuotes }, () => randomNum(150, 1500));
    const timelines = Array.from({ length: numQuotes }, () => randomNum(1, 14));
    const materials = prices.map(p => Math.round(p * 0.35));
    const labor = prices.map((p, idx) => p - materials[idx]);

    const avgPrice = numQuotes > 0 ? Math.round(prices.reduce((a, b) => a + b, 0) / numQuotes) : 0;
    const priceGap = numQuotes > 0 ? Math.max(...prices) - Math.min(...prices) : 0;

    // ~40% of requests carry photos, ~25% carry a document, so the dashboard
    // Photos/Files counters + viewers have real data to show.
    const photos = Math.random() < 0.4
      ? [
          'https://images.unsplash.com/photo-1581578731548-c64695cc6952?w=600',
          'https://images.unsplash.com/photo-1607472586893-edb57bdc0e39?w=600',
        ].slice(0, randomNum(1, 2))
      : [];
    const documents = Math.random() < 0.25
      ? ['https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf']
      : [];

    const requestData = {
      customerId: config.customer.userId,
      trades: [trade],
      tradesLower: [trade.toLowerCase()],
      description,
      descriptionLower: description.toLowerCase(),
      postcode,
      urgency,
      status: 'new',
      photos,
      documents,
      voiceMessage: null,
      budgetMin: 0,
      budgetMax: randomNum(200, 2000),
      searchKeywords: [trade.toLowerCase(), postcode, ...description.toLowerCase().split(/\s+/)],

      // Flat intel_* fields
      intel_totalQuotes: numQuotes,
      intel_totalUnlocks: randomNum(numQuotes, numQuotes + 5),
      intel_priceMin: numQuotes > 0 ? Math.min(...prices) : 0,
      intel_priceMax: numQuotes > 0 ? Math.max(...prices) : 0,
      intel_priceAverage: avgPrice,
      intel_timelineMinDays: numQuotes > 0 ? Math.min(...timelines) : 0,
      intel_timelineMaxDays: numQuotes > 0 ? Math.max(...timelines) : 0,
      intel_timelineAvgDays: numQuotes > 0 ? Math.round(timelines.reduce((a, b) => a + b, 0) / numQuotes * 10) / 10 : 0,
      intel_materialsMin: numQuotes > 0 ? Math.min(...materials) : 0,
      intel_materialsMax: numQuotes > 0 ? Math.max(...materials) : 0,
      intel_materialsAvg: numQuotes > 0 ? Math.round(materials.reduce((a, b) => a + b, 0) / numQuotes) : 0,
      intel_laborMin: numQuotes > 0 ? Math.min(...labor) : 0,
      intel_laborMax: numQuotes > 0 ? Math.max(...labor) : 0,
      intel_laborAvg: numQuotes > 0 ? Math.round(labor.reduce((a, b) => a + b, 0) / numQuotes) : 0,
      intel_competitionLevel: numQuotes < 3 ? 'low' : numQuotes < 7 ? 'medium' : 'high',
      intel_opportunityScore: Math.round(Math.max(20, Math.min(95, 90 - numQuotes * 8 + Math.random() * 20))),
      intel_competitivePosition: numQuotes < 3 ? 'strong' : numQuotes < 7 ? 'moderate' : 'weak',
      intel_recommendedPriceMin: Math.round(avgPrice * 0.9),
      intel_recommendedPriceMax: Math.round(avgPrice * 1.1),
      intel_recommendedPriceOptimal: Math.round(avgPrice * 0.95),
      intel_winProbability: numQuotes < 3 ? 0.75 : numQuotes < 5 ? 0.55 : numQuotes < 7 ? 0.4 : 0.25,
      intel_priceGap: priceGap,
      intel_priceGapCategory: priceGap > 200 ? 'large' : priceGap > 100 ? 'medium' : 'small',
      intel_priceDirection: random(['up', 'down', 'stable']),
      intel_demandLevel: numQuotes > 7 ? 'high' : numQuotes > 3 ? 'medium' : 'low',
      intel_lastQuoteAt: numQuotes > 0 ? Timestamp.fromDate(randomDate(7)) : null,
      intel_updatedAt: Timestamp.now(),

      mock: true,
      createdAt: Timestamp.fromDate(createdAt),
      updatedAt: Timestamp.fromDate(createdAt),
    };

    const docRef = await addDoc(collection(db, 'serviceRequests'), requestData);
    requests.push({ id: docRef.id, ...requestData });

    if ((i + 1) % 20 === 0) console.log(`  Created ${i + 1}/100 requests`);
  }
  console.log('  ✅ 100 service requests created');

  // 3. Create quotes (some unlocked, some quoted) linked to tradie
  console.log('\n💬 Creating quotes for tradie...');
  let quotesCreated = 0;

  for (let i = 0; i < 30; i++) {
    const request = requests[i];
    const status = i < 10 ? 'unlocked' : i < 25 ? 'quoted' : 'accepted';
    const totalPrice = randomNum(200, 1200);
    const materialsCost = Math.round(totalPrice * 0.35);
    const laborCost = totalPrice - materialsCost;

    const quoteData = {
      tradieId: config.tradie.userId,
      customerId: config.customer.userId,
      serviceRequestId: request.id,
      trades: request.trades,
      postcode: request.postcode,
      suburb: '',
      status,
      unlockAmount: 0.50,
      unlockedAt: Timestamp.fromDate(randomDate(14)),
      totalPrice: status !== 'unlocked' ? totalPrice : null,
      materialsCost: status !== 'unlocked' ? materialsCost : null,
      laborCost: status !== 'unlocked' ? laborCost : null,
      timelineDays: status !== 'unlocked' ? randomNum(1, 10) : null,
      estimatedStartDate: status !== 'unlocked' ? Timestamp.fromDate(randomDate(-7)) : null,
      estimatedCompletionDate: null,
      notes: status !== 'unlocked' ? random(['Can start next week', 'Available immediately', 'Need to inspect first', 'Materials included']) : null,
      quotedAt: status !== 'unlocked' ? Timestamp.fromDate(randomDate(10)) : null,
      acceptedAt: status === 'accepted' ? Timestamp.fromDate(randomDate(5)) : null,
      tradieName: `${config.tradie.firstName} ${config.tradie.lastName}`,
      tradieRating: config.tradie.rating,
      mock: true,
      createdAt: Timestamp.fromDate(randomDate(14)),
    };

    const createdQuote = await addDoc(collection(db, 'quotes'), quoteData);
    quotesCreated++;

    // Keep the parent request status consistent with its quotes so the
    // customer's dashboard sections (Active Jobs, etc.) reflect reality.
    if (status === 'accepted') {
      await setDoc(doc(db, 'serviceRequests', request.id), {
        status: 'assigned',
        acceptedQuoteId: createdQuote.id,
        acceptedTradieId: config.tradie.userId,
        updatedAt: Timestamp.now(),
      }, { merge: true });
      // Contact details are private to the customer + accepted tradie (as acceptQuote writes them).
      await setDoc(doc(db, 'serviceRequests', request.id, 'private', 'contact'), {
        customerId: config.customer.userId,
        tradieId: config.tradie.userId,
        quoteId: createdQuote.id,
        customerAddress: '12 Test St, Bondi NSW',
        customerPhone: config.customer.phoneNumber,
        mock: true,
        sharedAt: Timestamp.now(),
      });
    } else if (status === 'quoted') {
      await setDoc(doc(db, 'serviceRequests', request.id), {
        status: 'quoted',
        updatedAt: Timestamp.now(),
      }, { merge: true });
    }
  }
  console.log(`  ✅ ${quotesCreated} quotes created (10 unlocked, 15 quoted, 5 accepted)`);

  // 3b. Completed (rated) + cancelled jobs — exercises History, ratings, and the
  // tradie "Completed Jobs" tab. These are extra requests appended to `requests`
  // so the reporting rollups (step 7) include them.
  console.log('\n🏁 Creating completed (rated) + cancelled jobs...');
  let completedCount = 0;
  let ratingSum = config.tradie.rating * config.tradie.totalJobs;
  let ratingJobs = config.tradie.totalJobs;
  // Mirrors completeServiceRequest's earnings ledger (5% commission).
  const earnings = { net: 0, commission: 0, jobValue: 0 };
  const reviewSamples = [
    'Great work, very professional and on time.',
    'Tidy job, would hire again.',
    'Good communication and fair price.',
    'Fixed it quickly, very happy.',
    'Excellent quality, highly recommend.',
  ];

  for (let i = 0; i < 6; i++) {
    const trade = random(TRADES);
    const postcode = random(POSTCODES);
    const description = random(DESCRIPTIONS);
    const completedAt = randomDate(60);
    const totalPrice = randomNum(250, 1400);
    const rating = randomNum(3, 5);
    const review = random(reviewSamples);

    // The completed service request.
    const reqRef = await addDoc(collection(db, 'serviceRequests'), {
      customerId: config.customer.userId,
      trades: [trade],
      tradesLower: [trade.toLowerCase()],
      description,
      descriptionLower: description.toLowerCase(),
      postcode,
      urgency: random(URGENCY),
      status: 'completed',
      photos: [],
      documents: [],
      voiceMessage: null,
      budgetMin: 0,
      budgetMax: totalPrice + randomNum(0, 300),
      searchKeywords: [trade.toLowerCase(), postcode],
      customerAddress: '12 Test St, Bondi NSW',
      customerPhone: config.customer.phoneNumber,
      finalPrice: totalPrice,
      rating,
      review,
      completedAt: Timestamp.fromDate(completedAt),
      intel_totalQuotes: randomNum(2, 6),
      intel_totalUnlocks: randomNum(3, 9),
      intel_priceAverage: totalPrice,
      intel_competitionLevel: 'medium',
      intel_opportunityScore: 50,
      intel_winProbability: 0.5,
      intel_demandLevel: 'medium',
      intel_updatedAt: Timestamp.now(),
      mock: true,
      createdAt: Timestamp.fromDate(new Date(completedAt.getTime() - 7 * 86400000)),
      updatedAt: Timestamp.fromDate(completedAt),
    });

    // The accepted quote behind it.
    const quoteRef = await addDoc(collection(db, 'quotes'), {
      tradieId: config.tradie.userId,
      customerId: config.customer.userId,
      serviceRequestId: reqRef.id,
      trades: [trade],
      postcode,
      suburb: '',
      status: 'accepted',
      unlockAmount: 0.5,
      unlockedAt: Timestamp.fromDate(new Date(completedAt.getTime() - 6 * 86400000)),
      totalPrice,
      materialsCost: Math.round(totalPrice * 0.35),
      laborCost: Math.round(totalPrice * 0.65),
      timelineDays: randomNum(1, 7),
      notes: 'Completed job (seed)',
      quotedAt: Timestamp.fromDate(new Date(completedAt.getTime() - 5 * 86400000)),
      acceptedAt: Timestamp.fromDate(new Date(completedAt.getTime() - 4 * 86400000)),
      tradieName: `${config.tradie.firstName} ${config.tradie.lastName}`,
      tradieRating: config.tradie.rating,
      mock: true,
      createdAt: Timestamp.fromDate(new Date(completedAt.getTime() - 6 * 86400000)),
    });

    // A rating record (audit trail).
    await addDoc(collection(db, 'ratings'), {
      serviceRequestId: reqRef.id,
      customerId: config.customer.userId,
      tradieId: config.tradie.userId,
      score: rating,
      comment: review,
      mock: true,
      createdAt: Timestamp.fromDate(completedAt),
    });

    // The review shown on the tradie's profile.
    const reviewRef = await addDoc(collection(db, 'reviews'), {
      tradieId: config.tradie.userId,
      customerId: config.customer.userId,
      customerName: `${config.customer.firstName} ${config.customer.lastName}`,
      serviceRequestId: reqRef.id,
      quoteId: quoteRef.id,
      trades: [trade],
      rating,
      review,
      jobValue: totalPrice,
      mock: true,
      createdAt: Timestamp.fromDate(completedAt),
    });
    // Link the job to its real quote and review, as completeServiceRequest does.
    await setDoc(reqRef, { acceptedQuoteId: quoteRef.id, reviewId: reviewRef.id }, { merge: true });

    // Earnings ledger, as completeServiceRequest records it.
    const commission = Math.round(totalPrice * 0.05 * 100) / 100;
    const net = Math.round((totalPrice - commission) * 100) / 100;
    await setDoc(doc(db, 'walletTransactions', `earning_${reqRef.id}`), {
      userId: config.tradie.userId, type: 'earning', amount: totalPrice,
      description: `Job earning — ${trade}`, referenceId: `earning_${reqRef.id}`,
      serviceRequestId: reqRef.id, status: 'completed', mock: true,
      createdAt: Timestamp.fromDate(completedAt),
    });
    await setDoc(doc(db, 'walletTransactions', `commission_${reqRef.id}`), {
      userId: config.tradie.userId, type: 'commission', amount: -commission,
      description: `Platform commission (5%) — ${trade}`, referenceId: `commission_${reqRef.id}`,
      serviceRequestId: reqRef.id, status: 'completed', mock: true,
      createdAt: Timestamp.fromDate(completedAt),
    });
    await setDoc(doc(db, 'platformRevenue', `commission_${reqRef.id}`), {
      type: 'commission', amount: commission, serviceRequestId: reqRef.id,
      tradieId: config.tradie.userId, jobValue: totalPrice, mock: true,
      createdAt: Timestamp.fromDate(completedAt),
    });
    earnings.net += net;
    earnings.commission += commission;
    earnings.jobValue += totalPrice;

    ratingSum += rating;
    ratingJobs += 1;
    completedCount += 1;
    requests.push({ id: reqRef.id, trades: [trade], postcode, status: 'completed', intel_totalQuotes: 3, intel_totalUnlocks: 5, intel_priceAverage: totalPrice });
  }

  // Reflect completed jobs on the tradie's aggregate rating + job count.
  await setDoc(doc(db, 'users', config.tradie.userId), {
    totalJobs: ratingJobs,
    rating: Math.round((ratingSum / Math.max(ratingJobs, 1)) * 100) / 100,
    totalEarnings: Math.round(earnings.net * 100) / 100,
    totalCommissionPaid: Math.round(earnings.commission * 100) / 100,
    lifetimeJobValue: earnings.jobValue,
    updatedAt: Timestamp.now(),
  }, { merge: true });

  // A few cancelled requests for the customer's History.
  let cancelledCount = 0;
  for (let i = 0; i < 3; i++) {
    const trade = random(TRADES);
    const postcode = random(POSTCODES);
    const createdAt = randomDate(45);
    const ref = await addDoc(collection(db, 'serviceRequests'), {
      customerId: config.customer.userId,
      trades: [trade],
      tradesLower: [trade.toLowerCase()],
      description: random(DESCRIPTIONS),
      postcode,
      urgency: random(URGENCY),
      status: 'cancelled',
      photos: [],
      documents: [],
      budgetMin: 0,
      budgetMax: randomNum(200, 1500),
      searchKeywords: [trade.toLowerCase(), postcode],
      intel_totalQuotes: 0,
      intel_totalUnlocks: 0,
      intel_updatedAt: Timestamp.now(),
      mock: true,
      createdAt: Timestamp.fromDate(createdAt),
      updatedAt: Timestamp.fromDate(createdAt),
    });
    requests.push({ id: ref.id, trades: [trade], postcode, status: 'cancelled', intel_totalQuotes: 0, intel_totalUnlocks: 0, intel_priceAverage: 0 });
    cancelledCount += 1;
  }
  console.log(`  ✅ ${completedCount} completed (rated) + ${cancelledCount} cancelled jobs`);

  // 4. Create wallet transactions for tradie
  console.log('\n💰 Creating wallet transactions...');
  const txTypes = [
    { type: 'bonus', amount: 10, description: 'Signup bonus' },
    { type: 'recharge', amount: 20, description: 'Wallet recharge via card' },
    { type: 'recharge', amount: 10, description: 'Wallet recharge via card' },
  ];

  // Add unlock transactions
  for (let i = 0; i < 30; i++) {
    txTypes.push({ type: 'unlock', amount: -0.50, description: `Unlocked: ${requests[i].trades[0]} in ${requests[i].postcode}` });
  }

  for (const tx of txTypes) {
    await addDoc(collection(db, 'walletTransactions'), {
      userId: config.tradie.userId,
      type: tx.type,
      amount: tx.amount,
      description: tx.description,
      status: 'completed',
      mock: true,
      createdAt: Timestamp.fromDate(randomDate(30)),
    });
  }
  console.log(`  ✅ ${txTypes.length} wallet transactions created`);

  // 5. Create a few chat rooms
  console.log('\n💬 Creating chat rooms...');
  for (let i = 10; i < 15; i++) {
    const request = requests[i];
    const quotePrice = randomNum(200, 800);
    const roomStatus = i < 12 ? 'pending' : i < 14 ? 'accepted' : 'rejected';
    const t = tradiePool[(i - 10) % tradiePool.length]; // vary the tradie per room
    const chatRoomRef = await addDoc(collection(db, 'chatRooms'), {
      serviceRequestId: request.id,
      quoteId: `quote_${i}`,
      customerId: config.customer.userId,
      customerName: `${config.customer.firstName} ${config.customer.lastName}`,
      tradieId: t.id,
      tradieName: t.name,
      trades: request.trades,
      suburb: request.postcode,
      quoteStatus: roomStatus,
      participants: [config.customer.userId, t.id],
      status: 'active',
      lastMessage: `Quote: $${quotePrice} for ${request.trades[0]}`,
      lastMessageType: 'quote',
      lastMessageAt: Timestamp.fromDate(randomDate(7)),
      unreadByCustomer: randomNum(0, 3),
      unreadByTradie: 0,
      mock: true,
      createdAt: Timestamp.fromDate(randomDate(14)),
    });

    // Add a quote message
    await addDoc(collection(db, 'chatRooms', chatRoomRef.id, 'messages'), {
      type: 'quote',
      text: `Quote: $${quotePrice} for ${request.trades[0]}`,
      senderId: t.id,
      senderName: t.firstName,
      receiverId: config.customer.userId,
      receiverName: config.customer.firstName,
      quoteData: {
        quoteId: `quote_${i}`,
        totalPrice: quotePrice,
        materialsCost: randomNum(50, 300),
        laborCost: randomNum(100, 500),
        timelineDays: randomNum(1, 7),
        notes: 'Test quote from seed script',
        tradieName: t.name,
        tradieRating: t.rating,
        trades: request.trades,
        postcode: request.postcode,
        status: roomStatus,
      },
      mock: true,
      createdAt: Timestamp.fromDate(randomDate(14)),
    });

    // Add a couple of text messages so the window isn't empty.
    await addDoc(collection(db, 'chatRooms', chatRoomRef.id, 'messages'), {
      type: 'text',
      text: 'Hi, are you available next week?',
      senderId: config.customer.userId,
      senderName: config.customer.firstName,
      receiverId: t.id,
      receiverName: t.firstName,
      mock: true,
      createdAt: Timestamp.fromDate(randomDate(6)),
    });

    // Add a system message
    await addDoc(collection(db, 'chatRooms', chatRoomRef.id, 'messages'), {
      type: 'system',
      text: `${t.firstName} submitted a quote`,
      senderId: 'system',
      senderName: 'System',
      mock: true,
      createdAt: Timestamp.fromDate(randomDate(14)),
    });

    // On the first room, add image + document messages so attachment rendering
    // (thumbnail + file open) can be tested.
    if (i === 10) {
      await addDoc(collection(db, 'chatRooms', chatRoomRef.id, 'messages'), {
        type: 'image',
        text: '📷 Photo',
        imageUrl: 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?w=600',
        senderId: t.id,
        senderName: t.firstName,
        receiverId: config.customer.userId,
        receiverName: config.customer.firstName,
        mock: true,
        createdAt: Timestamp.fromDate(randomDate(5)),
      });
      await addDoc(collection(db, 'chatRooms', chatRoomRef.id, 'messages'), {
        type: 'document',
        text: '📎 quote-breakdown.pdf',
        documentUrl: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
        documentName: 'quote-breakdown.pdf',
        senderId: t.id,
        senderName: t.firstName,
        receiverId: config.customer.userId,
        receiverName: config.customer.firstName,
        mock: true,
        createdAt: Timestamp.fromDate(randomDate(4)),
      });
    }
  }
  console.log('  ✅ 5 chat rooms created with messages');

  // Every accepted job (requests 25-29, see step 3) has a conversation with
  // its tradie, as submitQuote would have created one.
  for (let i = 25; i < 30; i++) {
    const request = requests[i];
    const text = 'Thanks for accepting! I\'ll see you on site as planned.';
    const sentAt = Timestamp.fromDate(randomDate(3));
    const roomRef = await addDoc(collection(db, 'chatRooms'), {
      serviceRequestId: request.id,
      customerId: config.customer.userId,
      customerName: `${config.customer.firstName} ${config.customer.lastName}`,
      tradieId: config.tradie.userId,
      tradieName: `${config.tradie.firstName} ${config.tradie.lastName}`,
      trades: request.trades,
      suburb: request.postcode,
      quoteStatus: 'accepted',
      participants: [config.customer.userId, config.tradie.userId],
      status: 'active',
      lastMessage: text,
      lastMessageType: 'text',
      lastMessageAt: sentAt,
      unreadByCustomer: 1,
      unreadByTradie: 0,
      mock: true,
      createdAt: sentAt,
    });
    await addDoc(collection(db, 'chatRooms', roomRef.id, 'messages'), {
      type: 'text',
      text,
      senderId: config.tradie.userId,
      senderName: config.tradie.firstName,
      receiverId: config.customer.userId,
      receiverName: config.customer.firstName,
      read: false,
      mock: true,
      createdAt: sentAt,
    });
  }
  console.log('  ✅ 5 chat rooms for accepted jobs');

  // 6. Create notifications (mix of read/unread + types) for both users
  console.log('\n🔔 Creating notifications...');
  const notifications = [
    { userId: config.customer.userId, title: 'New Quote Received', message: 'You received a $450 quote for your Plumbing request', type: 'new_quote', read: false },
    { userId: config.customer.userId, title: 'New Quote Received', message: 'You received a $620 quote for your Electrical request', type: 'new_quote', read: false },
    { userId: config.customer.userId, title: 'Message from Mike', message: 'Hi, are you available next week?', type: 'chat_message', goto: 'chatscreen', read: false },
    { userId: config.customer.userId, title: 'Job Completed', message: 'Your Tiling job has been marked complete', type: 'job_completed', read: true },
    { userId: config.tradie.userId, title: 'Quote Accepted!', message: 'Your $780 quote has been accepted. Customer details shared.', type: 'quote_accepted', goto: 'chatscreen', read: false },
    { userId: config.tradie.userId, title: 'Quote Declined', message: 'Your $300 quote for the Painting request was declined.', type: 'quote_rejected', read: true },
    { userId: config.tradie.userId, title: 'Wallet Recharged', message: '$20.00 added to your wallet', type: 'wallet', goto: 'wallet', read: true },
  ];
  for (const n of notifications) {
    await addDoc(collection(db, 'notifications'), {
      ...n,
      goto: n.goto || '',
      itemId: '',
      mock: true,
      createdAt: Timestamp.fromDate(randomDate(10)),
    });
  }
  console.log(`  ✅ ${notifications.length} notifications created`);

  // 6b. A second customer with one job per stage, for the dashboard's light view.
  await seedLightCustomer(tradiePool);

  // 7. Compute reporting rollups from the seeded requests + quotes.
  console.log('\n📊 Building reporting rollups...');
  await buildReportingRollups(requests);

  console.log('\n🎉 Seed complete! Data ready for testing.');
  console.log(`\n📊 Summary:`);
  console.log(`   Users: 5 (1 customer, 1 tradie, 1 admin, 2 pending tradies)`);
  console.log(`   Service Requests: 100 + 6 completed + 3 cancelled`);
  console.log(`   Quotes: 30 (10 unlocked, 15 quoted, 5 accepted) + 6 completed`);
  console.log(`   Ratings: 6`);
  console.log(`   Wallet Transactions: ${txTypes.length}`);
  console.log(`   Chat Rooms: 10 (with text/quote/system/image/document messages)`);
  console.log(`   Notifications: ${notifications.length}`);
  process.exit(0);
}

// --- Light customer: waiting (stale), quotes to choose, in progress, done ---
async function seedLightCustomer(tradiePool) {
  console.log('\n🙋 Creating light customer (one job per stage)...');
  const c = config.lightCustomer;
  const customerName = `${c.firstName} ${c.lastName}`;
  const daysAgo = (d) => Timestamp.fromDate(new Date(Date.now() - d * 86400000));
  await setDoc(doc(db, 'users', c.userId), {
    id: c.userId, phoneNumber: c.phoneNumber, userType: 'customer',
    firstName: c.firstName, lastName: c.lastName, email: c.email, postcode: c.postcode,
    status: 'active', onboardingCompleted: true, mock: true,
    createdAt: Timestamp.fromDate(new Date('2025-06-01')), updatedAt: Timestamp.now(),
  });
  const [mike, dave, sam, tom] = tradiePool;
  const makeRequest = (trade, description, status, ageDays, extra = {}) => addDoc(collection(db, 'serviceRequests'), {
    customerId: c.userId, trades: [trade], tradesLower: [trade.toLowerCase()],
    description, descriptionLower: description.toLowerCase(), postcode: c.postcode,
    urgency: 'medium', status, photos: [], documents: [], voiceMessage: null,
    searchKeywords: [trade.toLowerCase(), c.postcode, ...description.toLowerCase().split(/\W+/).filter((w) => w.length > 2).slice(0, 8)],
    mock: true, createdAt: daysAgo(ageDays), updatedAt: daysAgo(ageDays), ...extra,
  });
  const makeQuote = (requestRef, trade, tradie, price, status, ageDays, timelineDays) => addDoc(collection(db, 'quotes'), {
    tradieId: tradie.id, customerId: c.userId, serviceRequestId: requestRef.id, trades: [trade],
    postcode: c.postcode, suburb: '', status, unlockAmount: 0.5, unlockedAt: daysAgo(ageDays + 1),
    totalPrice: price, materialsCost: Math.round(price * 0.35), laborCost: price - Math.round(price * 0.35),
    timelineDays, estimatedStartDate: daysAgo(-5), estimatedCompletionDate: null,
    notes: 'Happy to take a look first', quotedAt: daysAgo(ageDays),
    acceptedAt: status === 'accepted' ? daysAgo(ageDays - 1) : null,
    tradieName: tradie.name, tradieRating: tradie.rating, mock: true, createdAt: daysAgo(ageDays),
  });

  // Waiting for quotes for 5 days (triggers the "no quotes yet" nudge).
  await makeRequest('Painting', 'Repaint the front fence and gate, about 12 metres', 'new', 5);

  // Three quotes to choose from.
  const quoted = await makeRequest('Electrical', 'Install 4 downlights in the living room', 'quoted', 2);
  await makeQuote(quoted, 'Electrical', dave, 420, 'quoted', 1, 1);
  await makeQuote(quoted, 'Electrical', mike, 385, 'quoted', 1, 2);
  await makeQuote(quoted, 'Electrical', tom, 510, 'quoted', 0, 1);

  // In progress with one unread message from the tradie.
  const assigned = await makeRequest('Carpentry', 'Fix sticking back door and replace the frame', 'assigned', 6);
  const acceptedQuote = await makeQuote(assigned, 'Carpentry', sam, 640, 'accepted', 4, 2);
  await setDoc(assigned, { acceptedQuoteId: acceptedQuote.id, acceptedTradieId: sam.id }, { merge: true });
  await setDoc(doc(db, 'serviceRequests', assigned.id, 'private', 'contact'), {
    customerId: c.userId, tradieId: sam.id, quoteId: acceptedQuote.id,
    customerAddress: '8 Sample Rd, Bondi Junction NSW', customerPhone: c.phoneNumber, mock: true, sharedAt: daysAgo(3),
  });
  const text = 'I can come Thursday morning, does 8am work?';
  const room = await addDoc(collection(db, 'chatRooms'), {
    serviceRequestId: assigned.id, quoteId: acceptedQuote.id, customerId: c.userId, customerName,
    tradieId: sam.id, tradieName: sam.name, trades: ['Carpentry'], suburb: c.postcode, quoteStatus: 'accepted',
    participants: [c.userId, sam.id], status: 'active', lastMessage: text, lastMessageType: 'text',
    lastMessageAt: daysAgo(0.1), unreadByCustomer: 1, unreadByTradie: 0, mock: true, createdAt: daysAgo(3),
  });
  await addDoc(collection(db, 'chatRooms', room.id, 'messages'), {
    type: 'text', text, senderId: sam.id, senderName: sam.firstName, receiverId: c.userId,
    receiverName: c.firstName, read: false, mock: true, createdAt: daysAgo(0.1),
  });

  // Completed 3 days ago and reviewed (still inside the 30-day edit window).
  const done = await makeRequest('Plumbing', 'Replace leaking kitchen mixer tap', 'completed', 12, {
    finalPrice: 280, rating: 5, review: 'Quick, tidy and explained everything.', completedAt: daysAgo(3),
  });
  const doneQuote = await makeQuote(done, 'Plumbing', mike, 280, 'accepted', 10, 1);
  const review = await addDoc(collection(db, 'reviews'), {
    tradieId: mike.id, customerId: c.userId, customerName, serviceRequestId: done.id, quoteId: doneQuote.id,
    trades: ['Plumbing'], rating: 5, review: 'Quick, tidy and explained everything.', jobValue: 280,
    mock: true, createdAt: daysAgo(3),
  });
  await setDoc(done, { acceptedQuoteId: doneQuote.id, reviewId: review.id }, { merge: true });
  console.log(`  ✅ ${customerName} (${c.phoneNumber}): 4 jobs, one per stage`);
}

// --- Reporting rollups builder ---
const PERIOD = 'all';
function suburbKeyOf(suburb, postcode) {
  const s = (suburb || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const p = (postcode || '').trim().toLowerCase();
  if (s && p) return `${s}-${p}`;
  return s || p || 'unknown';
}
function tradeKeyOf(trade) {
  return (trade || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'unknown';
}
function competitionFromAvgQuotes(a) { return a < 3 ? 'low' : a < 7 ? 'medium' : 'high'; }
function demandFromRequests(req, unlocks) { const i = req + unlocks; return i > 40 ? 'high' : i > 12 ? 'medium' : 'low'; }

async function buildReportingRollups(requests) {
  const blank = () => ({ requestCount: 0, activeRequestCount: 0, completedCount: 0, quoteCount: 0, unlockCount: 0, totalQuotedValue: 0, acceptedValue: 0 });
  const suburbTrade = {}, suburb = {}, trade = {};
  const ensure = (map, key, seed) => { if (!map[key]) map[key] = { ...blank(), ...seed }; return map[key]; };

  for (const r of requests) {
    const sKey = suburbKeyOf(r.suburb, r.postcode);
    const trades = (r.trades && r.trades.length ? r.trades : ['unknown']);
    const isActive = r.status === 'new' || r.status === 'quoted';
    const isCompleted = r.status === 'completed';
    // Derive value figures from the request's intel_* (seeded).
    const quoteCount = r.intel_totalQuotes || 0;
    const unlockCount = r.intel_totalUnlocks || 0;
    const avgPrice = r.intel_priceAverage || 0;
    const totalQuoted = avgPrice * quoteCount;
    const acceptedValue = r.status === 'assigned' || r.status === 'completed' ? avgPrice : 0;

    const sAcc = ensure(suburb, sKey, { suburb: r.suburb || r.postcode || 'Unknown', postcode: r.postcode, state: '' });
    sAcc.requestCount += 1; if (isActive) sAcc.activeRequestCount += 1; if (isCompleted) sAcc.completedCount += 1;
    sAcc.quoteCount += quoteCount; sAcc.unlockCount += unlockCount; sAcc.totalQuotedValue += totalQuoted; sAcc.acceptedValue += acceptedValue;

    for (const t of trades) {
      const tKey = tradeKeyOf(t);
      const stAcc = ensure(suburbTrade, `${sKey}__${tKey}`, { suburb: r.suburb || r.postcode || 'Unknown', postcode: r.postcode, state: '', trade: t });
      stAcc.requestCount += 1; if (isActive) stAcc.activeRequestCount += 1; if (isCompleted) stAcc.completedCount += 1;
      stAcc.quoteCount += quoteCount; stAcc.unlockCount += unlockCount; stAcc.totalQuotedValue += totalQuoted; stAcc.acceptedValue += acceptedValue;

      const tAcc = ensure(trade, tKey, { trade: t });
      tAcc.requestCount += 1; if (isActive) tAcc.activeRequestCount += 1; if (isCompleted) tAcc.completedCount += 1;
      tAcc.quoteCount += quoteCount; tAcc.unlockCount += unlockCount; tAcc.totalQuotedValue += totalQuoted; tAcc.acceptedValue += acceptedValue;
    }
  }

  const derive = (a) => {
    const avgQuoteValue = a.quoteCount > 0 ? Math.round(a.totalQuotedValue / a.quoteCount) : 0;
    const avgQuotesPerRequest = a.requestCount > 0 ? Math.round((a.quoteCount / a.requestCount) * 10) / 10 : 0;
    return {
      avgQuoteValue,
      avgAcceptedValue: a.completedCount > 0 ? Math.round(a.acceptedValue / a.completedCount) : 0,
      avgQuotesPerRequest,
      competitionLevel: competitionFromAvgQuotes(avgQuotesPerRequest),
      demandLevel: demandFromRequests(a.requestCount, a.unlockCount),
    };
  };

  let count = 0;
  for (const [key, a] of Object.entries(suburbTrade)) {
    const [sKey, tKey] = key.split('__');
    await setDoc(doc(db, 'suburbTradeStats', `${sKey}__${tKey}__${PERIOD}`), {
      suburbKey: sKey, suburb: a.suburb, postcode: a.postcode || '', state: '', tradeKey: tKey, trade: a.trade, period: PERIOD,
      requestCount: a.requestCount, activeRequestCount: a.activeRequestCount, completedCount: a.completedCount,
      quoteCount: a.quoteCount, unlockCount: a.unlockCount, totalQuotedValue: Math.round(a.totalQuotedValue), acceptedValue: Math.round(a.acceptedValue),
      ...derive(a), mock: true, updatedAt: Timestamp.now(),
    }); count++;
  }
  for (const [sKey, a] of Object.entries(suburb)) {
    await setDoc(doc(db, 'suburbStats', `${sKey}__${PERIOD}`), {
      suburbKey: sKey, suburb: a.suburb, postcode: a.postcode || '', state: '', period: PERIOD,
      requestCount: a.requestCount, activeRequestCount: a.activeRequestCount, completedCount: a.completedCount,
      quoteCount: a.quoteCount, unlockCount: a.unlockCount, totalQuotedValue: Math.round(a.totalQuotedValue), acceptedValue: Math.round(a.acceptedValue),
      ...derive(a), mock: true, updatedAt: Timestamp.now(),
    }); count++;
  }
  for (const [tKey, a] of Object.entries(trade)) {
    await setDoc(doc(db, 'tradeStats', `${tKey}__${PERIOD}`), {
      tradeKey: tKey, trade: a.trade, period: PERIOD,
      requestCount: a.requestCount, activeRequestCount: a.activeRequestCount, completedCount: a.completedCount,
      quoteCount: a.quoteCount, unlockCount: a.unlockCount, totalQuotedValue: Math.round(a.totalQuotedValue), acceptedValue: Math.round(a.acceptedValue),
      ...derive(a), mock: true, updatedAt: Timestamp.now(),
    }); count++;
  }

  // Suburb adjacency: link the seed postcodes so "nearby suburbs" works.
  const allPostcodes = ['2026', '2027', '2029', '2030', '2031', '2035', '2037', '2040', '2042', '2050'];
  for (const pc of allPostcodes) {
    const sKey = suburbKeyOf('', pc);
    const neighbors = allPostcodes
      .filter((o) => o !== pc)
      .map((o) => ({ suburbKey: suburbKeyOf('', o), suburb: o, postcode: o, distanceKm: Math.abs(parseInt(o) - parseInt(pc)) / 5 }))
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, 6);
    await setDoc(doc(db, 'suburbAdjacency', sKey), {
      suburb: pc, postcode: pc, state: 'NSW', neighbors, mock: true, updatedAt: Timestamp.now(),
    });
  }

  console.log(`  ✅ ${count} rollup docs + ${allPostcodes.length} adjacency docs created`);
}

seed().catch(err => {
  console.error('❌ Seed failed:', err);
  process.exit(1);
});