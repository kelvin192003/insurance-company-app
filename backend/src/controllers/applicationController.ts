import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { pool } from '../config/database';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { sendStatusUpdateEmail, verifyEmailConnection } from '../services/emailService';
import { createNotification } from './notificationController';


// ==================== CACHE IMPLEMENTATION ====================

// Simple in-memory cache for admin stats
class StatsCache {
  private cache: Map<string, { data: any; expiresAt: number }> = new Map();
  private defaultTTL = 5 * 60 * 1000; // 5 minutes in milliseconds

  get(key: string): any | null {
    const item = this.cache.get(key);
    if (!item) return null;
    if (Date.now() > item.expiresAt) {
      this.cache.delete(key);
      return null;
    }
    return item.data;
  }

  set(key: string, data: any, ttl: number = this.defaultTTL): void {
    this.cache.set(key, {
      data,
      expiresAt: Date.now() + ttl
    });
  }

  invalidate(key: string): void {
    this.cache.delete(key);
    console.log(`🗑️ Cache invalidated for key: ${key}`);
  }

  clear(): void {
    this.cache.clear();
    console.log('🗑️ All cache cleared');
  }
}

// Create a single instance to use across the controller
const statsCache = new StatsCache();

// ==================== HELPER FUNCTIONS FOR STATS ====================

// Helper: Get active users count
const getActiveUsersCount = async (): Promise<number> => {
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  
  // Check if last_login column exists
  let hasLastLogin = false;
  try {
    const [columns] = await pool.execute('SHOW COLUMNS FROM users LIKE "last_login"');
    hasLastLogin = (columns as any[]).length > 0;
  } catch (e) {
    // Column doesn't exist
  }
  
  if (hasLastLogin) {
    const [activeRows] = await pool.execute(
      `SELECT COUNT(*) as count FROM users 
       WHERE last_login >= ? AND (role = 'user' OR role IS NULL)`,
      [thirtyDaysAgo]
    );
    return (activeRows as any[])[0].count;
  }
  
  // Fallback: users with recent application activity
  const [activeRows] = await pool.execute(`
    SELECT COUNT(DISTINCT a.user_id) as count 
    FROM application_status a
    WHERE a.updated_at >= ? 
    OR a.submitted_at >= ?
  `, [thirtyDaysAgo, thirtyDaysAgo]);
  
  return (activeRows as any[])[0].count || 0;
};

// Helper: Get average processing time
const getAverageProcessingTime = async (): Promise<number> => {
  const [result] = await pool.execute(`
    SELECT AVG(DATEDIFF(approved_at, submitted_at)) as avg_days
    FROM application_status 
    WHERE status = 'approved' 
    AND submitted_at IS NOT NULL 
    AND approved_at IS NOT NULL
    AND DATEDIFF(approved_at, submitted_at) >= 0
  `);
  
  const avgDays = (result as any[])[0]?.avg_days;
  return avgDays ? Math.round(avgDays) : 0;
};

// Helper: Get completion rate using database view (optimized)
// Helper: Get completion rate using database view (optimized)
const getCompletionRateFromView = async (): Promise<number> => {
  try {
    // Check if view exists
    const [viewExists] = await pool.execute(`
      SELECT COUNT(*) as count 
      FROM information_schema.views 
      WHERE table_schema = DATABASE() 
      AND table_name = 'user_completion_status'
    `);
    
    if ((viewExists as any[])[0].count === 0) {
      console.log('⚠️ View user_completion_status does not exist, using fallback method');
      return await getCompletionRate(); // Fallback to original method
    }
    
    // Use the view for fast calculation
    const [result] = await pool.execute(`
      SELECT AVG(
        (has_personal + has_contact + has_education + has_employment + 
         has_economic + has_insurance + has_compliance + has_police + has_declaration) / 9 * 100
      ) as avg_completion
      FROM user_completion_status
    `);
    
    const avg = (result as any[])[0]?.avg_completion;
    return avg ? Math.round(avg) : 0;
    
  } catch (error) {
    console.error('Error using view for completion rate:', error);
    console.log('Falling back to original getCompletionRate method');
    return await getCompletionRate(); // Fallback to original method
  }
};

// Helper: Get completion rate across all users (fallback method)
const getCompletionRate = async (): Promise<number> => {
  // Get all users
  const [users] = await pool.execute(
    'SELECT id FROM users WHERE role = "user" OR role IS NULL'
  );
  
  const userIds = (users as any[]).map(u => u.id);
  if (userIds.length === 0) return 0;
  
  let totalCompletion = 0;
  let validUsers = 0;
  
  // Process in batches of 50
  const batchSize = 50;
  for (let i = 0; i < userIds.length; i += batchSize) {
    const batch = userIds.slice(i, i + batchSize);
    
    const [results] = await pool.execute(`
      SELECT 
        u.id,
        (SELECT COUNT(*) FROM personal_details pd WHERE pd.user_id = u.id) as personal,
        (SELECT COUNT(*) FROM contact_info ci WHERE ci.user_id = u.id) as contact,
        (SELECT COUNT(*) FROM secondary_education se WHERE se.user_id = u.id) as education,
        (SELECT COUNT(*) FROM employment_history eh WHERE eh.user_id = u.id) as employment,
        (SELECT COUNT(*) FROM economic_status es WHERE es.user_id = u.id) as economic,
        (SELECT COUNT(*) FROM insurance_profile ip WHERE ip.user_id = u.id) as insurance,
        (SELECT COUNT(*) FROM compliance_governance cg WHERE cg.user_id = u.id) as compliance,
        (SELECT COUNT(*) FROM police_report pr WHERE pr.user_id = u.id) as police,
        (SELECT COUNT(*) FROM declaration d WHERE d.user_id = u.id) as declaration
      FROM users u
      WHERE u.id IN (${batch.map(() => '?').join(',')})
    `, batch);
    
    for (const row of (results as any[])) {
      let completed = 0;
      if (row.personal > 0) completed++;
      if (row.contact > 0) completed++;
      if (row.education > 0) completed++;
      if (row.employment > 0) completed++;
      if (row.economic > 0) completed++;
      if (row.insurance > 0) completed++;
      if (row.compliance > 0) completed++;
      if (row.police > 0) completed++;
      if (row.declaration > 0) completed++;
      
      totalCompletion += (completed / 9) * 100;
      validUsers++;
    }
  }
  
  return validUsers > 0 ? Math.round(totalCompletion / validUsers) : 0;
};

// Configure multer for file uploads
// Configure multer for file uploads
const uploadDir = path.join(__dirname, '../../uploads');

// Create all directories if they don't exist
const subDirs = [
  'passports',
  'travel-annexures', 
  'certificates',
  'tax-clearance',
  'property-tax',
  'police-reports',
  'misc'
];

subDirs.forEach(dir => {
  const dirPath = path.join(uploadDir, dir);
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
});

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    let destFolder = uploadDir;
    
    // Organize files by type
    if (file.fieldname === 'passport_picture') {
      destFolder = path.join(uploadDir, 'passports');
    } else if (file.fieldname === 'travel_annexure') {
      destFolder = path.join(uploadDir, 'travel-annexures');
    } else if (file.fieldname === 'tax_clearance') {
      destFolder = path.join(uploadDir, 'tax-clearance');
    } else if (file.fieldname === 'property_tax') {
      destFolder = path.join(uploadDir, 'property-tax');
    } else if (file.fieldname === 'police_report') {
      destFolder = path.join(uploadDir, 'police-reports');
    } else if (file.fieldname === 'certificates') {
      destFolder = path.join(uploadDir, 'certificates');
    } else {
      destFolder = path.join(uploadDir, 'misc');
    }
    
    cb(null, destFolder);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    // Preserve original file extension
    const ext = path.extname(file.originalname);
    cb(null, file.fieldname + '-' + uniqueSuffix + ext);
  }
});

export const upload = multer({ 
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = /jpeg|jpg|png|gif|pdf|doc|docx/;
    const ext = allowed.test(path.extname(file.originalname).toLowerCase());
    const mime = allowed.test(file.mimetype);
    if (ext && mime) return cb(null, true);
    cb(new Error('Only images, PDF, and Word documents are allowed'));
  }
});

// Helpers
const sanitize = (v: any) => (v === undefined || v === '') ? null : v;
const sanitizeDate = (v: any) => {
  if (!v) return null;
  if (typeof v === 'string' && v.includes('T')) return v.split('T')[0];
  if (typeof v === 'string' && /^\d{4}-\d{2}$/.test(v)) return `${v}-01`;
  return v;
};

const parseFormData = (req: any) => {
  try {
    if (req.body.data) return JSON.parse(req.body.data);
  } catch (e) {}
  return req.body;
};

const getFilePath = (files: any, field: string) => {
  if (files?.[field]?.[0]) return `/uploads/${path.basename(files[field][0].path)}`;
  return null;
};



// Convert to date format
// Convert to date format - handles string, Date object, and null values
const convertToDate = (dateStr: any): string | null => {
  // Handle null, undefined, or empty
  if (!dateStr) return null;
  
  let dateString: string;
  
  // If it's a Date object, format as YYYY-MM-DD
  if (dateStr instanceof Date) {
    const year = dateStr.getFullYear();
    const month = String(dateStr.getMonth() + 1).padStart(2, '0');
    const day = String(dateStr.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  
  // Convert to string
  dateString = String(dateStr);
  
  // If it's empty after conversion
  if (!dateString || dateString === '') return null;
  
  // If it's a full ISO string with timestamp
  if (dateString.includes('T')) {
    // Extract just YYYY-MM-DD
    const match = dateString.match(/^(\d{4}-\d{2}-\d{2})/);
    return match ? match[1] : null;
  }
  
  // If it's already YYYY-MM-DD format
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
    return dateString;
  }
  
  // If it's YYYY-MM format, convert to YYYY-MM-01
  if (/^\d{4}-\d{2}$/.test(dateString)) {
    return `${dateString}-01`;
  }
  
  return null;
};


// Format for month input - handles string, Date object, and null values
const formatForMonthInput = (dateStr: any): string => {
  // Handle null, undefined, or empty
  if (!dateStr) return '';
  
  // If it's a Date object, convert to YYYY-MM
  if (dateStr instanceof Date) {
    const year = dateStr.getFullYear();
    const month = String(dateStr.getMonth() + 1).padStart(2, '0');
    return `${year}-${month}`;
  }
  
  // Convert to string if it's not already
  const dateString = String(dateStr);
  
  // If it's empty after conversion
  if (!dateString || dateString === '') return '';
  
  // If it's a full ISO string like "2026-01-01T00:00:00.000Z"
  if (dateString.includes('T')) {
    // Extract just YYYY-MM
    const match = dateString.match(/^(\d{4}-\d{2})/);
    return match ? match[1] : dateString;
  }
  
  // If it's YYYY-MM-DD format
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
    return dateString.substring(0, 7);
  }
  
  // If it's already YYYY-MM format
  if (/^\d{4}-\d{2}$/.test(dateString)) {
    return dateString;
  }
  
  // Return as is if no format matches
  return dateString;
};

// ==================== PERSONAL DETAILS ====================
export const savePersonalDetails = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    
    console.log('=== SAVE PERSONAL DETAILS ===');
    console.log('User ID:', userId);
    
    // Get files from multer
    const files = (req as any).files;
    console.log('Files received:', files ? Object.keys(files) : 'none');
    
    // Parse data - handle both FormData and JSON
    let data = req.body;
    if (req.body.data) {
      try {
        data = JSON.parse(req.body.data);
        console.log('Parsed data from data field');
      } catch (e) {
        console.error('Error parsing data:', e);
      }
    }
    
    // Get file paths
    let passportPicturePath = null;
    let travelAnnexurePath = null;
    
    if (files) {
      if (files.passport_picture && files.passport_picture[0]) {
        passportPicturePath = `/uploads/${path.basename(files.passport_picture[0].path)}`;
        console.log('Passport picture saved to:', passportPicturePath);
      }
      if (files.travel_annexure && files.travel_annexure[0]) {
        travelAnnexurePath = `/uploads/${path.basename(files.travel_annexure[0].path)}`;
        console.log('Travel annexure saved to:', travelAnnexurePath);
      }
    }
    
    // Check if record exists
    const [existing] = await pool.execute(
      'SELECT id, passport_picture_path, travel_annexure_path FROM personal_details WHERE user_id = ?',
      [userId]
    );
    
    const exists = (existing as any[]).length > 0;
    console.log('Record exists:', exists);
    
    // Prepare values
    const values = [
      data.surname || null,
      data.first_name || null,
      data.middle_name || null,
      data.has_previous_name || 'no',
      data.previous_names || null,
      data.reason_for_name_change || null,
      data.date_of_birth ? new Date(data.date_of_birth).toISOString().split('T')[0] : null,
      data.place_of_birth || null,
      data.hometown || null,
      data.nationality || null,
      data.previous_nationality || null,
      data.id_type || null,
      data.id_number || null,
      data.id_issue_place || null,
      data.id_issue_date ? new Date(data.id_issue_date).toISOString().split('T')[0] : null,
      data.id_expiry_date ? new Date(data.id_expiry_date).toISOString().split('T')[0] : null,
      data.travel_history || null,
      data.occupation || null,
      data.organizations || null,
      passportPicturePath !== null ? passportPicturePath : (exists ? (existing as any[])[0].passport_picture_path : null),
      travelAnnexurePath !== null ? travelAnnexurePath : (exists ? (existing as any[])[0].travel_annexure_path : null),
      data.father_surname || null,
      data.father_first_name || null,
      data.father_middle_name || null,
      data.father_hometown || null,
      data.father_date_of_birth ? new Date(data.father_date_of_birth).toISOString().split('T')[0] : null,
      data.father_place_of_birth || null,
      data.father_nationality || null,
      data.father_occupation || null,
      data.father_residential_address || null,
      data.father_business_address || null,
      data.father_is_deceased || 'no',
      data.father_date_of_death ? new Date(data.father_date_of_death).toISOString().split('T')[0] : null,
      data.mother_surname || null,
      data.mother_first_name || null,
      data.mother_middle_name || null,
      data.mother_hometown || null,
      data.mother_date_of_birth ? new Date(data.mother_date_of_birth).toISOString().split('T')[0] : null,
      data.mother_place_of_birth || null,
      data.mother_nationality || null,
      data.mother_occupation || null,
      data.mother_residential_address || null,
      data.mother_business_address || null,
      data.mother_is_deceased || 'no',
      data.mother_date_of_death ? new Date(data.mother_date_of_death).toISOString().split('T')[0] : null,
      data.marital_status || 'single',
      data.marriage_type || null,
      data.marriage_date ? new Date(data.marriage_date).toISOString().split('T')[0] : null,
      data.marriage_place || null,
      data.marriage_license_number || null,
      data.witness_name || null,
      data.witness_address || null,
      data.spouse_full_name || null,
      data.spouse_date_of_birth ? new Date(data.spouse_date_of_birth).toISOString().split('T')[0] : null,
      data.spouse_place_of_birth || null,
      data.spouse_residential_address || null,
      data.spouse_business_address || null,
      data.spouse_occupation || null,
      data.is_former_spouse || 'no',
      data.children_with_current ? JSON.stringify(data.children_with_current) : null,
      data.children_with_former ? JSON.stringify(data.children_with_former) : null,
    ];
    
    if (exists) {
      const sql = `
        UPDATE personal_details SET
          surname = ?, first_name = ?, middle_name = ?, has_previous_name = ?,
          previous_names = ?, reason_for_name_change = ?, date_of_birth = ?,
          place_of_birth = ?, hometown = ?, nationality = ?, previous_nationality = ?,
          id_type = ?, id_number = ?, id_issue_place = ?, id_issue_date = ?, id_expiry_date = ?,
          travel_history = ?, occupation = ?, organizations = ?,
          passport_picture_path = ?, travel_annexure_path = ?,
          father_surname = ?, father_first_name = ?, father_middle_name = ?, father_hometown = ?,
          father_date_of_birth = ?, father_place_of_birth = ?, father_nationality = ?, father_occupation = ?,
          father_residential_address = ?, father_business_address = ?, father_is_deceased = ?, father_date_of_death = ?,
          mother_surname = ?, mother_first_name = ?, mother_middle_name = ?, mother_hometown = ?,
          mother_date_of_birth = ?, mother_place_of_birth = ?, mother_nationality = ?, mother_occupation = ?,
          mother_residential_address = ?, mother_business_address = ?, mother_is_deceased = ?, mother_date_of_death = ?,
          marital_status = ?, marriage_type = ?, marriage_date = ?, marriage_place = ?, marriage_license_number = ?,
          witness_name = ?, witness_address = ?, spouse_full_name = ?, spouse_date_of_birth = ?, spouse_place_of_birth = ?,
          spouse_residential_address = ?, spouse_business_address = ?, spouse_occupation = ?, is_former_spouse = ?,
          children_with_current = ?, children_with_former = ?
        WHERE user_id = ?
      `;
      await pool.execute(sql, [...values, userId]);
      console.log('Update successful');
      res.json({ message: 'Personal details updated successfully' });
    } else {
      const sql = `
        INSERT INTO personal_details SET
          user_id = ?, surname = ?, first_name = ?, middle_name = ?, has_previous_name = ?,
          previous_names = ?, reason_for_name_change = ?, date_of_birth = ?,
          place_of_birth = ?, hometown = ?, nationality = ?, previous_nationality = ?,
          id_type = ?, id_number = ?, id_issue_place = ?, id_issue_date = ?, id_expiry_date = ?,
          travel_history = ?, occupation = ?, organizations = ?,
          passport_picture_path = ?, travel_annexure_path = ?,
          father_surname = ?, father_first_name = ?, father_middle_name = ?, father_hometown = ?,
          father_date_of_birth = ?, father_place_of_birth = ?, father_nationality = ?, father_occupation = ?,
          father_residential_address = ?, father_business_address = ?, father_is_deceased = ?, father_date_of_death = ?,
          mother_surname = ?, mother_first_name = ?, mother_middle_name = ?, mother_hometown = ?,
          mother_date_of_birth = ?, mother_place_of_birth = ?, mother_nationality = ?, mother_occupation = ?,
          mother_residential_address = ?, mother_business_address = ?, mother_is_deceased = ?, mother_date_of_death = ?,
          marital_status = ?, marriage_type = ?, marriage_date = ?, marriage_place = ?, marriage_license_number = ?,
          witness_name = ?, witness_address = ?, spouse_full_name = ?, spouse_date_of_birth = ?, spouse_place_of_birth = ?,
          spouse_residential_address = ?, spouse_business_address = ?, spouse_occupation = ?, is_former_spouse = ?,
          children_with_current = ?, children_with_former = ?
      `;
      await pool.execute(sql, [userId, ...values]);
      console.log('Insert successful');
      res.status(201).json({ message: 'Personal details saved successfully' });
    }
  } catch (error) {
    console.error('Save personal details error:', error);
    res.status(500).json({ message: 'Server error', error: String(error) });
  }
};

export const getPersonalDetails = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    
    console.log('Getting personal details for user:', userId);
    
    const [rows] = await pool.execute(
      'SELECT * FROM personal_details WHERE user_id = ?',
      [userId]
    );
    
    const data = (rows as any[])[0];
    
    if (data) {
      const dateFields = [
        'date_of_birth', 'id_issue_date', 'id_expiry_date',
        'father_date_of_birth', 'father_date_of_death',
        'mother_date_of_birth', 'mother_date_of_death',
        'marriage_date', 'spouse_date_of_birth'
      ];
      
      dateFields.forEach(field => {
        if (data[field]) {
          const date = new Date(data[field]);
          if (!isNaN(date.getTime())) {
            data[field] = date.toISOString().split('T')[0];
          }
        }
      });
      
      if (data.children_with_current && typeof data.children_with_current === 'string') {
        try {
          data.children_with_current = JSON.parse(data.children_with_current);
        } catch (e) {
          data.children_with_current = [];
        }
      } else if (!data.children_with_current) {
        data.children_with_current = [];
      }
      
      if (data.children_with_former && typeof data.children_with_former === 'string') {
        try {
          data.children_with_former = JSON.parse(data.children_with_former);
        } catch (e) {
          data.children_with_former = [];
        }
      } else if (!data.children_with_former) {
        data.children_with_former = [];
      }
    }
    
    res.json({ data: data || null });
  } catch (error) {
    console.error('Get personal details error:', error);
    res.status(500).json({ message: 'Server error', error: String(error) });
  }
};

// ==================== CONTACT INFO ====================
export const saveContactInfo = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ message: 'Not authenticated' });
    const data = req.body;

    const [existing] = await pool.execute('SELECT id FROM contact_info WHERE user_id = ?', [userId]);
    const values = [
      sanitize(data.current_address), sanitize(data.popular_spot), sanitize(data.phone_number),
      sanitize(data.email), sanitize(data.digital_address), sanitize(data.postal_address),
      sanitize(data.previous_address), sanitize(data.hometown_address),
      sanitize(data.employer_name), sanitize(data.employer_address),
      sanitize(data.employer_digital_address), sanitize(data.employer_phone),
      sanitize(data.employer_fax_number), sanitize(data.employer_email), userId
    ];

    if ((existing as any[]).length > 0) {
      await pool.execute(`
        UPDATE contact_info SET current_address=?, popular_spot=?, phone_number=?, email=?,
        digital_address=?, postal_address=?, previous_address=?, hometown_address=?,
        employer_name=?, employer_address=?, employer_digital_address=?, employer_phone=?,
        employer_fax_number=?, employer_email=? WHERE user_id=?
      `, values);
      res.json({ message: 'Contact info updated' });
    } else {
      await pool.execute(`
        INSERT INTO contact_info SET user_id=?, current_address=?, popular_spot=?, phone_number=?,
        email=?, digital_address=?, postal_address=?, previous_address=?, hometown_address=?,
        employer_name=?, employer_address=?, employer_digital_address=?, employer_phone=?,
        employer_fax_number=?, employer_email=?
      `, [userId, ...values.slice(0, -1)]);
      res.status(201).json({ message: 'Contact info saved' });
    }
  } catch (error) {
    console.error('Save contact info error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

export const getContactInfo = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ message: 'Not authenticated' });
    const [rows] = await pool.execute('SELECT * FROM contact_info WHERE user_id = ?', [userId]);
    res.json({ data: (rows as any[])[0] || null });
  } catch (error) {
    console.error('Get contact info error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// ==================== EDUCATION ====================
export const saveEducation = async (req: AuthRequest, res: Response) => {
  let connection;
  
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    
    const files = (req as any).files;
    const data = parseFormData(req);
    
    console.log('Save education - Received data:', JSON.stringify(data, null, 2));
    console.log('Files received:', files?.length || 0);
    
    // Parse education entries
    let secondaryEntries = [];
    let tertiaryEntries = [];
    let informalEntries = [];
    let certificatesMetadata = [];
    
    try {
      secondaryEntries = data.secondary_education ? JSON.parse(data.secondary_education) : [];
      tertiaryEntries = data.tertiary_education ? JSON.parse(data.tertiary_education) : [];
      informalEntries = data.informal_education ? JSON.parse(data.informal_education) : [];
      certificatesMetadata = data.certificates_metadata ? JSON.parse(data.certificates_metadata) : [];
    } catch (parseError) {
      console.error('Error parsing JSON:', parseError);
      return res.status(400).json({ error: 'Invalid JSON data format' });
    }
    
    // Map uploaded files to entries
    const fileMap = new Map();
    if (files && files.length > 0) {
      console.log(`Processing ${files.length} files`);
      
      files.forEach((file: any, index: number) => {
        if (certificatesMetadata[index]) {
          const metadata = certificatesMetadata[index];
          const fileUrl = `/uploads/certificates/${file.filename}`;
          
          fileMap.set(metadata.entryId, {
            certificate_path: fileUrl,
            certificate_name: file.originalname
          });
          
          console.log(`Mapped file ${file.originalname} to entry ${metadata.entryId}`);
        }
      });
    }
    
    // Update entries with certificate paths
    const updateEntriesWithCertificates = (entries: any[]) => {
      return entries.map(entry => {
        const fileInfo = fileMap.get(entry.id);
        if (fileInfo) {
          return {
            ...entry,
            certificate_path: fileInfo.certificate_path,
            certificate_name: fileInfo.certificate_name
          };
        }
        return entry;
      });
    };
    
    const updatedSecondary = updateEntriesWithCertificates(secondaryEntries);
    const updatedTertiary = updateEntriesWithCertificates(tertiaryEntries);
    const updatedInformal = updateEntriesWithCertificates(informalEntries);
    
    // Get database connection
    connection = await pool.getConnection();
    await connection.beginTransaction();
    
    // Clear existing education data
    await connection.query('DELETE FROM secondary_education WHERE user_id = ?', [userId]);
    await connection.query('DELETE FROM tertiary_education WHERE user_id = ?', [userId]);
    await connection.query('DELETE FROM informal_education WHERE user_id = ?', [userId]);
    
    // Insert secondary education
    for (const entry of updatedSecondary) {
      await connection.query(
        `INSERT INTO secondary_education (
          user_id, school_name, school_address, from_date, to_date, 
          qualification, student_id, certificate_name, certificate_path
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          userId,
          entry.institution_name || '',
          entry.address || '',
          convertToDate(entry.from_date),
          convertToDate(entry.to_date),
          entry.qualification || '',
          entry.student_id || '',
          entry.certificate_name || null,
          entry.certificate_path || null
        ]
      );
    }
    
    // Insert tertiary education
    for (const entry of updatedTertiary) {
      await connection.query(
        `INSERT INTO tertiary_education (
          user_id, institution_name, institution_address, from_date, to_date,
          programme, qualification, student_id, study_type, certificate_name, certificate_path
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          userId,
          entry.institution_name || '',
          entry.address || '',
          convertToDate(entry.from_date),
          convertToDate(entry.to_date),
          entry.programme || '',
          entry.qualification || '',
          entry.student_id || '',
          entry.study_type || 'full-time',
          entry.certificate_name || null,
          entry.certificate_path || null
        ]
      );
    }
    
    // Insert informal education
    for (const entry of updatedInformal) {
      await connection.query(
        `INSERT INTO informal_education (
          user_id, trainer_name, trainer_address, skills_acquired, date_acquired, 
          certificate_name, certificate_path
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          userId,
          entry.institution_name || '',
          entry.address || '',
          entry.skills_acquired || '',
          `${entry.from_date || ''} - ${entry.to_date || ''}`,
          entry.certificate_name || null,
          entry.certificate_path || null
        ]
      );
    }
    
    await connection.commit();
    
    console.log(`Education saved successfully for user ${userId}`);
    console.log(`- Secondary: ${updatedSecondary.length} entries`);
    console.log(`- Tertiary: ${updatedTertiary.length} entries`);
    console.log(`- Informal: ${updatedInformal.length} entries`);
    console.log(`- Files uploaded: ${files?.length || 0}`);
    
    res.json({ 
      message: 'Education saved successfully',
      stats: {
        secondary: updatedSecondary.length,
        tertiary: updatedTertiary.length,
        informal: updatedInformal.length,
        files: files?.length || 0
      }
    });
  } catch (error) {
    if (connection) {
      await connection.rollback();
    }
    console.error('Save education error:', error);
    res.status(500).json({ message: 'Server error', error: String(error) });
  } finally {
    if (connection) {
      connection.release();
    }
  }
};

export const getEducation = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    
    console.log('Getting education for user:', userId);
    
    // Get secondary education
    const [secondaryRows] = await pool.execute(
      'SELECT * FROM secondary_education WHERE user_id = ? ORDER BY from_date DESC',
      [userId]
    );
    
    // Get tertiary education
    const [tertiaryRows] = await pool.execute(
      'SELECT * FROM tertiary_education WHERE user_id = ? ORDER BY from_date DESC',
      [userId]
    );
    
    // Get informal education
    const [informalRows] = await pool.execute(
      'SELECT * FROM informal_education WHERE user_id = ? ORDER BY id DESC',
      [userId]
    );
    
    // Map secondary entries
    const secondaryEntries = (secondaryRows as any[]).map(row => ({
      id: row.id.toString(),
      level: 'secondary',
      institution_name: row.school_name,
      address: row.school_address,
      from_date: formatForMonthInput(row.from_date),
      to_date: formatForMonthInput(row.to_date),
      qualification: row.qualification || '',
      student_id: row.student_id || '',
      certificate_name: row.certificate_name || null,
      certificate_path: row.certificate_path || null
    }));
    
    // Map tertiary entries
    const tertiaryEntries = (tertiaryRows as any[]).map(row => ({
      id: row.id.toString(),
      level: 'tertiary',
      institution_name: row.institution_name,
      address: row.institution_address,
      from_date: formatForMonthInput(row.from_date),
      to_date: formatForMonthInput(row.to_date),
      programme: row.programme || '',
      qualification: row.qualification || '',
      student_id: row.student_id || '',
      study_type: row.study_type || 'full-time',
      certificate_name: row.certificate_name || null,
      certificate_path: row.certificate_path || null
    }));
    
    // Map informal entries
    const informalEntries = (informalRows as any[]).map(row => {
      let fromDate = '';
      let toDate = '';
      if (row.date_acquired) {
        const parts = row.date_acquired.split(' - ');
        fromDate = parts[0] || '';
        toDate = parts[1] || '';
      }
      return {
        id: row.id.toString(),
        level: 'informal',
        institution_name: row.trainer_name,
        address: row.trainer_address,
        from_date: fromDate,
        to_date: toDate,
        skills_acquired: row.skills_acquired || '',
        certificate_name: row.certificate_name || null,
        certificate_path: row.certificate_path || null
      };
    });
    
    // Combine all entries
    const allEntries = [...secondaryEntries, ...tertiaryEntries, ...informalEntries];
    
    console.log('Total entries loaded:', allEntries.length);
    
    res.json({ 
      data: {
        education_entries: allEntries,
        secondary_education: secondaryEntries,
        tertiary_education: tertiaryEntries,
        informal_education: informalEntries
      }
    });
  } catch (error) {
    console.error('Get education error:', error);
    res.status(500).json({ message: 'Server error', error: String(error) });
  }
};

// ==================== EMPLOYMENT ====================
// ==================== EMPLOYMENT ====================
// ==================== EMPLOYMENT ====================
export const saveEmployment = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    
    const data = req.body;
    console.log('Save employment - Received data:', JSON.stringify(data, null, 2));
    
    // Get employment_data array from request
    let employmentEntries = [];
    
    if (data.employment_data) {
      employmentEntries = Array.isArray(data.employment_data) ? data.employment_data : [data.employment_data];
    } else if (Array.isArray(data)) {
      employmentEntries = data;
    }
    
    // Delete existing employment entries for this user
    await pool.execute('DELETE FROM employment_history WHERE user_id = ?', [userId]);
    
    // Insert each employment entry
    for (const entry of employmentEntries) {
      const {
        type,
        organization_name,
        business_name,
        address,
        from_date,
        to_date,
        position,
        duties_description,
        reason_for_leaving,
        is_current,
        employee_number,
        nature_of_business,
        service_year,
        trade_skill,
        explanation,
        activities_during_period,
        branch_unit,
        rank_position,
        service_number,
        enlistment_date,
        enlistment_place,
        discharge_date
      } = entry;
      
      await pool.execute(
        `INSERT INTO employment_history (
          user_id, employment_type, organization_name, business_name, address,
          from_date, to_date, position, duties_description, reason_for_leaving,
          is_current, employee_number, nature_of_business, service_year,
          trade_skill, explanation, activities_during_period, branch_unit,
          rank_position, service_number, enlistment_date, enlistment_place,
          discharge_date
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          userId,
          type || null,
          organization_name || null,
          business_name || null,
          address || null,
          from_date || null,
          to_date || null,
          position || null,
          duties_description || null,
          reason_for_leaving || null,
          is_current ? 1 : 0,
          employee_number || null,
          nature_of_business || null,
          service_year || null,
          trade_skill || null,
          explanation || null,
          activities_during_period || null,
          branch_unit || null,
          rank_position || null,
          service_number || null,
          enlistment_date || null,
          enlistment_place || null,
          discharge_date || null
        ]
      );
    }
    
    console.log(`Employment saved for user ${userId}: ${employmentEntries.length} entries`);
    res.json({ 
      message: 'Employment saved successfully',
      count: employmentEntries.length 
    });
    
  } catch (error) {
    console.error('Save employment error:', error);
    res.status(500).json({ message: 'Server error', error: String(error) });
  }
};

export const getEmployment = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    
    console.log('Getting employment for user:', userId);
    
    const [rows] = await pool.execute(
      'SELECT * FROM employment_history WHERE user_id = ? ORDER BY from_date DESC, id DESC',
      [userId]
    );
    
    // Transform the rows into the format expected by the frontend
    const employmentData = (rows as any[]).map(row => ({
      id: row.id.toString(),
      type: row.employment_type,
      organization_name: row.organization_name,
      business_name: row.business_name,
      address: row.address,
      from_date: row.from_date,
      to_date: row.to_date,
      position: row.position,
      duties_description: row.duties_description,
      reason_for_leaving: row.reason_for_leaving,
      is_current: row.is_current === 1,
      employee_number: row.employee_number,
      nature_of_business: row.nature_of_business,
      service_year: row.service_year,
      trade_skill: row.trade_skill,
      explanation: row.explanation,
      activities_during_period: row.activities_during_period,
      branch_unit: row.branch_unit,
      rank_position: row.rank_position,
      service_number: row.service_number,
      enlistment_date: row.enlistment_date,
      enlistment_place: row.enlistment_place,
      discharge_date: row.discharge_date
    }));
    
    console.log(`Employment entries loaded: ${employmentData.length}`);
    
    res.json({ 
      data: {
        employment_data: employmentData
      }
    });
  } catch (error) {
    console.error('Get employment error:', error);
    res.status(500).json({ message: 'Server error', error: String(error) });
  }
};

// ==================== ECONOMIC STATUS ====================
// ==================== ECONOMIC STATUS ====================
export const saveEconomicStatus = async (req: AuthRequest, res: Response) => {
  let connection;
  
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }

    const files = (req as any).files;
    let data = req.body;
    
    console.log('Raw request body:', data);
    console.log('Files received:', files ? Object.keys(files) : 'none');
    
    // Parse data if it's nested in a 'data' field
    if (data.data) {
      try {
        data = JSON.parse(data.data);
        console.log('Parsed data from data.data field:', data);
      } catch (e) {
        console.error('Error parsing data.data:', e);
      }
    } else if (typeof data === 'string') {
      try {
        data = JSON.parse(data);
        console.log('Parsed data from string:', data);
      } catch (e) {
        console.error('Error parsing data string:', e);
      }
    }
    
    // Get file paths and names from uploaded files
    let taxPath = null;
    let taxName = null;
    let propertyPath = null;
    let propertyName = null;
    
    if (files) {
      if (files.tax_clearance && files.tax_clearance[0]) {
        taxPath = `/uploads/tax-clearance/${files.tax_clearance[0].filename}`;
        taxName = files.tax_clearance[0].originalname;
        console.log('Tax clearance saved to:', taxPath);
      }
      if (files.property_tax && files.property_tax[0]) {
        propertyPath = `/uploads/property-tax/${files.property_tax[0].filename}`;
        propertyName = files.property_tax[0].originalname;
        console.log('Property tax saved to:', propertyPath);
      }
    }
    
    // Use existing file names if no new files were uploaded
    if (!taxName && data.tax_certificate_name) {
      taxName = data.tax_certificate_name;
    }
    if (!propertyName && data.property_tax_name) {
      propertyName = data.property_tax_name;
    }
    
    // Use existing file paths if no new files were uploaded
    let finalTaxPath = taxPath;
    let finalPropertyPath = propertyPath;
    
    if (!finalTaxPath && data.tax_clearance_path) {
      finalTaxPath = data.tax_clearance_path;
    }
    if (!finalPropertyPath && data.property_tax_path) {
      finalPropertyPath = data.property_tax_path;
    }
    
    // Parse JSON fields safely
    let taxDetails = [];
    let assets = [];
    
    try {
      if (data.tax_details) {
        taxDetails = typeof data.tax_details === 'string' ? JSON.parse(data.tax_details) : data.tax_details;
      }
    } catch (e) {
      console.error('Error parsing tax_details:', e);
      taxDetails = [];
    }
    
    try {
      if (data.assets) {
        assets = typeof data.assets === 'string' ? JSON.parse(data.assets) : data.assets;
      }
    } catch (e) {
      console.error('Error parsing assets:', e);
      assets = [];
    }
    
    // Get database connection for transaction
    connection = await pool.getConnection();
    await connection.beginTransaction();
    
    // Check if record exists
    const [existing] = await connection.query(
      'SELECT id FROM economic_status WHERE user_id = ?',
      [userId]
    );
    
    const exists = (existing as any[]).length > 0;
    
    // Prepare values - ensure ghana_card_tin is not null
    const ghanaCardTin = data.ghana_card_tin || null;
    if (!ghanaCardTin) {
      throw new Error('Ghana Card/TIN number is required');
    }
    
    const values = [
      ghanaCardTin,                                              // ghana_card_tin
      JSON.stringify(taxDetails),                                // tax_details
      data.owns_assets || 'no',                                  // owns_assets
      JSON.stringify(assets),                                    // assets
      taxName,                                                   // tax_certificate_name
      propertyName,                                              // property_tax_name
      data.cash_on_hand ? parseFloat(data.cash_on_hand) : 0,    // cash_on_hand
      data.current_account ? parseFloat(data.current_account) : 0, // current_account
      data.savings_account ? parseFloat(data.savings_account) : 0, // savings_account
      data.fixed_deposits ? parseFloat(data.fixed_deposits) : 0, // fixed_deposits
      data.loans_to_others ? parseFloat(data.loans_to_others) : 0, // loans_to_others
      data.prepayments ? parseFloat(data.prepayments) : 0,      // prepayments
      data.investment_shares ? parseFloat(data.investment_shares) : 0, // investment_shares
      data.unit_trusts ? parseFloat(data.unit_trusts) : 0,      // unit_trusts
      data.treasury_bills ? parseFloat(data.treasury_bills) : 0, // treasury_bills
      data.other_securities ? parseFloat(data.other_securities) : 0, // other_securities
      data.buildings ? parseFloat(data.buildings) : 0,          // buildings
      data.vehicles ? parseFloat(data.vehicles) : 0,            // vehicles
      data.furniture ? parseFloat(data.furniture) : 0,          // furniture
      data.equipment ? parseFloat(data.equipment) : 0,          // equipment
      data.jewellery ? parseFloat(data.jewellery) : 0,          // jewellery
      data.other_personal_property ? parseFloat(data.other_personal_property) : 0, // other_personal_property
      data.land ? parseFloat(data.land) : 0,                    // land
      data.home_car_insurance ? parseFloat(data.home_car_insurance) : 0, // home_car_insurance
      data.accrued_rent_rates ? parseFloat(data.accrued_rent_rates) : 0, // accrued_rent_rates
      data.accrued_taxes ? parseFloat(data.accrued_taxes) : 0,  // accrued_taxes
      data.other_accruals ? parseFloat(data.other_accruals) : 0, // other_accruals
      data.car_loan ? parseFloat(data.car_loan) : 0,            // car_loan
      data.housing_loan ? parseFloat(data.housing_loan) : 0,    // housing_loan
      data.bank_loans_overdrafts ? parseFloat(data.bank_loans_overdrafts) : 0, // bank_loans_overdrafts
      data.personal_loans ? parseFloat(data.personal_loans) : 0, // personal_loans
      data.other_loans ? parseFloat(data.other_loans) : 0,      // other_loans
    ];
    
    if (exists) {
      // UPDATE existing record
      const sql = `
        UPDATE economic_status SET
          ghana_card_tin = ?,
          tax_details = ?,
          owns_assets = ?,
          assets = ?,
          tax_certificate_name = ?,
          property_tax_name = ?,
          cash_on_hand = ?,
          current_account = ?,
          savings_account = ?,
          fixed_deposits = ?,
          loans_to_others = ?,
          prepayments = ?,
          investment_shares = ?,
          unit_trusts = ?,
          treasury_bills = ?,
          other_securities = ?,
          buildings = ?,
          vehicles = ?,
          furniture = ?,
          equipment = ?,
          jewellery = ?,
          other_personal_property = ?,
          land = ?,
          home_car_insurance = ?,
          accrued_rent_rates = ?,
          accrued_taxes = ?,
          other_accruals = ?,
          car_loan = ?,
          housing_loan = ?,
          bank_loans_overdrafts = ?,
          personal_loans = ?,
          other_loans = ?,
          tax_clearance_path = ?,
          property_tax_path = ?
        WHERE user_id = ?
      `;
      
      const updateValues = [...values, finalTaxPath, finalPropertyPath, userId];
      await connection.query(sql, updateValues);
      console.log('Economic status updated for user:', userId);
      await connection.commit();
      res.json({ message: 'Economic status updated successfully' });
      
    } else {
      // INSERT new record
      const sql = `
        INSERT INTO economic_status (
          user_id, ghana_card_tin, tax_details, owns_assets, assets,
          tax_certificate_name, property_tax_name,
          cash_on_hand, current_account, savings_account, fixed_deposits,
          loans_to_others, prepayments, investment_shares, unit_trusts,
          treasury_bills, other_securities, buildings, vehicles,
          furniture, equipment, jewellery, other_personal_property,
          land, home_car_insurance, accrued_rent_rates, accrued_taxes,
          other_accruals, car_loan, housing_loan, bank_loans_overdrafts,
          personal_loans, other_loans, tax_clearance_path, property_tax_path
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `;
      
      const insertValues = [userId, ...values, finalTaxPath, finalPropertyPath];
      await connection.query(sql, insertValues);
      console.log('Economic status saved for user:', userId);
      await connection.commit();
      res.status(201).json({ message: 'Economic status saved successfully' });
    }
    
  } catch (error) {
    if (connection) {
      await connection.rollback();
    }
    console.error('Save economic status error:', error);
    res.status(500).json({ message: 'Server error', error: String(error) });
  } finally {
    if (connection) {
      connection.release();
    }
  }
};
export const getEconomicStatus = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    
    console.log('Getting economic status for user:', userId);
    
    const [rows] = await pool.execute(
      'SELECT * FROM economic_status WHERE user_id = ?',
      [userId]
    );
    
    const data = (rows as any[])[0];
    
    if (data) {
      // Parse JSON fields
      if (data.tax_details) {
        try {
          data.tax_details = typeof data.tax_details === 'string' 
            ? JSON.parse(data.tax_details) 
            : data.tax_details;
        } catch (e) {
          console.error('Error parsing tax_details:', e);
          data.tax_details = [];
        }
      } else {
        data.tax_details = [];
      }
      
      if (data.assets) {
        try {
          data.assets = typeof data.assets === 'string' 
            ? JSON.parse(data.assets) 
            : data.assets;
        } catch (e) {
          console.error('Error parsing assets:', e);
          data.assets = [];
        }
      } else {
        data.assets = [];
      }
      
      // Ensure numeric values are numbers, not strings
      const numericFields = [
        'cash_on_hand', 'current_account', 'savings_account', 'fixed_deposits',
        'loans_to_others', 'prepayments', 'investment_shares', 'unit_trusts',
        'treasury_bills', 'other_securities', 'buildings', 'vehicles',
        'furniture', 'equipment', 'jewellery', 'other_personal_property',
        'land', 'home_car_insurance', 'accrued_rent_rates', 'accrued_taxes',
        'other_accruals', 'car_loan', 'housing_loan', 'bank_loans_overdrafts',
        'personal_loans', 'other_loans'
      ];
      
      numericFields.forEach(field => {
        if (data[field] !== undefined && data[field] !== null) {
          data[field] = parseFloat(data[field]);
        } else {
          data[field] = 0;
        }
      });
      
      // Log file paths for debugging
      console.log('Tax clearance path:', data.tax_clearance_path);
      console.log('Property tax path:', data.property_tax_path);
      console.log('Tax certificate name:', data.tax_certificate_name);
      console.log('Property tax name:', data.property_tax_name);
    }
    
    res.json({ data: data || null });
  } catch (error) {
    console.error('Get economic status error:', error);
    res.status(500).json({ message: 'Server error', error: String(error) });
  }

};

// ==================== INSURANCE PROFILE ====================
export const saveInsuranceProfile = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    
    let data = req.body;
    
    // Parse data if it's a string or has nested data field
    if (typeof data === 'string') {
      try {
        data = JSON.parse(data);
      } catch (e) {
        console.error('Error parsing data string:', e);
      }
    }
    
    if (data.data) {
      try {
        data = JSON.parse(data.data);
      } catch (e) {
        console.error('Error parsing data.data:', e);
      }
    }
    
    console.log('Save insurance profile - Received data:', JSON.stringify(data, null, 2));
    
    // Check if record exists
    const [existing] = await pool.execute(
      'SELECT id FROM insurance_profile WHERE user_id = ?',
      [userId]
    );
    
    const exists = (existing as any[]).length > 0;
    
    // Prepare values with null handling - convert empty strings to null
    const entityName = data.entity_name || null;
    const entityAddress = data.entity_address || null;
    const entityDigitalAddress = data.entity_digital_address || null;
    const popularSpot = data.popular_spot || null;
    const incorporationDate = data.incorporation_date ? new Date(data.incorporation_date).toISOString().split('T')[0] : null;
    const registrationNumber = data.registration_number || null;
    const bankers = data.bankers ? JSON.stringify(data.bankers) : '[]';
    const auditors = data.auditors ? JSON.stringify(data.auditors) : '[]';
    const directors = data.directors ? JSON.stringify(data.directors) : '[]';
    // Convert empty string to null
    const reasonForEstablishing = data.reason_for_establishing && data.reason_for_establishing.trim() !== '' 
      ? data.reason_for_establishing 
      : null;
    
    if (exists) {
      // Update existing record
      await pool.execute(
        `UPDATE insurance_profile SET
          entity_name = ?,
          entity_address = ?,
          entity_digital_address = ?,
          popular_spot = ?,
          incorporation_date = ?,
          registration_number = ?,
          bankers = ?,
          auditors = ?,
          directors = ?,
          reason_for_establishing = ?
        WHERE user_id = ?`,
        [
          entityName,
          entityAddress,
          entityDigitalAddress,
          popularSpot,
          incorporationDate,
          registrationNumber,
          bankers,
          auditors,
          directors,
          reasonForEstablishing,
          userId
        ]
      );
      console.log('Insurance profile updated for user:', userId);
      res.json({ message: 'Insurance profile updated successfully' });
    } else {
      // Insert new record
      await pool.execute(
        `INSERT INTO insurance_profile (
          user_id, entity_name, entity_address, entity_digital_address, popular_spot,
          incorporation_date, registration_number, bankers, auditors,
          directors, reason_for_establishing
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          userId,
          entityName,
          entityAddress,
          entityDigitalAddress,
          popularSpot,
          incorporationDate,
          registrationNumber,
          bankers,
          auditors,
          directors,
          reasonForEstablishing
        ]
      );
      console.log('Insurance profile saved for user:', userId);
      res.status(201).json({ message: 'Insurance profile saved successfully' });
    }
  } catch (error) {
    console.error('Save insurance profile error:', error);
    res.status(500).json({ message: 'Server error', error: String(error) });
  }
};

export const getInsuranceProfile = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    
    console.log('Getting insurance profile for user:', userId);
    
    const [rows] = await pool.execute(
      'SELECT * FROM insurance_profile WHERE user_id = ?',
      [userId]
    );
    
    const data = (rows as any[])[0];
    
    if (data) {
      // Parse JSON fields safely
      if (data.bankers) {
        try {
          data.bankers = typeof data.bankers === 'string' ? JSON.parse(data.bankers) : data.bankers;
        } catch (e) {
          console.error('Error parsing bankers:', e);
          data.bankers = [];
        }
      } else {
        data.bankers = [];
      }
      
      if (data.auditors) {
        try {
          data.auditors = typeof data.auditors === 'string' ? JSON.parse(data.auditors) : data.auditors;
        } catch (e) {
          console.error('Error parsing auditors:', e);
          data.auditors = [];
        }
      } else {
        data.auditors = [];
      }
      
      if (data.directors) {
        try {
          data.directors = typeof data.directors === 'string' ? JSON.parse(data.directors) : data.directors;
        } catch (e) {
          console.error('Error parsing directors:', e);
          data.directors = [];
        }
      } else {
        data.directors = [];
      }
      
      // Format date if exists
      if (data.incorporation_date) {
        const date = new Date(data.incorporation_date);
        if (!isNaN(date.getTime())) {
          data.incorporation_date = date.toISOString().split('T')[0];
        }
      }
    }
    
    res.json({ data: data || null });
  } catch (error) {
    console.error('Get insurance profile error:', error);
    res.status(500).json({ message: 'Server error', error: String(error) });
  }
};

// ==================== COMPLIANCE GOVERNANCE ====================
export const saveComplianceGovernance = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    
    let data = req.body;
    
    // Parse data if it's a string or has nested data field
    if (typeof data === 'string') {
      try {
        data = JSON.parse(data);
      } catch (e) {
        console.error('Error parsing data string:', e);
      }
    }
    
    if (data.data) {
      try {
        data = JSON.parse(data.data);
      } catch (e) {
        console.error('Error parsing data.data:', e);
      }
    }
    
    console.log('Save compliance governance - Received data:', JSON.stringify(data, null, 2));
    
    // Helper function to convert boolean to 'yes'/'no'
    const toYesNo = (value: any): string => {
      if (value === true || value === 'yes' || value === 1) return 'yes';
      return 'no';
    };
    
    // Check if record exists
    const [existing] = await pool.execute(
      'SELECT id FROM compliance_governance WHERE user_id = ?',
      [userId]
    );
    
    const exists = (existing as any[]).length > 0;
    
    // Prepare main fields
    const relationshipIntended = data.relationship_intended || null;
    const capacities = data.capacities ? JSON.stringify(data.capacities) : '[]';
    const currentRelationships = data.current_relationships ? JSON.stringify(data.current_relationships) : '[]';
    const relationshipType = data.relationship_type || null;
    const previousRelationships = data.previous_relationships ? JSON.stringify(data.previous_relationships) : '[]';
    const licenseApplicationStatus = data.license_application_status || null;
    const licenseApplicationReason = data.license_application_reason || null;
    const sharesNumber = data.shares_number || null;
    const sharesValue = data.shares_value || null;
    const sharesClass = data.shares_class || null;
    const beneficialNumber = data.beneficial_number || null;
    const beneficialValue = data.beneficial_value || null;
    const beneficialClass = data.beneficial_class || null;
    const trusteeNominee = data.trustee_nominee || null;
    const trusteeNomineeDetails = data.trustee_nominee_details || null;
    const sharesCharged = data.shares_charged || null;
    const sharesChargedDetails = data.shares_charged_details || null;
    const control = data.control || null;
    const controlDetails = data.control_details || null;
    const litigation = data.litigation || null;
    const litigationDetails = data.litigation_details || null;
    
    // Convert conduct fields to 'yes'/'no'
    const conductCensured = toYesNo(data.conduct_censured);
    const conductCensuredDetails = data.conduct_censured_details || null;
    const conductDisciplined = toYesNo(data.conduct_disciplined);
    const conductDisciplinedDetails = data.conduct_disciplined_details || null;
    const conductWarned = toYesNo(data.conduct_warned);
    const conductWarnedDetails = data.conduct_warned_details || null;
    const conductPubliclyCriticised = toYesNo(data.conduct_publicly_criticised);
    const conductPubliclyCriticisedDetails = data.conduct_publicly_criticised_details || null;
    const conductCourtInvestigation = toYesNo(data.conduct_court_investigation);
    const conductCourtInvestigationDetails = data.conduct_court_investigation_details || null;
    const conductRegulatoryInvestigation = toYesNo(data.conduct_regulatory_investigation);
    const conductRegulatoryInvestigationDetails = data.conduct_regulatory_investigation_details || null;
    const conductProfessionalInvestigation = toYesNo(data.conduct_professional_investigation);
    const conductProfessionalInvestigationDetails = data.conduct_professional_investigation_details || null;
    const conductCodeOfEthics = toYesNo(data.conduct_code_of_ethics);
    const conductCodeOfEthicsDetails = data.conduct_code_of_ethics_details || null;
    
    // Convert financial fields to 'yes'/'no'
    const financialOwePerson = toYesNo(data.financial_owe_person);
    const financialOwePersonDetails = data.financial_owe_person_details || null;
    const financialJudgmentDebtor = toYesNo(data.financial_judgment_debtor);
    const financialJudgmentDebtorDetails = data.financial_judgment_debtor_details || null;
    const financialArrangingCreditors = toYesNo(data.financial_arranging_creditors);
    const financialArrangingCreditorsDetails = data.financial_arranging_creditors_details || null;
    
    // Convert insolvency fields to 'yes'/'no'
    const insolvencyDeclaredInsolvent = toYesNo(data.insolvency_declared_insolvent);
    const insolvencyDeclaredInsolventDetails = data.insolvency_declared_insolvent_details || null;
    const insolvencyBankrupt = toYesNo(data.insolvency_bankrupt);
    const insolvencyBankruptDetails = data.insolvency_bankrupt_details || null;
    const insolvencyWoundUp = toYesNo(data.insolvency_wound_up);
    const insolvencyWoundUpDetails = data.insolvency_wound_up_details || null;
    
    // Convert misconduct fields to 'yes'/'no'
    const misconductSanctioned = toYesNo(data.misconduct_sanctioned);
    const misconductSanctionedDetails = data.misconduct_sanctioned_details || null;
    const misconductFraudMalfeasance = toYesNo(data.misconduct_fraud_malfeasance);
    const misconductFraudMalfeasanceDetails = data.misconduct_fraud_malfeasance_details || null;
    
    if (exists) {
      // Update existing record
      const sql = `
        UPDATE compliance_governance SET
          relationship_intended = ?,
          capacities = ?,
          current_relationships = ?,
          relationship_type = ?,
          previous_relationships = ?,
          license_application_status = ?,
          license_application_reason = ?,
          shares_number = ?,
          shares_value = ?,
          shares_class = ?,
          beneficial_number = ?,
          beneficial_value = ?,
          beneficial_class = ?,
          trustee_nominee = ?,
          trustee_nominee_details = ?,
          shares_charged = ?,
          shares_charged_details = ?,
          control = ?,
          control_details = ?,
          litigation = ?,
          litigation_details = ?,
          conduct_censured = ?,
          conduct_censured_details = ?,
          conduct_disciplined = ?,
          conduct_disciplined_details = ?,
          conduct_warned = ?,
          conduct_warned_details = ?,
          conduct_publicly_criticised = ?,
          conduct_publicly_criticised_details = ?,
          conduct_court_investigation = ?,
          conduct_court_investigation_details = ?,
          conduct_regulatory_investigation = ?,
          conduct_regulatory_investigation_details = ?,
          conduct_professional_investigation = ?,
          conduct_professional_investigation_details = ?,
          conduct_code_of_ethics = ?,
          conduct_code_of_ethics_details = ?,
          financial_owe_person = ?,
          financial_owe_person_details = ?,
          financial_judgment_debtor = ?,
          financial_judgment_debtor_details = ?,
          financial_arranging_creditors = ?,
          financial_arranging_creditors_details = ?,
          insolvency_declared_insolvent = ?,
          insolvency_declared_insolvent_details = ?,
          insolvency_bankrupt = ?,
          insolvency_bankrupt_details = ?,
          insolvency_wound_up = ?,
          insolvency_wound_up_details = ?,
          misconduct_sanctioned = ?,
          misconduct_sanctioned_details = ?,
          misconduct_fraud_malfeasance = ?,
          misconduct_fraud_malfeasance_details = ?
        WHERE user_id = ?
      `;
      
      const updateValues = [
        relationshipIntended,
        capacities,
        currentRelationships,
        relationshipType,
        previousRelationships,
        licenseApplicationStatus,
        licenseApplicationReason,
        sharesNumber,
        sharesValue,
        sharesClass,
        beneficialNumber,
        beneficialValue,
        beneficialClass,
        trusteeNominee,
        trusteeNomineeDetails,
        sharesCharged,
        sharesChargedDetails,
        control,
        controlDetails,
        litigation,
        litigationDetails,
        conductCensured,
        conductCensuredDetails,
        conductDisciplined,
        conductDisciplinedDetails,
        conductWarned,
        conductWarnedDetails,
        conductPubliclyCriticised,
        conductPubliclyCriticisedDetails,
        conductCourtInvestigation,
        conductCourtInvestigationDetails,
        conductRegulatoryInvestigation,
        conductRegulatoryInvestigationDetails,
        conductProfessionalInvestigation,
        conductProfessionalInvestigationDetails,
        conductCodeOfEthics,
        conductCodeOfEthicsDetails,
        financialOwePerson,
        financialOwePersonDetails,
        financialJudgmentDebtor,
        financialJudgmentDebtorDetails,
        financialArrangingCreditors,
        financialArrangingCreditorsDetails,
        insolvencyDeclaredInsolvent,
        insolvencyDeclaredInsolventDetails,
        insolvencyBankrupt,
        insolvencyBankruptDetails,
        insolvencyWoundUp,
        insolvencyWoundUpDetails,
        misconductSanctioned,
        misconductSanctionedDetails,
        misconductFraudMalfeasance,
        misconductFraudMalfeasanceDetails,
        userId
      ];
      
      await pool.execute(sql, updateValues);
      console.log('Compliance governance updated for user:', userId);
      res.json({ message: 'Compliance governance updated successfully' });
      
    } else {
      // Insert new record
      const sql = `
        INSERT INTO compliance_governance (
          user_id, relationship_intended, capacities, current_relationships, relationship_type,
          previous_relationships, license_application_status, license_application_reason,
          shares_number, shares_value, shares_class, beneficial_number, beneficial_value, beneficial_class,
          trustee_nominee, trustee_nominee_details, shares_charged, shares_charged_details,
          control, control_details, litigation, litigation_details,
          conduct_censured, conduct_censured_details, conduct_disciplined, conduct_disciplined_details,
          conduct_warned, conduct_warned_details, conduct_publicly_criticised, conduct_publicly_criticised_details,
          conduct_court_investigation, conduct_court_investigation_details, conduct_regulatory_investigation,
          conduct_regulatory_investigation_details, conduct_professional_investigation,
          conduct_professional_investigation_details, conduct_code_of_ethics, conduct_code_of_ethics_details,
          financial_owe_person, financial_owe_person_details, financial_judgment_debtor,
          financial_judgment_debtor_details, financial_arranging_creditors, financial_arranging_creditors_details,
          insolvency_declared_insolvent, insolvency_declared_insolvent_details, insolvency_bankrupt,
          insolvency_bankrupt_details, insolvency_wound_up, insolvency_wound_up_details,
          misconduct_sanctioned, misconduct_sanctioned_details, misconduct_fraud_malfeasance,
          misconduct_fraud_malfeasance_details
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `;
      
      const insertValues = [
        userId,
        relationshipIntended,
        capacities,
        currentRelationships,
        relationshipType,
        previousRelationships,
        licenseApplicationStatus,
        licenseApplicationReason,
        sharesNumber,
        sharesValue,
        sharesClass,
        beneficialNumber,
        beneficialValue,
        beneficialClass,
        trusteeNominee,
        trusteeNomineeDetails,
        sharesCharged,
        sharesChargedDetails,
        control,
        controlDetails,
        litigation,
        litigationDetails,
        conductCensured,
        conductCensuredDetails,
        conductDisciplined,
        conductDisciplinedDetails,
        conductWarned,
        conductWarnedDetails,
        conductPubliclyCriticised,
        conductPubliclyCriticisedDetails,
        conductCourtInvestigation,
        conductCourtInvestigationDetails,
        conductRegulatoryInvestigation,
        conductRegulatoryInvestigationDetails,
        conductProfessionalInvestigation,
        conductProfessionalInvestigationDetails,
        conductCodeOfEthics,
        conductCodeOfEthicsDetails,
        financialOwePerson,
        financialOwePersonDetails,
        financialJudgmentDebtor,
        financialJudgmentDebtorDetails,
        financialArrangingCreditors,
        financialArrangingCreditorsDetails,
        insolvencyDeclaredInsolvent,
        insolvencyDeclaredInsolventDetails,
        insolvencyBankrupt,
        insolvencyBankruptDetails,
        insolvencyWoundUp,
        insolvencyWoundUpDetails,
        misconductSanctioned,
        misconductSanctionedDetails,
        misconductFraudMalfeasance,
        misconductFraudMalfeasanceDetails
      ];
      
      await pool.execute(sql, insertValues);
      console.log('Compliance governance saved for user:', userId);
      res.status(201).json({ message: 'Compliance governance saved successfully' });
    }
  } catch (error) {
    console.error('Save compliance governance error:', error);
    res.status(500).json({ message: 'Server error', error: String(error) });
  }
};




export const getComplianceGovernance = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    
    console.log('Getting compliance governance for user:', userId);
    
    const [rows] = await pool.execute(
      'SELECT * FROM compliance_governance WHERE user_id = ?',
      [userId]
    );
    
    const data = (rows as any[])[0];
    
    if (data) {
      // Parse JSON fields
      if (data.capacities) {
        try {
          data.capacities = typeof data.capacities === 'string' ? JSON.parse(data.capacities) : data.capacities;
        } catch (e) {
          data.capacities = [];
        }
      } else {
        data.capacities = [];
      }
      
      if (data.current_relationships) {
        try {
          data.current_relationships = typeof data.current_relationships === 'string' ? JSON.parse(data.current_relationships) : data.current_relationships;
        } catch (e) {
          data.current_relationships = [];
        }
      } else {
        data.current_relationships = [];
      }
      
      if (data.previous_relationships) {
        try {
          data.previous_relationships = typeof data.previous_relationships === 'string' ? JSON.parse(data.previous_relationships) : data.previous_relationships;
        } catch (e) {
          data.previous_relationships = [];
        }
      } else {
        data.previous_relationships = [];
      }
      
      // Convert ENUM 'yes'/'no' to boolean for ALL fields
      // Conduct fields
      data.conduct_censured = data.conduct_censured === 'yes';
      data.conduct_disciplined = data.conduct_disciplined === 'yes';
      data.conduct_warned = data.conduct_warned === 'yes';
      data.conduct_publicly_criticised = data.conduct_publicly_criticised === 'yes';
      data.conduct_court_investigation = data.conduct_court_investigation === 'yes';
      data.conduct_regulatory_investigation = data.conduct_regulatory_investigation === 'yes';
      data.conduct_professional_investigation = data.conduct_professional_investigation === 'yes';
      data.conduct_code_of_ethics = data.conduct_code_of_ethics === 'yes';
      
      // Financial fields
      data.financial_owe_person = data.financial_owe_person === 'yes';
      data.financial_judgment_debtor = data.financial_judgment_debtor === 'yes';
      data.financial_arranging_creditors = data.financial_arranging_creditors === 'yes';
      
      // Insolvency fields
      data.insolvency_declared_insolvent = data.insolvency_declared_insolvent === 'yes';
      data.insolvency_bankrupt = data.insolvency_bankrupt === 'yes';
      data.insolvency_wound_up = data.insolvency_wound_up === 'yes';
      
      // Misconduct fields
      data.misconduct_sanctioned = data.misconduct_sanctioned === 'yes';
      data.misconduct_fraud_malfeasance = data.misconduct_fraud_malfeasance === 'yes';
      
      // Also convert any other yes/no fields
      if (data.trustee_nominee !== undefined) {
        data.trustee_nominee = data.trustee_nominee === 'yes' ? 'yes' : 'no';
      }
      if (data.shares_charged !== undefined) {
        data.shares_charged = data.shares_charged === 'yes' ? 'yes' : 'no';
      }
      if (data.control !== undefined) {
        data.control = data.control === 'yes' ? 'yes' : 'no';
      }
      if (data.litigation !== undefined) {
        data.litigation = data.litigation === 'yes' ? 'yes' : 'no';
      }
    }
    
    res.json({ data: data || null });
  } catch (error) {
    console.error('Get compliance governance error:', error);
    res.status(500).json({ message: 'Server error', error: String(error) });
  }
};

// ==================== POLICE REPORT ====================
export const savePoliceReport = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }

    let data: any = {};
    
    console.log('=== POLICE REPORT SAVE DEBUG ===');
    console.log('Request file:', (req as any).file);
    console.log('Request body:', req.body);
    
    // Get uploaded file
    const uploadedFile = (req as any).file;
    
    // Parse data from request body
    if (req.body.data) {
      try {
        data = JSON.parse(req.body.data);
        console.log('Parsed data from req.body.data:', data);
      } catch (e) {
        console.error('Error parsing req.body.data:', e);
      }
    } else {
      data = req.body;
    }
    
    // Get file path and name if uploaded
    let reportPath = null;
    let reportName = null;
    
    if (uploadedFile) {
      reportPath = `/uploads/police-reports/${uploadedFile.filename}`;
      reportName = uploadedFile.originalname;
      console.log('Police report file saved to:', reportPath);
      console.log('Original filename:', reportName);
    } else {
      console.log('No police report file uploaded');
      // Use existing file info if available
      if (data.police_report_path) {
        reportPath = data.police_report_path;
      }
      if (data.police_report_name) {
        reportName = data.police_report_name;
      }
    }
    
    // Check if record exists
    const [existing] = await pool.execute(
      'SELECT id FROM police_report WHERE user_id = ?',
      [userId]
    );
    
    const exists = (existing as any[]).length > 0;
    
    // Prepare values
    const applicantFullName = data.applicant_full_name || null;
    const positionToBeHeld = data.position_to_be_held || null;
    const reportDate = data.report_date ? new Date(data.report_date).toISOString().split('T')[0] : null;
    const appliedToCid = data.applied_to_cid || null;
    const applicationDate = data.application_date ? new Date(data.application_date).toISOString().split('T')[0] : null;
    const applicationReference = data.application_reference || null;
    
    console.log('Saving values:', {
      applicantFullName,
      positionToBeHeld,
      reportDate,
      appliedToCid,
      applicationDate,
      applicationReference,
      reportPath,
      reportName
    });
    
    if (exists) {
      // Update existing record
      await pool.execute(
        `UPDATE police_report SET
          applicant_full_name = ?,
          position_to_be_held = ?,
          report_date = ?,
          applied_to_cid = ?,
          application_date = ?,
          application_reference = ?,
          police_report_path = ?,
          police_report_name = ?
        WHERE user_id = ?`,
        [
          applicantFullName,
          positionToBeHeld,
          reportDate,
          appliedToCid,
          applicationDate,
          applicationReference,
          reportPath,
          reportName,
          userId
        ]
      );
      console.log('Police report updated for user:', userId);
    } else {
      // Insert new record
      await pool.execute(
        `INSERT INTO police_report (
          user_id, applicant_full_name, position_to_be_held, report_date,
          applied_to_cid, application_date, application_reference, 
          police_report_path, police_report_name
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          userId,
          applicantFullName,
          positionToBeHeld,
          reportDate,
          appliedToCid,
          applicationDate,
          applicationReference,
          reportPath,
          reportName
        ]
      );
      console.log('Police report saved for user:', userId);
    }
    
    res.json({ 
      message: 'Police report saved successfully',
      data: {
        applicant_full_name: applicantFullName,
        police_report_path: reportPath,
        police_report_name: reportName
      }
    });
  } catch (error) {
    console.error('Save police report error:', error);
    res.status(500).json({ message: 'Server error', error: String(error) });
  }
};

export const getPoliceReport = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    
    console.log('Getting police report for user:', userId);
    
    const [rows] = await pool.execute(
      'SELECT * FROM police_report WHERE user_id = ?',
      [userId]
    );
    
    const data = (rows as any[])[0];
    
    if (data) {
      // Format dates for frontend
      if (data.report_date) {
        const date = new Date(data.report_date);
        if (!isNaN(date.getTime())) {
          data.report_date = date.toISOString().split('T')[0];
        }
      }
      if (data.application_date) {
        const date = new Date(data.application_date);
        if (!isNaN(date.getTime())) {
          data.application_date = date.toISOString().split('T')[0];
        }
      }
      
      // Log for debugging
      console.log('Police report data loaded:', {
        applicant_full_name: data.applicant_full_name,
        police_report_path: data.police_report_path,
        police_report_name: data.police_report_name
      });
    }
    
    res.json({ data: data || null });
  } catch (error) {
    console.error('Get police report error:', error);
    res.status(500).json({ message: 'Server error', error: String(error) });
  }
};


// ==================== DECLARATION ====================
export const saveDeclaration = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    
    let data = req.body;
    
    // Parse data if it's a string or has nested data field
    if (typeof data === 'string') {
      try {
        data = JSON.parse(data);
      } catch (e) {
        console.error('Error parsing data string:', e);
      }
    }
    
    if (data.data) {
      try {
        data = JSON.parse(data.data);
      } catch (e) {
        console.error('Error parsing data.data:', e);
      }
    }
    
    console.log('Save declaration - Received data:', JSON.stringify(data, null, 2));
    
    // Check if record exists
    const [existing] = await pool.execute(
      'SELECT id FROM declaration WHERE user_id = ?',
      [userId]
    );
    
    const exists = (existing as any[]).length > 0;
    
    // Prepare values
    const applicantFullName = data.applicant_full_name || null;
    const applicantDate = data.applicant_date ? new Date(data.applicant_date).toISOString().split('T')[0] : null;
    const auditorRequired = data.auditor_required || null;
    const auditorName = data.auditor_name || null;
    const auditorDate = data.auditor_date ? new Date(data.auditor_date).toISOString().split('T')[0] : null;
    const auditorIdentificationNumber = data.auditor_identification_number || null;
    const auditorSignature = data.auditor_signature || null;
    
    if (exists) {
      // Update existing record
      await pool.execute(
        `UPDATE declaration SET
          applicant_full_name = ?,
          applicant_date = ?,
          auditor_required = ?,
          auditor_name = ?,
          auditor_date = ?,
          auditor_identification_number = ?,
          auditor_signature = ?
        WHERE user_id = ?`,
        [
          applicantFullName,
          applicantDate,
          auditorRequired,
          auditorName,
          auditorDate,
          auditorIdentificationNumber,
          auditorSignature,
          userId
        ]
      );
      console.log('Declaration updated for user:', userId);
    } else {
      // Insert new record
      await pool.execute(
        `INSERT INTO declaration (
          user_id, applicant_full_name, applicant_date, auditor_required,
          auditor_name, auditor_date, auditor_identification_number, auditor_signature
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          userId,
          applicantFullName,
          applicantDate,
          auditorRequired,
          auditorName,
          auditorDate,
          auditorIdentificationNumber,
          auditorSignature
        ]
      );
      console.log('Declaration saved for user:', userId);
    }
    
    // Check if this is a submission (declaration_confirmed = yes)
    const isSubmission = data.declaration_confirmed === 'yes' || data.submitted === true;
    
    if (isSubmission) {
      // Get user email and details
      const [userRows] = await pool.execute(
        'SELECT email, full_name FROM users WHERE id = ?',
        [userId]
      );
      const user = (userRows as any[])[0];
      
      if (user && user.email) {
        const details = {
          reference: `NIC-${userId}-${Date.now().toString(36).toUpperCase()}`,
          date: new Date().toLocaleDateString(),
        };
        
        // Send submission confirmation email
        sendStatusUpdateEmail(
          user.email,
          user.full_name || 'Applicant',
          'submitted',
          details
        ).then(result => {
          if (result.success) {
            console.log(`✅ Submission confirmation email sent to ${user.email}`);
          } else {
            console.error(`❌ Failed to send submission email to ${user.email}:`, result.error);
          }
        }).catch(err => {
          console.error(`❌ Email error for ${user.email}:`, err);
        });
        
        // ========== CREATE NOTIFICATIONS FOR SUBMISSION ==========
        
        // 1. Notify all admin users about the new submission
        const [admins] = await pool.execute(
          'SELECT id FROM users WHERE role = "admin"'
        );
        
        for (const admin of admins as any[]) {
          await createNotification(
            admin.id,
            'New Application Submitted',
            `${user.full_name || 'A user'} has submitted a new insurance application for review`,
            'info',
            '/admin/applications',
            { userId: userId, userName: user.full_name }
          );
        }
        
        // 2. Notify the user that their application was submitted successfully
        await createNotification(
          userId,
          'Application Submitted',
          'Your application has been successfully submitted and is now under review by the National Insurance Commission',
          'success',
          '/submission',
          { applicationId: userId }
        );
        
        console.log(`✅ Notifications created for user ${userId} submission`);
      }
    }
    
    res.json({ message: 'Declaration saved successfully' });
  } catch (error) {
    console.error('Save declaration error:', error);
    res.status(500).json({ message: 'Server error', error: String(error) });
  }
};
export const getDeclaration = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    
    console.log('Getting declaration for user:', userId);
    
    const [rows] = await pool.execute(
      'SELECT * FROM declaration WHERE user_id = ?',
      [userId]
    );
    
    const data = (rows as any[])[0];
    
    if (data) {
      // Format dates for frontend
      if (data.applicant_date) {
        const date = new Date(data.applicant_date);
        if (!isNaN(date.getTime())) {
          data.applicant_date = date.toISOString().split('T')[0];
        }
      }
      if (data.auditor_date) {
        const date = new Date(data.auditor_date);
        if (!isNaN(date.getTime())) {
          data.auditor_date = date.toISOString().split('T')[0];
        }
      }
    }
    
    res.json({ data: data || null });
  } catch (error) {
    console.error('Get declaration error:', error);
    res.status(500).json({ message: 'Server error', error: String(error) });
  }
};


// ==================== APPLICATION STATUS ====================
export const getApplicationStatus = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    
    const [rows] = await pool.execute(
      'SELECT * FROM application_status WHERE user_id = ?',
      [userId]
    );
    
    let status = 'draft';
    let message = '';
    
    if ((rows as any[]).length > 0) {
      const data = (rows as any[])[0];
      status = data.status;
      
      switch (status) {
        case 'submitted':
          message = `Submitted on ${new Date(data.submitted_at).toLocaleDateString()}`;
          break;
        case 'under_review':
          message = 'Under review by National Insurance Commission officials';
          break;
        case 'approved':
          message = `Approved on ${new Date(data.approved_at).toLocaleDateString()}`;
          break;
        case 'rejected':
          message = data.rejection_reason || 'Application was rejected';
          break;
        case 'pending':
          message = 'Additional information required';
          break;
        default:
          message = 'Complete all sections to submit your application';
      }
    } else {
      message = 'Complete all 9 sections to submit your application';
    }
    
    res.json({ status, message });
  } catch (error) {
    console.error('Get application status error:', error);
    res.status(500).json({ message: 'Server error', status: 'error' });
  }
};





// ==================== ADMIN DASHBOARD ====================
// Get dashboard statistics
// ==================== ADMIN DASHBOARD STATS ====================

export const getAdminStats = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    
    // Check if user is admin
    const [userRows] = await pool.execute(
      'SELECT role FROM users WHERE id = ?',
      [userId]
    );
    const user = (userRows as any[])[0];
    
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }
    
    // Try to get from cache
    const cacheKey = 'admin_stats';
    const cachedStats = statsCache.get(cacheKey);
    
    if (cachedStats) {
      console.log('📊 Returning cached admin stats');
      return res.json(cachedStats);
    }
    
    console.log('🔄 Calculating fresh admin stats...');
    
    // Run queries in parallel for better performance
    const [
      totalApplicationsResult,
      statusResult,
      activeUsers,
      completionRate,
      averageProcessingDays
    ] = await Promise.all([
      pool.execute('SELECT COUNT(*) as total FROM users WHERE role = "user" OR role IS NULL'),
      pool.execute(`
        SELECT 
          COUNT(CASE WHEN status = 'submitted' THEN 1 END) as submitted,
          COUNT(CASE WHEN status = 'under_review' THEN 1 END) as under_review,
          COUNT(CASE WHEN status = 'approved' THEN 1 END) as approved,
          COUNT(CASE WHEN status = 'rejected' THEN 1 END) as rejected,
          COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending
        FROM application_status
      `),
      getActiveUsersCount(),
      getCompletionRateFromView(), // Using optimized view-based version
      getAverageProcessingTime()
    ]);
    
    const totalApplications = (totalApplicationsResult[0] as any[])[0].total;
    const stats = (statusResult[0] as any[])[0];
    
    const responseData = {
      totalApplications,
      submitted: stats.submitted || 0,
      underReview: stats.under_review || 0,
      approved: stats.approved || 0,
      rejected: stats.rejected || 0,
      pending: stats.pending || 0,
      activeUsers,
      completionRate,
      averageProcessingDays
    };
    
    // Cache for 5 minutes
    statsCache.set(cacheKey, responseData);
    
    console.log('✅ Admin stats calculated and cached');
    res.json(responseData);
    
  } catch (error) {
    console.error('Get admin stats error:', error);
    res.status(500).json({ message: 'Server error', error: String(error) });
  }
};

// Get all applications (for admin)
// Get all applications (for admin)
export const getAdminApplications = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    console.log('=== getAdminApplications called ===');
    console.log('Admin user ID:', userId);
    
    if (!userId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    
    // Check if user is admin
    const [userRows] = await pool.execute(
      'SELECT role FROM users WHERE id = ?',
      [userId]
    );
    const user = (userRows as any[])[0];
    
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }
    
    // Get all users with their application status
    const [applications] = await pool.execute(`
      SELECT 
        u.id as user_id,
        u.email,
        u.full_name,
        COALESCE(a.status, 'draft') as status,
        a.submitted_at,
        a.updated_at,
        pd.surname,
        pd.first_name
      FROM users u
      LEFT JOIN application_status a ON u.id = a.user_id
      LEFT JOIN personal_details pd ON u.id = pd.user_id
      WHERE u.role = 'user' OR u.role IS NULL
      ORDER BY a.submitted_at DESC, u.created_at DESC
    `);
    
    console.log('Applications found:', (applications as any[]).length);
    
    res.json({ applications: applications || [] });
  } catch (error) {
    console.error('Get admin applications error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get single application details (for admin review)
export const getAdminApplicationDetails = async (req: AuthRequest, res: Response) => {
  try {
    const adminId = req.user?.id;
    const { userId } = req.params;
    
    if (!adminId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    
    // Check if user is admin
    const [userRows] = await pool.execute(
      'SELECT role FROM users WHERE id = ?',
      [adminId]
    );
    const admin = (userRows as any[])[0];
    
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }
    
    if (!userId) {
      return res.status(400).json({ message: 'User ID is required' });
    }
    
    // Get user basic info
    const [userInfo] = await pool.execute(
      'SELECT id, email, full_name, created_at FROM users WHERE id = ?',
      [userId]
    );
    const user = (userInfo as any[])[0];
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    // Get personal details
    const [personalDetails] = await pool.execute(
      'SELECT * FROM personal_details WHERE user_id = ?',
      [userId]
    );
    
    // Get contact info
    const [contactInfo] = await pool.execute(
      'SELECT * FROM contact_info WHERE user_id = ?',
      [userId]
    );
    
    // Get education
    const [secondaryEducation] = await pool.execute(
      'SELECT * FROM secondary_education WHERE user_id = ? ORDER BY from_date DESC',
      [userId]
    );
    const [tertiaryEducation] = await pool.execute(
      'SELECT * FROM tertiary_education WHERE user_id = ? ORDER BY from_date DESC',
      [userId]
    );
    const [informalEducation] = await pool.execute(
      'SELECT * FROM informal_education WHERE user_id = ? ORDER BY id DESC',
      [userId]
    );
    
    // Get employment
    const [employment] = await pool.execute(
      'SELECT * FROM employment_history WHERE user_id = ? ORDER BY from_date DESC',
      [userId]
    );
    
    // Get economic status
    const [economicStatus] = await pool.execute(
      'SELECT * FROM economic_status WHERE user_id = ?',
      [userId]
    );
    
    // Get insurance profile
    const [insuranceProfile] = await pool.execute(
      'SELECT * FROM insurance_profile WHERE user_id = ?',
      [userId]
    );
    
    // Get compliance governance
    const [complianceGovernance] = await pool.execute(
      'SELECT * FROM compliance_governance WHERE user_id = ?',
      [userId]
    );
    
    // Get police report
    const [policeReport] = await pool.execute(
      'SELECT * FROM police_report WHERE user_id = ?',
      [userId]
    );
    
    // Get declaration
    const [declaration] = await pool.execute(
      'SELECT * FROM declaration WHERE user_id = ?',
      [userId]
    );
    
    // Get application status
    const [applicationStatus] = await pool.execute(
      'SELECT * FROM application_status WHERE user_id = ?',
      [userId]
    );
    
    res.json({
      user: {
        id: user.id,
        email: user.email,
        full_name: user.full_name,
        registered_at: user.created_at
      },
      personalDetails: (personalDetails as any[])[0] || null,
      contactInfo: (contactInfo as any[])[0] || null,
      education: {
        secondary: secondaryEducation || [],
        tertiary: tertiaryEducation || [],
        informal: informalEducation || []
      },
      employment: employment || [],
      economicStatus: (economicStatus as any[])[0] || null,
      insuranceProfile: (insuranceProfile as any[])[0] || null,
      complianceGovernance: (complianceGovernance as any[])[0] || null,
      policeReport: (policeReport as any[])[0] || null,
      declaration: (declaration as any[])[0] || null,
      applicationStatus: (applicationStatus as any[])[0] || { status: 'draft' }
    });
  } catch (error) {
    console.error('Get admin application details error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};


// Update application status (approve/reject)
// Update application status (approve/reject)
export const updateApplicationStatus = async (req: AuthRequest, res: Response) => {
  try {
    const adminId = req.user?.id;
    const { userId } = req.params;
    const { status, rejection_reason, admin_notes } = req.body;
    
    if (!adminId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    
    // Check if user is admin
    const [userRows] = await pool.execute(
      'SELECT role FROM users WHERE id = ?',
      [adminId]
    );
    const admin = (userRows as any[])[0];
    
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }
    
    if (!userId) {
      return res.status(400).json({ message: 'User ID is required' });
    }
    
    // Validate status
    const validStatuses = ['submitted', 'under_review', 'approved', 'rejected', 'pending'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }
    
    // Get user info for email and notification (before updating)
    const [userInfo] = await pool.execute(
      'SELECT email, full_name FROM users WHERE id = ?',
      [userId]
    );
    const user = (userInfo as any[])[0];
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    // Check if status record exists
    const [existing] = await pool.execute(
      'SELECT id FROM application_status WHERE user_id = ?',
      [userId]
    );
    
    const now = new Date();
    const approvedAt = status === 'approved' ? now : null;
    const rejectedAt = status === 'rejected' ? now : null;
    const submittedAt = status === 'submitted' ? now : null;
    
    const rejectionReasonValue = rejection_reason || null;
    const adminNotesValue = admin_notes || null;
    
    if ((existing as any[]).length > 0) {
      // Update existing record
      await pool.execute(
        `UPDATE application_status SET 
          status = ?,
          submitted_at = COALESCE(?, submitted_at),
          approved_at = COALESCE(?, approved_at),
          rejected_at = COALESCE(?, rejected_at),
          rejection_reason = ?,
          admin_notes = ?,
          reviewed_by = ?,
          reviewed_at = NOW(),
          updated_at = NOW()
        WHERE user_id = ?`,
        [status, submittedAt, approvedAt, rejectedAt, rejectionReasonValue, adminNotesValue, adminId, userId]
      );
      console.log(`✅ Application status updated for user ${userId} to: ${status}`);
    } else {
      // Insert new record
      await pool.execute(
        `INSERT INTO application_status (
          user_id, status, submitted_at, approved_at, rejected_at, 
          rejection_reason, admin_notes, reviewed_by, reviewed_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
        [userId, status, submittedAt, approvedAt, rejectedAt, rejectionReasonValue, adminNotesValue, adminId]
      );
      console.log(`✅ Application status created for user ${userId}: ${status}`);
    }
    
    // ========== INVALIDATE CACHE ==========
    // Clear the cached admin stats since data has changed
    statsCache.invalidate('admin_stats');
    console.log('🗑️ Admin stats cache invalidated');
    
    // ========== SEND EMAIL NOTIFICATION ==========
    if (user && user.email) {
      const details = {
        reference: `NIC-${userId}-${Date.now().toString(36).toUpperCase()}`,
        date: now.toLocaleDateString(),
        reason: rejection_reason,
        admin_notes: admin_notes
      };
      
      // Send email asynchronously
      sendStatusUpdateEmail(
        user.email,
        user.full_name || 'Applicant',
        status,
        details
      ).then(result => {
        if (result.success) {
          console.log(`📧 Status update email sent to ${user.email} for status: ${status}`);
        } else {
          console.error(`❌ Failed to send email to ${user.email}:`, result.error);
        }
      }).catch(err => {
        console.error(`❌ Email error for ${user.email}:`, err);
      });
    }
    
    // ========== CREATE NOTIFICATIONS BASED ON STATUS ==========
    
    // Get admin name for notification
    const [adminInfo] = await pool.execute(
      'SELECT full_name FROM users WHERE id = ?',
      [adminId]
    );
    const adminName = (adminInfo as any[])[0]?.full_name || 'Admin';
    
    if (status === 'approved') {
      // Notify user of approval
      await createNotification(
        parseInt(userId),
        'Application Approved',
        `Congratulations! Your insurance application has been approved. You will receive your license shortly.`,
        'success',
        '/submission',
        { 
          applicationId: userId, 
          approvedBy: adminName,
          approvedAt: now.toISOString()
        },
        'app_approval' // Add preference key
      );
      console.log(`✅ Approval notification sent to user ${userId}`);
      
    } else if (status === 'rejected') {
      // Notify user of rejection
      await createNotification(
        parseInt(userId),
        'Application Rejected',
        `Your insurance application has been rejected. ${rejection_reason ? `Reason: ${rejection_reason}` : 'Please contact support for more information'}`,
        'error',
        '/submission',
        { 
          applicationId: userId, 
          reason: rejection_reason,
          rejectedBy: adminName,
          rejectedAt: now.toISOString()
        },
          'app_rejection' // Add preference key
      );
      console.log(`✅ Rejection notification sent to user ${userId}`);
      
    } else if (status === 'under_review') {
      // Notify user that application is under review
      await createNotification(
        parseInt(userId),
        'Application Under Review',
        `Your application is now being reviewed by the National Insurance Commission. You will be notified of the decision.`,
        'info',
        '/submission',
        { applicationId: userId }
      );
      console.log(`✅ Under review notification sent to user ${userId}`);
      
    } else if (status === 'pending') {
      // Notify user that more information is needed
      await createNotification(
        parseInt(userId),
        'Additional Information Required',
        `Your application requires additional information. Please check the comments and update your application.`,
        'warning',
        '/submission',
        { 
          applicationId: userId, 
          notes: admin_notes,
          requestedBy: adminName
        }
      );
      console.log(`✅ Pending notification sent to user ${userId}`);
    }
    
    // Get the updated record to return
    const [updated] = await pool.execute(
      'SELECT * FROM application_status WHERE user_id = ?',
      [userId]
    );
    const updatedData = (updated as any[])[0];
    
    res.json({ 
      message: 'Application status updated successfully', 
      status: updatedData?.status || status,
      reviewed_at: updatedData?.reviewed_at,
      reviewed_by: updatedData?.reviewed_by
    });
    
  } catch (error) {
    console.error('Update application status error:', error);
    res.status(500).json({ message: 'Server error', error: String(error) });
  }
};

// Mark a section as reviewed
export const markSectionReviewed = async (req: AuthRequest, res: Response) => {
  try {
    const adminId = req.user?.id;
    const { userId } = req.params;
    const { section_id, notes } = req.body;
    
    if (!adminId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    
    // Check if admin
    const [userRows] = await pool.execute(
      'SELECT role FROM users WHERE id = ?',
      [adminId]
    );
    const admin = (userRows as any[])[0];
    
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }
    
    // Check if already reviewed
    const [existing] = await pool.execute(
      'SELECT id FROM application_section_reviews WHERE user_id = ? AND section_id = ?',
      [userId, section_id]
    );
    
    if ((existing as any[]).length > 0) {
      // Update existing
      await pool.execute(
        `UPDATE application_section_reviews SET 
          reviewed_by = ?,
          reviewed_at = NOW(),
          notes = COALESCE(?, notes)
        WHERE user_id = ? AND section_id = ?`,
        [adminId, notes, userId, section_id]
      );
    } else {
      // Insert new
      await pool.execute(
        `INSERT INTO application_section_reviews (user_id, section_id, reviewed_by, notes)
         VALUES (?, ?, ?, ?)`,
        [userId, section_id, adminId, notes]
      );
    }
    
    res.json({ 
      message: 'Section marked as reviewed', 
      section_id,
      reviewed_at: new Date().toISOString()
    });
  } catch (error) {
    console.error('Mark section reviewed error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get section review status for an application
export const getSectionReviews = async (req: AuthRequest, res: Response) => {
  try {
    const adminId = req.user?.id;
    const { userId } = req.params;
    
    if (!adminId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    
    // Check if admin
    const [userRows] = await pool.execute(
      'SELECT role FROM users WHERE id = ?',
      [adminId]
    );
    const admin = (userRows as any[])[0];
    
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }
    
    const [reviews] = await pool.execute(
      'SELECT * FROM application_section_reviews WHERE user_id = ? ORDER BY reviewed_at DESC',
      [userId]
    );
    
    res.json({ reviews: reviews || [] });
  } catch (error) {
    console.error('Get section reviews error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};


// Test email endpoint (remove after testing)
export const testEmail = async (req: AuthRequest, res: Response) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ error: 'Email is required' });
    }
    
    const result = await sendStatusUpdateEmail(
      email,
      'Test User',
      'submitted',
      { reference: 'TEST-123', date: new Date().toLocaleDateString() }
    );
    
    if (result.success) {
      res.json({ message: 'Test email sent successfully', result });
    } else {
      res.status(500).json({ error: 'Failed to send email', details: result.error });
    }
  } catch (error) {
    console.error('Test email error:', error);
    res.status(500).json({ error: String(error) });
  }
};

// ==================== USER MANAGEMENT ====================

// Get all users (admin only)
// ==================== USER MANAGEMENT ====================

// Get all users (admin only)
// Get all users (admin only)
export const getAllUsers = async (req: AuthRequest, res: Response) => {
  try {
    const adminId = req.user?.id;
    if (!adminId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    
    // Check if user is admin
    const [userRows] = await pool.execute(
      'SELECT role FROM users WHERE id = ?',
      [adminId]
    );
    const admin = (userRows as any[])[0];
    
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }
    
    // Get all users with their application status - REMOVED u.phone
    const [users] = await pool.execute(`
      SELECT 
        u.id,
        u.email,
        u.full_name,
        u.role,
        u.created_at,
        COALESCE(a.status, 'draft') as application_status,
        a.submitted_at,
        a.approved_at,
        a.rejected_at
      FROM users u
      LEFT JOIN application_status a ON u.id = a.user_id
      ORDER BY u.created_at DESC
    `);
    
    res.json({ users: users || [] });
  } catch (error) {
    console.error('Get all users error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get single user details
// Get single user details
export const getUserDetails = async (req: AuthRequest, res: Response) => {
  try {
    const adminId = req.user?.id;
    const { userId } = req.params;
    
    if (!adminId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    
    // Check if user is admin
    const [userRows] = await pool.execute(
      'SELECT role FROM users WHERE id = ?',
      [adminId]
    );
    const admin = (userRows as any[])[0];
    
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }
    
    // Get user details - REMOVED u.phone
    const [users] = await pool.execute(
      `SELECT 
        u.id,
        u.email,
        u.full_name,
        u.role,
        u.created_at,
        COALESCE(a.status, 'draft') as application_status,
        a.submitted_at,
        a.approved_at,
        a.rejected_at,
        a.rejection_reason
      FROM users u
      LEFT JOIN application_status a ON u.id = a.user_id
      WHERE u.id = ?`,
      [userId]
    );
    
    const user = (users as any[])[0];
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    res.json({ user });
  } catch (error) {
    console.error('Get user details error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Reset user password (admin only)
export const resetUserPassword = async (req: AuthRequest, res: Response) => {
  try {
    const adminId = req.user?.id;
    const { userId } = req.params;
    const { new_password } = req.body;
    
    if (!adminId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    
    // Check if user is admin
    const [userRows] = await pool.execute(
      'SELECT role FROM users WHERE id = ?',
      [adminId]
    );
    const admin = (userRows as any[])[0];
    
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }
    
    if (!new_password || new_password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }
    
    // Hash new password
    const bcrypt = require('bcryptjs');
    const hashedPassword = await bcrypt.hash(new_password, 10);
    
    // Update password
    await pool.execute(
      'UPDATE users SET password_hash = ? WHERE id = ?',
      [hashedPassword, userId]
    );
    
    res.json({ message: 'Password reset successfully' });
  } catch (error) {
    console.error('Reset user password error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Update user role (admin only)
export const updateUserRole = async (req: AuthRequest, res: Response) => {
  try {
    const adminId = req.user?.id;
    const { userId } = req.params;
    const { role } = req.body;
    
    if (!adminId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    
    // Check if user is admin
    const [userRows] = await pool.execute(
      'SELECT role FROM users WHERE id = ?',
      [adminId]
    );
    const admin = (userRows as any[])[0];
    
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }
    
    // Don't allow changing own role
    if (parseInt(userId) === adminId) {
      return res.status(400).json({ message: 'Cannot change your own role' });
    }
    
    // Validate role
    if (!['user', 'admin'].includes(role)) {
      return res.status(400).json({ message: 'Invalid role' });
    }
    
    // Update role
    await pool.execute(
      'UPDATE users SET role = ? WHERE id = ?',
      [role, userId]
    );
    
    res.json({ message: 'User role updated successfully' });
  } catch (error) {
    console.error('Update user role error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Delete user (admin only)
export const deleteUser = async (req: AuthRequest, res: Response) => {
  try {
    const adminId = req.user?.id;
    const { userId } = req.params;
    
    if (!adminId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    
    // Check if user is admin
    const [userRows] = await pool.execute(
      'SELECT role FROM users WHERE id = ?',
      [adminId]
    );
    const admin = (userRows as any[])[0];
    
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }
    
    // Don't allow deleting own account
    if (parseInt(userId) === adminId) {
      return res.status(400).json({ message: 'Cannot delete your own account' });
    }
    
    // Delete user (cascade will delete all related data)
    await pool.execute('DELETE FROM users WHERE id = ?', [userId]);
    
    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get user's application progress
// Get user's application progress
export const getUserProgress = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }

    // Sections to check - consistent with admin stats
    const sections = [
      { table: 'personal_details', name: 'Personal Details', path: '/personal-details' },
      { table: 'contact_info', name: 'Contact Information', path: '/contact-info' },
      { table: 'secondary_education', name: 'Education History', path: '/education' },
      { table: 'employment_history', name: 'Employment History', path: '/employment' },
      { table: 'economic_status', name: 'Economic Status', path: '/economic-status' },
      { table: 'insurance_profile', name: 'Insurance Profile', path: '/insurance-profile' },
      { table: 'compliance_governance', name: 'Compliance & Governance', path: '/compliance-governance' },
      { table: 'police_report', name: 'Police Report', path: '/police-report' },
      { table: 'declaration', name: 'Declaration', path: '/declaration' },
    ];

    let completed = 0;
    const completedSections: string[] = [];

    for (const section of sections) {
      const [rows] = await pool.execute(`SELECT * FROM ${section.table} WHERE user_id = ?`, [userId]);
      const hasData = rows && (Array.isArray(rows) ? rows.length > 0 : Object.keys(rows).length > 0);
      if (hasData) {
        completed++;
        completedSections.push(section.name);
      }
    }

    // Get application status
    const [statusRows] = await pool.execute(
      'SELECT status FROM application_status WHERE user_id = ?',
      [userId]
    );
    const status = (statusRows as any[])[0]?.status || 'draft';

    res.json({
      completed,
      total: sections.length,
      status,
      completedSections,
    });
  } catch (error) {
    console.error('Get user progress error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};


// Add this function to your controller (after the getAdminStats function)
export const clearAdminStatsCache = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    
    // Check if user is admin
    const [userRows] = await pool.execute(
      'SELECT role FROM users WHERE id = ?',
      [userId]
    );
    const user = (userRows as any[])[0];
    
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }
    
    // Clear the cache
    statsCache.invalidate('admin_stats');
    
    res.json({ 
      message: 'Admin stats cache cleared successfully',
      cleared_at: new Date().toISOString()
    });
    
  } catch (error) {
    console.error('Clear cache error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};