/**
 * Test data configuration.
 * Configure phone numbers for test users here.
 * These are used by the seed script and autofill.
 */
module.exports = {
  // Test customer
  customer: {
    phoneNumber: '0405724199',
    userId: 'L4uj8MTCfhWhoMpWWwj8y6LzcZs2', // Firebase Auth UID
    firstName: 'Sarah',
    lastName: 'Mitchell',
    email: 'sarah@test.com',
    postcode: '2026',
  },

  // Second test customer with only a few jobs (one per stage), for the
  // dashboard's light view. The main customer above is the busy one.
  lightCustomer: {
    phoneNumber: '0405700001',
    userId: 'customer_light_001',
    firstName: 'Liam',
    lastName: 'Park',
    email: 'liam@test.com',
    postcode: '2031',
  },

  // Test tradie
  tradie: {
    phoneNumber: '0405726599',
    userId: 'tradie_test_001', // Replace with real Firebase Auth UID after signup
    firstName: 'Mike',
    lastName: 'Thompson',
    email: 'mike@test.com',
    businessName: "Mike's Plumbing & Gas",
    licenseNumber: 'PLB-2024-98765',
    trades: ['Plumbing', 'Gas Fitting', 'Hot Water Systems'],
    suburbs: ['2026', '2027', '2029', '2030', '2031'],
    walletBalance: 50.00,
    rating: 4.5,
    totalJobs: 12,
  },

  // Firestore emulator settings.
  // Port is read from .env (EXPO_PUBLIC_EMULATOR_FIRESTORE_PORT) so it always
  // matches this project's offset ports (8480 here, not the default 8080).
  emulator: {
    host: process.env.EXPO_PUBLIC_FIREBASE_EMULATOR_HOST || 'localhost',
    firestorePort: parseInt(process.env.EXPO_PUBLIC_EMULATOR_FIRESTORE_PORT || '8480', 10),
    authPort: parseInt(process.env.EXPO_PUBLIC_EMULATOR_AUTH_PORT || '9790', 10),
    useEmulator: true, // Set to false to seed production (careful!)
  },

  // Cleanup safety: clean.js will refuse to delete from any project whose
  // projectId is NOT in this allowlist unless --force is also passed.
  // This prevents accidentally wiping the live project.
  cleanup: {
    allowedProjectIds: ['demo-tradie', 'tradie-mate-dev'],
    // Collections that seed.js writes into (cleared by clean.js).
    collections: [
      'serviceRequests',
      'quotes',
      'walletTransactions',
      'chatRooms',
      'notifications',
      'ratings',
      'reviews',
      'platformRevenue',
      'suburbTradeStats',
      'suburbStats',
      'tradeStats',
      'suburbAdjacency',
      // Reporting v2
      'tradieAreaStats',
      'reportingJobFacts',
      'leaderboards',
      'regionStats',
      'config',
    ],
  },
};
