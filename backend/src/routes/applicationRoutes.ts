import { Router } from 'express';
console.log('✅ Application routes loaded'); // Add this line
import { 
  savePersonalDetails, getPersonalDetails,
  saveContactInfo, getContactInfo,
  saveEducation, getEducation,
  saveEmployment, getEmployment,
  saveEconomicStatus, getEconomicStatus,
  saveInsuranceProfile, getInsuranceProfile,
  saveComplianceGovernance, getComplianceGovernance,
  savePoliceReport, getPoliceReport,
  saveDeclaration, getDeclaration,
  getApplicationStatus, 
  updateApplicationStatus,
  getAdminStats, 
  getAdminApplications, 
  getAdminApplicationDetails,
  getSectionReviews,
  markSectionReviewed,
  testEmail, getAllUsers, getUserDetails, resetUserPassword, 
  deleteUser, updateUserRole,
  getUserProgress,
  clearAdminStatsCache,  // 👈 Add this import
  upload
} from '../controllers/applicationController';
import { authenticate } from '../middleware/auth';

const router = Router();

router.use(authenticate);

// Personal Details
router.post('/personal-details', upload.fields([
  { name: 'passport_picture', maxCount: 1 },
  { name: 'travel_annexure', maxCount: 1 }
]), savePersonalDetails);
router.get('/personal-details', getPersonalDetails);

// Contact Info
router.post('/contact-info', saveContactInfo);
router.get('/contact-info', getContactInfo);

// Education
router.post('/education', upload.array('certificates', 20), saveEducation);
router.get('/education', getEducation);

// Employment
router.post('/employment', saveEmployment);
router.get('/employment', getEmployment);

// Economic Status
router.post('/economic-status', upload.fields([
  { name: 'tax_clearance', maxCount: 1 },
  { name: 'property_tax', maxCount: 1 }
]), saveEconomicStatus);
router.get('/economic-status', getEconomicStatus);

// Insurance Profile
router.post('/insurance-profile', saveInsuranceProfile);
router.get('/insurance-profile', getInsuranceProfile);

// Compliance Governance
router.post('/compliance-governance', saveComplianceGovernance);
router.get('/compliance-governance', getComplianceGovernance);

// Police Report
router.post('/police-report', upload.single('police_report'), savePoliceReport);
router.get('/police-report', getPoliceReport);

// Declaration
router.post('/declaration', saveDeclaration);
router.get('/declaration', getDeclaration);

// Application Status
router.get('/status', getApplicationStatus);
router.put('/status', updateApplicationStatus);

// ==================== ADMIN ROUTES ====================
console.log('✅ Registering admin routes');
router.get('/admin/stats', getAdminStats);
router.get('/admin/applications', getAdminApplications);
router.get('/admin/applications/:userId', getAdminApplicationDetails);
router.put('/admin/applications/:userId/status', updateApplicationStatus);
router.post('/admin/clear-cache', clearAdminStatsCache); // 👈 Moved to admin routes section

// Section Reviews
router.post('/admin/applications/:userId/sections/:sectionId/review', markSectionReviewed);
router.get('/admin/applications/:userId/section-reviews', getSectionReviews);

// Test Email
router.get('/test-email', testEmail);

// ==================== USER MANAGEMENT ROUTES ====================
router.get('/admin/users', getAllUsers);
router.get('/admin/users/:userId', getUserDetails);
router.put('/admin/users/:userId/reset-password', resetUserPassword);
router.put('/admin/users/:userId/role', updateUserRole);
router.delete('/admin/users/:userId', deleteUser);

// ==================== USER PROGRESS ====================
router.get('/user/progress', getUserProgress);

// ==================== TEST ROUTE ====================
router.get('/test', (req, res) => {
  res.json({ message: 'Test route works!' });
});

export default router;