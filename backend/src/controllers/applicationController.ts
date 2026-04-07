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
    const columns = await pool.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'users' AND column_name = 'last_login'
    `);
    hasLastLogin = columns.rows.length > 0;
  } catch (e) {
    // Column doesn't exist
  }
  
  if (hasLastLogin) {
    const activeRows = await pool.query(
      `SELECT COUNT(*) as count FROM users 
       WHERE last_login >= $1 AND (role = 'user' OR role IS NULL)`,
      [thirtyDaysAgo]
    );
    return parseInt(activeRows.rows[0].count);
  }
  
  // Fallback: users with recent application activity
  const activeRows = await pool.query(`
    SELECT COUNT(DISTINCT a.user_id) as count 
    FROM application_status a
    WHERE a.updated_at >= $1 
    OR a.submitted_at >= $1
  `, [thirtyDaysAgo]);
  
  return parseInt(activeRows.rows[0].count) || 0;
};

// Helper: Get average processing time
const getAverageProcessingTime = async (): Promise<number> => {
  const result = await pool.query(`
    SELECT AVG(EXTRACT(DAY FROM (approved_at - submitted_at))) as avg_days
    FROM application_status 
    WHERE status = 'approved' 
    AND submitted_at IS NOT NULL 
    AND approved_at IS NOT NULL
    AND EXTRACT(DAY FROM (approved_at - submitted_at)) >= 0
  `);
  
  const avgDays = result.rows[0]?.avg_days;
  return avgDays ? Math.round(avgDays) : 0;
};

// Helper: Get completion rate using database view (optimized)
const getCompletionRateFromView = async (): Promise<number> => {
  try {
    // Check if view exists
    const viewExists = await pool.query(`
      SELECT COUNT(*) as count 
      FROM information_schema.views 
      WHERE table_schema = 'public' 
      AND table_name = 'user_completion_status'
    `);
    
    if (parseInt(viewExists.rows[0].count) === 0) {
      console.log('⚠️ View user_completion_status does not exist, using fallback method');
      return await getCompletionRate(); // Fallback to original method
    }
    
    // Use the view for fast calculation
    const result = await pool.query(`
      SELECT AVG(
        (has_personal + has_contact + has_education + has_employment + 
         has_economic + has_insurance + has_compliance + has_police + has_declaration)::float / 9 * 100
      ) as avg_completion
      FROM user_completion_status
    `);
    
    const avg = result.rows[0]?.avg_completion;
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
  const users = await pool.query(
    'SELECT id FROM users WHERE role = $1 OR role IS NULL',
    ['user']
  );
  
  const userIds = users.rows.map(u => u.id);
  if (userIds.length === 0) return 0;
  
  let totalCompletion = 0;
  let validUsers = 0;
  
  // Process in batches of 50
  const batchSize = 50;
  for (let i = 0; i < userIds.length; i += batchSize) {
    const batch = userIds.slice(i, i + batchSize);
    
    const results = await pool.query(`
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
      WHERE u.id = ANY($1::int[])
    `, [batch]);
    
    for (const row of results.rows) {
      let completed = 0;
      if (parseInt(row.personal) > 0) completed++;
      if (parseInt(row.contact) > 0) completed++;
      if (parseInt(row.education) > 0) completed++;
      if (parseInt(row.employment) > 0) completed++;
      if (parseInt(row.economic) > 0) completed++;
      if (parseInt(row.insurance) > 0) completed++;
      if (parseInt(row.compliance) > 0) completed++;
      if (parseInt(row.police) > 0) completed++;
      if (parseInt(row.declaration) > 0) completed++;
      
      totalCompletion += (completed / 9) * 100;
      validUsers++;
    }
  }
  
  return validUsers > 0 ? Math.round(totalCompletion / validUsers) : 0;
};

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
const convertToDate = (dateStr: any): string | null => {
  if (!dateStr) return null;
  
  let dateString: string;
  
  if (dateStr instanceof Date) {
    const year = dateStr.getFullYear();
    const month = String(dateStr.getMonth() + 1).padStart(2, '0');
    const day = String(dateStr.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  
  dateString = String(dateStr);
  
  if (!dateString || dateString === '') return null;
  
  if (dateString.includes('T')) {
    const match = dateString.match(/^(\d{4}-\d{2}-\d{2})/);
    return match ? match[1] : null;
  }
  
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
    return dateString;
  }
  
  if (/^\d{4}-\d{2}$/.test(dateString)) {
    return `${dateString}-01`;
  }
  
  return null;
};

// Format for month input
const formatForMonthInput = (dateStr: any): string => {
  if (!dateStr) return '';
  
  if (dateStr instanceof Date) {
    const year = dateStr.getFullYear();
    const month = String(dateStr.getMonth() + 1).padStart(2, '0');
    return `${year}-${month}`;
  }
  
  const dateString = String(dateStr);
  
  if (!dateString || dateString === '') return '';
  
  if (dateString.includes('T')) {
    const match = dateString.match(/^(\d{4}-\d{2})/);
    return match ? match[1] : dateString;
  }
  
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
    return dateString.substring(0, 7);
  }
  
  if (/^\d{4}-\d{2}$/.test(dateString)) {
    return dateString;
  }
  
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
    
    const files = (req as any).files;
    console.log('Files received:', files ? Object.keys(files) : 'none');
    
    let data = req.body;
    if (req.body.data) {
      try {
        data = JSON.parse(req.body.data);
        console.log('Parsed data from data field');
      } catch (e) {
        console.error('Error parsing data:', e);
      }
    }
    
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
    const existing = await pool.query(
      'SELECT id, passport_picture_path, travel_annexure_path FROM personal_details WHERE user_id = $1',
      [userId]
    );
    
    const exists = existing.rows.length > 0;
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
      passportPicturePath !== null ? passportPicturePath : (exists ? existing.rows[0].passport_picture_path : null),
      travelAnnexurePath !== null ? travelAnnexurePath : (exists ? existing.rows[0].travel_annexure_path : null),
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
          surname = $1, first_name = $2, middle_name = $3, has_previous_name = $4,
          previous_names = $5, reason_for_name_change = $6, date_of_birth = $7,
          place_of_birth = $8, hometown = $9, nationality = $10, previous_nationality = $11,
          id_type = $12, id_number = $13, id_issue_place = $14, id_issue_date = $15, id_expiry_date = $16,
          travel_history = $17, occupation = $18, organizations = $19,
          passport_picture_path = $20, travel_annexure_path = $21,
          father_surname = $22, father_first_name = $23, father_middle_name = $24, father_hometown = $25,
          father_date_of_birth = $26, father_place_of_birth = $27, father_nationality = $28, father_occupation = $29,
          father_residential_address = $30, father_business_address = $31, father_is_deceased = $32, father_date_of_death = $33,
          mother_surname = $34, mother_first_name = $35, mother_middle_name = $36, mother_hometown = $37,
          mother_date_of_birth = $38, mother_place_of_birth = $39, mother_nationality = $40, mother_occupation = $41,
          mother_residential_address = $42, mother_business_address = $43, mother_is_deceased = $44, mother_date_of_death = $45,
          marital_status = $46, marriage_type = $47, marriage_date = $48, marriage_place = $49, marriage_license_number = $50,
          witness_name = $51, witness_address = $52, spouse_full_name = $53, spouse_date_of_birth = $54, spouse_place_of_birth = $55,
          spouse_residential_address = $56, spouse_business_address = $57, spouse_occupation = $58, is_former_spouse = $59,
          children_with_current = $60, children_with_former = $61
        WHERE user_id = $62
      `;
      await pool.query(sql, [...values, userId]);
      console.log('Update successful');
      res.json({ message: 'Personal details updated successfully' });
    } else {
      const sql = `
        INSERT INTO personal_details (
          user_id, surname, first_name, middle_name, has_previous_name,
          previous_names, reason_for_name_change, date_of_birth,
          place_of_birth, hometown, nationality, previous_nationality,
          id_type, id_number, id_issue_place, id_issue_date, id_expiry_date,
          travel_history, occupation, organizations,
          passport_picture_path, travel_annexure_path,
          father_surname, father_first_name, father_middle_name, father_hometown,
          father_date_of_birth, father_place_of_birth, father_nationality, father_occupation,
          father_residential_address, father_business_address, father_is_deceased, father_date_of_death,
          mother_surname, mother_first_name, mother_middle_name, mother_hometown,
          mother_date_of_birth, mother_place_of_birth, mother_nationality, mother_occupation,
          mother_residential_address, mother_business_address, mother_is_deceased, mother_date_of_death,
          marital_status, marriage_type, marriage_date, marriage_place, marriage_license_number,
          witness_name, witness_address, spouse_full_name, spouse_date_of_birth, spouse_place_of_birth,
          spouse_residential_address, spouse_business_address, spouse_occupation, is_former_spouse,
          children_with_current, children_with_former
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30, $31, $32, $33, $34, $35, $36, $37, $38, $39, $40, $41, $42, $43, $44, $45, $46, $47, $48, $49, $50, $51, $52, $53, $54, $55, $56, $57, $58, $59, $60, $61, $62)
      `;
      await pool.query(sql, [userId, ...values]);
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
    
    const rows = await pool.query(
      'SELECT * FROM personal_details WHERE user_id = $1',
      [userId]
    );
    
    const data = rows.rows[0];
    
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

    const existing = await pool.query('SELECT id FROM contact_info WHERE user_id = $1', [userId]);
    const values = [
      sanitize(data.current_address), sanitize(data.popular_spot), sanitize(data.phone_number),
      sanitize(data.email), sanitize(data.digital_address), sanitize(data.postal_address),
      sanitize(data.previous_address), sanitize(data.hometown_address),
      sanitize(data.employer_name), sanitize(data.employer_address),
      sanitize(data.employer_digital_address), sanitize(data.employer_phone),
      sanitize(data.employer_fax_number), sanitize(data.employer_email)
    ];

    if (existing.rows.length > 0) {
      await pool.query(`
        UPDATE contact_info SET 
          current_address = $1, popular_spot = $2, phone_number = $3, email = $4,
          digital_address = $5, postal_address = $6, previous_address = $7, hometown_address = $8,
          employer_name = $9, employer_address = $10, employer_digital_address = $11, employer_phone = $12,
          employer_fax_number = $13, employer_email = $14
        WHERE user_id = $15
      `, [...values, userId]);
      res.json({ message: 'Contact info updated' });
    } else {
      await pool.query(`
        INSERT INTO contact_info (
          user_id, current_address, popular_spot, phone_number, email, digital_address, 
          postal_address, previous_address, hometown_address, employer_name, employer_address,
          employer_digital_address, employer_phone, employer_fax_number, employer_email
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
      `, [userId, ...values]);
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
    const rows = await pool.query('SELECT * FROM contact_info WHERE user_id = $1', [userId]);
    res.json({ data: rows.rows[0] || null });
  } catch (error) {
    console.error('Get contact info error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// ==================== EDUCATION ====================
export const saveEducation = async (req: AuthRequest, res: Response) => {
  const client = await pool.connect();
  
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    
    const files = (req as any).files;
    const data = parseFormData(req);
    
    console.log('Save education - Received data:', JSON.stringify(data, null, 2));
    console.log('Files received:', files?.length || 0);
    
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
    
    await client.query('BEGIN');
    
    await client.query('DELETE FROM secondary_education WHERE user_id = $1', [userId]);
    await client.query('DELETE FROM tertiary_education WHERE user_id = $1', [userId]);
    await client.query('DELETE FROM informal_education WHERE user_id = $1', [userId]);
    
    for (const entry of updatedSecondary) {
      await client.query(
        `INSERT INTO secondary_education (
          user_id, school_name, school_address, from_date, to_date, 
          qualification, student_id, certificate_name, certificate_path
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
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
    
    for (const entry of updatedTertiary) {
      await client.query(
        `INSERT INTO tertiary_education (
          user_id, institution_name, institution_address, from_date, to_date,
          programme, qualification, student_id, study_type, certificate_name, certificate_path
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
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
    
    for (const entry of updatedInformal) {
      await client.query(
        `INSERT INTO informal_education (
          user_id, trainer_name, trainer_address, skills_acquired, date_acquired, 
          certificate_name, certificate_path
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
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
    
    await client.query('COMMIT');
    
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
    await client.query('ROLLBACK');
    console.error('Save education error:', error);
    res.status(500).json({ message: 'Server error', error: String(error) });
  } finally {
    client.release();
  }
};

export const getEducation = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    
    console.log('Getting education for user:', userId);
    
    const secondaryRows = await pool.query(
      'SELECT * FROM secondary_education WHERE user_id = $1 ORDER BY from_date DESC',
      [userId]
    );
    
    const tertiaryRows = await pool.query(
      'SELECT * FROM tertiary_education WHERE user_id = $1 ORDER BY from_date DESC',
      [userId]
    );
    
    const informalRows = await pool.query(
      'SELECT * FROM informal_education WHERE user_id = $1 ORDER BY id DESC',
      [userId]
    );
    
    const secondaryEntries = secondaryRows.rows.map(row => ({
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
    
    const tertiaryEntries = tertiaryRows.rows.map(row => ({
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
    
    const informalEntries = informalRows.rows.map(row => {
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
export const saveEmployment = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    
    const data = req.body;
    console.log('Save employment - Received data:', JSON.stringify(data, null, 2));
    
    let employmentEntries = [];
    
    if (data.employment_data) {
      employmentEntries = Array.isArray(data.employment_data) ? data.employment_data : [data.employment_data];
    } else if (Array.isArray(data)) {
      employmentEntries = data;
    }
    
    // Delete existing employment entries for this user
    await pool.query('DELETE FROM employment_history WHERE user_id = $1', [userId]);
    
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
      
      // Helper function to safely convert to integer or keep as string
      const safeString = (value: any) => value || null;
      const safeInt = (value: any) => {
        if (!value) return null;
        const num = parseInt(value);
        return isNaN(num) ? null : num;
      };
      
      await pool.query(
        `INSERT INTO employment_history (
          user_id, employment_type, organization_name, business_name, address,
          from_date, to_date, position, duties_description, reason_for_leaving,
          is_current, employee_number, nature_of_business, service_year,
          trade_skill, explanation, activities_during_period, branch_unit,
          rank_position, service_number, enlistment_date, enlistment_place,
          discharge_date
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23)`,
        [
          userId,
          safeString(type),
          safeString(organization_name),
          safeString(business_name),
          safeString(address),
          from_date || null,
          to_date || null,
          safeString(position),
          safeString(duties_description),
          safeString(reason_for_leaving),
          is_current ? 1 : 0,
          safeString(employee_number),
          safeString(nature_of_business),
          safeString(service_year),  // Now accepts string like "2025-2026"
          safeString(trade_skill),
          safeString(explanation),
          safeString(activities_during_period),
          safeString(branch_unit),
          safeString(rank_position),
          safeString(service_number),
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
    
    const rows = await pool.query(
      'SELECT * FROM employment_history WHERE user_id = $1 ORDER BY from_date DESC, id DESC',
      [userId]
    );
    
    const employmentData = rows.rows.map(row => ({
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
export const saveEconomicStatus = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }

    const files = (req as any).files;
    let data = req.body;
    
    console.log('Files received:', files ? Object.keys(files) : 'none');
    
    // Parse data
    if (data.data) {
      try {
        data = JSON.parse(data.data);
      } catch (e) {
        console.error('Error parsing data.data:', e);
      }
    } else if (typeof data === 'string') {
      try {
        data = JSON.parse(data);
      } catch (e) {
        console.error('Error parsing data string:', e);
      }
    }
    
    // Get file paths
    let taxPath = null;
    let taxName = null;
    let propertyPath = null;
    let propertyName = null;
    
    if (files) {
      if (files.tax_clearance && files.tax_clearance[0]) {
        taxPath = `/uploads/tax-clearance/${files.tax_clearance[0].filename}`;
        taxName = files.tax_clearance[0].originalname;
      }
      if (files.property_tax && files.property_tax[0]) {
        propertyPath = `/uploads/property-tax/${files.property_tax[0].filename}`;
        propertyName = files.property_tax[0].originalname;
      }
    }
    
    if (!taxName && data.tax_certificate_name) taxName = data.tax_certificate_name;
    if (!propertyName && data.property_tax_name) propertyName = data.property_tax_name;
    
    let finalTaxPath = taxPath || data.tax_clearance_path;
    let finalPropertyPath = propertyPath || data.property_tax_path;
    
    // Parse JSON fields
    let taxDetails = [];
    let assets = [];
    
    try {
      taxDetails = data.tax_details ? (typeof data.tax_details === 'string' ? JSON.parse(data.tax_details) : data.tax_details) : [];
    } catch (e) { taxDetails = []; }
    
    try {
      assets = data.assets ? (typeof data.assets === 'string' ? JSON.parse(data.assets) : data.assets) : [];
    } catch (e) { assets = []; }
    
    const safeNumber = (val: any): number => {
      if (val === null || val === undefined || val === '') return 0;
      const num = parseFloat(val);
      return isNaN(num) ? 0 : num;
    };
    
    // Check if record exists
    const existing = await pool.query(
      'SELECT id FROM economic_status WHERE user_id = $1',
      [userId]
    );
    
    const ghanaCardTin = data.ghana_card_tin || null;
    const ownsAssets = data.owns_assets || 'no';
    
    if (existing.rows.length > 0) {
      // UPDATE - 34 SET columns + WHERE clause
      await pool.query(
        `UPDATE economic_status SET
          ghana_card_tin = $1,
          tax_details = $2,
          owns_assets = $3,
          assets = $4,
          tax_certificate_name = $5,
          property_tax_name = $6,
          cash_on_hand = $7,
          current_account = $8,
          savings_account = $9,
          fixed_deposits = $10,
          loans_to_others = $11,
          prepayments = $12,
          investment_shares = $13,
          unit_trusts = $14,
          treasury_bills = $15,
          other_securities = $16,
          buildings = $17,
          vehicles = $18,
          furniture = $19,
          equipment = $20,
          jewellery = $21,
          other_personal_property = $22,
          land = $23,
          home_car_insurance = $24,
          accrued_rent_rates = $25,
          accrued_taxes = $26,
          other_accruals = $27,
          car_loan = $28,
          housing_loan = $29,
          bank_loans_overdrafts = $30,
          personal_loans = $31,
          other_loans = $32,
          tax_clearance_path = $33,
          property_tax_path = $34
        WHERE user_id = $35`,
        [
          ghanaCardTin,
          JSON.stringify(taxDetails),
          ownsAssets,
          JSON.stringify(assets),
          taxName,
          propertyName,
          safeNumber(data.cash_on_hand),
          safeNumber(data.current_account),
          safeNumber(data.savings_account),
          safeNumber(data.fixed_deposits),
          safeNumber(data.loans_to_others),
          safeNumber(data.prepayments),
          safeNumber(data.investment_shares),
          safeNumber(data.unit_trusts),
          safeNumber(data.treasury_bills),
          safeNumber(data.other_securities),
          safeNumber(data.buildings),
          safeNumber(data.vehicles),
          safeNumber(data.furniture),
          safeNumber(data.equipment),
          safeNumber(data.jewellery),
          safeNumber(data.other_personal_property),
          safeNumber(data.land),
          safeNumber(data.home_car_insurance),
          safeNumber(data.accrued_rent_rates),
          safeNumber(data.accrued_taxes),
          safeNumber(data.other_accruals),
          safeNumber(data.car_loan),
          safeNumber(data.housing_loan),
          safeNumber(data.bank_loans_overdrafts),
          safeNumber(data.personal_loans),
          safeNumber(data.other_loans),
          finalTaxPath,
          finalPropertyPath,
          userId
        ]
      );
      console.log('Economic status updated for user:', userId);
    } else {
      // INSERT - 35 values (user_id + 34 data columns) - NO id column
      await pool.query(
        `INSERT INTO economic_status (
          user_id, ghana_card_tin, tax_details, owns_assets, assets,
          tax_certificate_name, property_tax_name, cash_on_hand, current_account,
          savings_account, fixed_deposits, loans_to_others, prepayments,
          investment_shares, unit_trusts, treasury_bills, other_securities,
          buildings, vehicles, furniture, equipment, jewellery, other_personal_property,
          land, home_car_insurance, accrued_rent_rates, accrued_taxes, other_accruals,
          car_loan, housing_loan, bank_loans_overdrafts, personal_loans, other_loans,
          tax_clearance_path, property_tax_path
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30, $31, $32, $33, $34, $35)`,
        [
          userId,
          ghanaCardTin,
          JSON.stringify(taxDetails),
          ownsAssets,
          JSON.stringify(assets),
          taxName,
          propertyName,
          safeNumber(data.cash_on_hand),
          safeNumber(data.current_account),
          safeNumber(data.savings_account),
          safeNumber(data.fixed_deposits),
          safeNumber(data.loans_to_others),
          safeNumber(data.prepayments),
          safeNumber(data.investment_shares),
          safeNumber(data.unit_trusts),
          safeNumber(data.treasury_bills),
          safeNumber(data.other_securities),
          safeNumber(data.buildings),
          safeNumber(data.vehicles),
          safeNumber(data.furniture),
          safeNumber(data.equipment),
          safeNumber(data.jewellery),
          safeNumber(data.other_personal_property),
          safeNumber(data.land),
          safeNumber(data.home_car_insurance),
          safeNumber(data.accrued_rent_rates),
          safeNumber(data.accrued_taxes),
          safeNumber(data.other_accruals),
          safeNumber(data.car_loan),
          safeNumber(data.housing_loan),
          safeNumber(data.bank_loans_overdrafts),
          safeNumber(data.personal_loans),
          safeNumber(data.other_loans),
          finalTaxPath,
          finalPropertyPath
        ]
      );
      console.log('Economic status saved for user:', userId);
    }
    
    res.json({ message: 'Economic status saved successfully' });
    
  } catch (error) {
    console.error('Save economic status error:', error);
    res.status(500).json({ message: 'Server error', error: String(error) });
  }
};

export const getEconomicStatus = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    
    console.log('Getting economic status for user:', userId);
    
    const rows = await pool.query(
      'SELECT * FROM economic_status WHERE user_id = $1',
      [userId]
    );
    
    const data = rows.rows[0];
    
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
      
      // Ensure numeric values are numbers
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
    
    const existing = await pool.query(
      'SELECT id FROM insurance_profile WHERE user_id = $1',
      [userId]
    );
    
    const exists = existing.rows.length > 0;
    
    const entityName = data.entity_name || null;
    const entityAddress = data.entity_address || null;
    const entityDigitalAddress = data.entity_digital_address || null;
    const popularSpot = data.popular_spot || null;
    const incorporationDate = data.incorporation_date ? new Date(data.incorporation_date).toISOString().split('T')[0] : null;
    const registrationNumber = data.registration_number || null;
    const bankers = data.bankers ? JSON.stringify(data.bankers) : '[]';
    const auditors = data.auditors ? JSON.stringify(data.auditors) : '[]';
    const directors = data.directors ? JSON.stringify(data.directors) : '[]';
    const reasonForEstablishing = data.reason_for_establishing && data.reason_for_establishing.trim() !== '' 
      ? data.reason_for_establishing 
      : null;
    
    if (exists) {
      await pool.query(
        `UPDATE insurance_profile SET
          entity_name = $1,
          entity_address = $2,
          entity_digital_address = $3,
          popular_spot = $4,
          incorporation_date = $5,
          registration_number = $6,
          bankers = $7,
          auditors = $8,
          directors = $9,
          reason_for_establishing = $10
        WHERE user_id = $11`,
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
      await pool.query(
        `INSERT INTO insurance_profile (
          user_id, entity_name, entity_address, entity_digital_address, popular_spot,
          incorporation_date, registration_number, bankers, auditors,
          directors, reason_for_establishing
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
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
    
    const rows = await pool.query(
      'SELECT * FROM insurance_profile WHERE user_id = $1',
      [userId]
    );
    
    const data = rows.rows[0];
    
    if (data) {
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
    
    const toYesNo = (value: any): string => {
      if (value === true || value === 'yes' || value === 1) return 'yes';
      return 'no';
    };
    
    // Check if record exists
    const existing = await pool.query(
      'SELECT id FROM compliance_governance WHERE user_id = $1',
      [userId]
    );
    
    const exists = existing.rows.length > 0;
    
    // Prepare values (53 data columns)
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
    const trusteeNominee = data.trustee_nominee || 'no';
    const trusteeNomineeDetails = data.trustee_nominee_details || null;
    const sharesCharged = data.shares_charged || 'no';
    const sharesChargedDetails = data.shares_charged_details || null;
    const control = data.control || 'no';
    const controlDetails = data.control_details || null;
    const litigation = data.litigation || 'no';
    const litigationDetails = data.litigation_details || null;
    
    // Convert conduct fields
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
    
    // Convert financial fields
    const financialOwePerson = toYesNo(data.financial_owe_person);
    const financialOwePersonDetails = data.financial_owe_person_details || null;
    const financialJudgmentDebtor = toYesNo(data.financial_judgment_debtor);
    const financialJudgmentDebtorDetails = data.financial_judgment_debtor_details || null;
    const financialArrangingCreditors = toYesNo(data.financial_arranging_creditors);
    const financialArrangingCreditorsDetails = data.financial_arranging_creditors_details || null;
    
    // Convert insolvency fields
    const insolvencyDeclaredInsolvent = toYesNo(data.insolvency_declared_insolvent);
    const insolvencyDeclaredInsolventDetails = data.insolvency_declared_insolvent_details || null;
    const insolvencyBankrupt = toYesNo(data.insolvency_bankrupt);
    const insolvencyBankruptDetails = data.insolvency_bankrupt_details || null;
    const insolvencyWoundUp = toYesNo(data.insolvency_wound_up);
    const insolvencyWoundUpDetails = data.insolvency_wound_up_details || null;
    
    // Convert misconduct fields
    const misconductSanctioned = toYesNo(data.misconduct_sanctioned);
    const misconductSanctionedDetails = data.misconduct_sanctioned_details || null;
    const misconductFraudMalfeasance = toYesNo(data.misconduct_fraud_malfeasance);
    const misconductFraudMalfeasanceDetails = data.misconduct_fraud_malfeasance_details || null;
    
    // All 53 data values in order
    const dataValues = [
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
    
    if (exists) {
      // UPDATE - build SET clause with 53 columns
      const setClause = `
        relationship_intended = $1,
        capacities = $2,
        current_relationships = $3,
        relationship_type = $4,
        previous_relationships = $5,
        license_application_status = $6,
        license_application_reason = $7,
        shares_number = $8,
        shares_value = $9,
        shares_class = $10,
        beneficial_number = $11,
        beneficial_value = $12,
        beneficial_class = $13,
        trustee_nominee = $14,
        trustee_nominee_details = $15,
        shares_charged = $16,
        shares_charged_details = $17,
        control = $18,
        control_details = $19,
        litigation = $20,
        litigation_details = $21,
        conduct_censured = $22,
        conduct_censured_details = $23,
        conduct_disciplined = $24,
        conduct_disciplined_details = $25,
        conduct_warned = $26,
        conduct_warned_details = $27,
        conduct_publicly_criticised = $28,
        conduct_publicly_criticised_details = $29,
        conduct_court_investigation = $30,
        conduct_court_investigation_details = $31,
        conduct_regulatory_investigation = $32,
        conduct_regulatory_investigation_details = $33,
        conduct_professional_investigation = $34,
        conduct_professional_investigation_details = $35,
        conduct_code_of_ethics = $36,
        conduct_code_of_ethics_details = $37,
        financial_owe_person = $38,
        financial_owe_person_details = $39,
        financial_judgment_debtor = $40,
        financial_judgment_debtor_details = $41,
        financial_arranging_creditors = $42,
        financial_arranging_creditors_details = $43,
        insolvency_declared_insolvent = $44,
        insolvency_declared_insolvent_details = $45,
        insolvency_bankrupt = $46,
        insolvency_bankrupt_details = $47,
        insolvency_wound_up = $48,
        insolvency_wound_up_details = $49,
        misconduct_sanctioned = $50,
        misconduct_sanctioned_details = $51,
        misconduct_fraud_malfeasance = $52,
        misconduct_fraud_malfeasance_details = $53
      `;
      
      await pool.query(
        `UPDATE compliance_governance SET ${setClause} WHERE user_id = $54`,
        [...dataValues, userId]
      );
      console.log('Compliance governance updated for user:', userId);
    } else {
      // INSERT - 54 values (user_id + 53 data columns)
      const insertColumns = `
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
      `;
      
      // Create placeholders: $1 for user_id, then $2 through $54 for data values
      const placeholders = dataValues.map((_, i) => `$${i + 2}`).join(', ');
      
      await pool.query(
        `INSERT INTO compliance_governance (${insertColumns}) VALUES ($1, ${placeholders})`,
        [userId, ...dataValues]
      );
      console.log('Compliance governance saved for user:', userId);
    }
    
    res.json({ message: 'Compliance governance saved successfully' });
    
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
    
    const rows = await pool.query(
      'SELECT * FROM compliance_governance WHERE user_id = $1',
      [userId]
    );
    
    const data = rows.rows[0];
    
    if (data) {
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
      
      data.conduct_censured = data.conduct_censured === 'yes';
      data.conduct_disciplined = data.conduct_disciplined === 'yes';
      data.conduct_warned = data.conduct_warned === 'yes';
      data.conduct_publicly_criticised = data.conduct_publicly_criticised === 'yes';
      data.conduct_court_investigation = data.conduct_court_investigation === 'yes';
      data.conduct_regulatory_investigation = data.conduct_regulatory_investigation === 'yes';
      data.conduct_professional_investigation = data.conduct_professional_investigation === 'yes';
      data.conduct_code_of_ethics = data.conduct_code_of_ethics === 'yes';
      
      data.financial_owe_person = data.financial_owe_person === 'yes';
      data.financial_judgment_debtor = data.financial_judgment_debtor === 'yes';
      data.financial_arranging_creditors = data.financial_arranging_creditors === 'yes';
      
      data.insolvency_declared_insolvent = data.insolvency_declared_insolvent === 'yes';
      data.insolvency_bankrupt = data.insolvency_bankrupt === 'yes';
      data.insolvency_wound_up = data.insolvency_wound_up === 'yes';
      
      data.misconduct_sanctioned = data.misconduct_sanctioned === 'yes';
      data.misconduct_fraud_malfeasance = data.misconduct_fraud_malfeasance === 'yes';
      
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
    
    const uploadedFile = (req as any).file;
    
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
    
    let reportPath = null;
    let reportName = null;
    
    if (uploadedFile) {
      reportPath = `/uploads/police-reports/${uploadedFile.filename}`;
      reportName = uploadedFile.originalname;
      console.log('Police report file saved to:', reportPath);
      console.log('Original filename:', reportName);
    } else {
      console.log('No police report file uploaded');
      if (data.police_report_path) {
        reportPath = data.police_report_path;
      }
      if (data.police_report_name) {
        reportName = data.police_report_name;
      }
    }
    
    const existing = await pool.query(
      'SELECT id FROM police_report WHERE user_id = $1',
      [userId]
    );
    
    const exists = existing.rows.length > 0;
    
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
      await pool.query(
        `UPDATE police_report SET
          applicant_full_name = $1,
          position_to_be_held = $2,
          report_date = $3,
          applied_to_cid = $4,
          application_date = $5,
          application_reference = $6,
          police_report_path = $7,
          police_report_name = $8
        WHERE user_id = $9`,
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
      await pool.query(
        `INSERT INTO police_report (
          user_id, applicant_full_name, position_to_be_held, report_date,
          applied_to_cid, application_date, application_reference, 
          police_report_path, police_report_name
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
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
    
    const rows = await pool.query(
      'SELECT * FROM police_report WHERE user_id = $1',
      [userId]
    );
    
    const data = rows.rows[0];
    
    if (data) {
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
    const existing = await pool.query(
      'SELECT id FROM declaration WHERE user_id = $1',
      [userId]
    );
    
    const exists = existing.rows.length > 0;
    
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
      await pool.query(
        `UPDATE declaration SET
          applicant_full_name = $1,
          applicant_date = $2,
          auditor_required = $3,
          auditor_name = $4,
          auditor_date = $5,
          auditor_identification_number = $6,
          auditor_signature = $7
        WHERE user_id = $8`,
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
      await pool.query(
        `INSERT INTO declaration (
          user_id, applicant_full_name, applicant_date, auditor_required,
          auditor_name, auditor_date, auditor_identification_number, auditor_signature
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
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
    
    // Check if this is a submission
    const isSubmission = data.declaration_confirmed === 'yes' || data.submitted === true;
    
    if (isSubmission) {
      // ========== UPDATE APPLICATION STATUS ==========
      const existingStatus = await pool.query(
        'SELECT id FROM application_status WHERE user_id = $1',
        [userId]
      );
      
      if (existingStatus.rows.length > 0) {
        await pool.query(
          `UPDATE application_status 
           SET status = 'submitted', 
               submitted_at = NOW(),
               updated_at = NOW()
           WHERE user_id = $1`,
          [userId]
        );
      } else {
        await pool.query(
          `INSERT INTO application_status (user_id, status, submitted_at) 
           VALUES ($1, 'submitted', NOW())`,
          [userId]
        );
      }
      console.log(`✅ Application status updated to 'submitted' for user ${userId}`);
      
      // ========== SEND EMAIL AND NOTIFICATIONS ==========
      const userRows = await pool.query(
        'SELECT email, full_name FROM users WHERE id = $1',
        [userId]
      );
      const user = userRows.rows[0];
      
      if (user && user.email) {
        const details = {
          reference: `NIC-${userId}-${Date.now().toString(36).toUpperCase()}`,
          date: new Date().toLocaleDateString(),
        };
        
        // Send email confirmation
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
        
        // Notify admins
        const admins = await pool.query(
          'SELECT id FROM users WHERE role = $1',
          ['admin']
        );
        
        for (const admin of admins.rows) {
          await createNotification(
            admin.id,
            'New Application Submitted',
            `${user.full_name || 'A user'} has submitted a new insurance application for review`,
            'info',
            '/admin/applications',
            { userId: userId, userName: user.full_name, submittedAt: new Date().toISOString() },
            'app_submission'
          );
        }
        
        // Notify applicant
        await createNotification(
          userId,
          'Application Submitted Successfully',
          'Your application has been successfully submitted and is now under review.',
          'success',
          '/submission',
          { applicationId: userId, submittedAt: new Date().toISOString() },
          'app_submission'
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
    
    const rows = await pool.query(
      'SELECT * FROM declaration WHERE user_id = $1',
      [userId]
    );
    
    const data = rows.rows[0];
    
    if (data) {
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
    
    const rows = await pool.query(
      'SELECT * FROM application_status WHERE user_id = $1',
      [userId]
    );
    
    let status = 'draft';
    let message = '';
    
    if (rows.rows.length > 0) {
      const data = rows.rows[0];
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

// ==================== ADMIN DASHBOARD STATS ====================
export const getAdminStats = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    
    const userRows = await pool.query(
      'SELECT role FROM users WHERE id = $1',
      [userId]
    );
    const user = userRows.rows[0];
    
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }
    
    const cacheKey = 'admin_stats';
    const cachedStats = statsCache.get(cacheKey);
    
    if (cachedStats) {
      console.log('📊 Returning cached admin stats');
      return res.json(cachedStats);
    }
    
    console.log('🔄 Calculating fresh admin stats...');
    
    const [
      totalApplicationsResult,
      statusResult,
      activeUsers,
      completionRate,
      averageProcessingDays
    ] = await Promise.all([
      pool.query('SELECT COUNT(*) as total FROM users WHERE role = $1 OR role IS NULL', ['user']),
      pool.query(`
        SELECT 
          COUNT(CASE WHEN status = 'submitted' THEN 1 END) as submitted,
          COUNT(CASE WHEN status = 'under_review' THEN 1 END) as under_review,
          COUNT(CASE WHEN status = 'approved' THEN 1 END) as approved,
          COUNT(CASE WHEN status = 'rejected' THEN 1 END) as rejected,
          COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending
        FROM application_status
      `),
      getActiveUsersCount(),
      getCompletionRateFromView(),
      getAverageProcessingTime()
    ]);
    
    const totalApplications = parseInt(totalApplicationsResult.rows[0].total);
    const stats = statusResult.rows[0];
    
    const responseData = {
      totalApplications,
      submitted: parseInt(stats.submitted) || 0,
      underReview: parseInt(stats.under_review) || 0,
      approved: parseInt(stats.approved) || 0,
      rejected: parseInt(stats.rejected) || 0,
      pending: parseInt(stats.pending) || 0,
      activeUsers,
      completionRate,
      averageProcessingDays
    };
    
    statsCache.set(cacheKey, responseData);
    
    console.log('✅ Admin stats calculated and cached');
    res.json(responseData);
    
  } catch (error) {
    console.error('Get admin stats error:', error);
    res.status(500).json({ message: 'Server error', error: String(error) });
  }
};

// Get all applications (for admin)
export const getAdminApplications = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    console.log('=== getAdminApplications called ===');
    console.log('Admin user ID:', userId);
    
    if (!userId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    
    const userRows = await pool.query(
      'SELECT role FROM users WHERE id = $1',
      [userId]
    );
    const user = userRows.rows[0];
    
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }
    
    const applications = await pool.query(`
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
    
    console.log('Applications found:', applications.rows.length);
    
    res.json({ applications: applications.rows || [] });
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
    
    const userRows = await pool.query(
      'SELECT role FROM users WHERE id = $1',
      [adminId]
    );
    const admin = userRows.rows[0];
    
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }
    
    if (!userId) {
      return res.status(400).json({ message: 'User ID is required' });
    }
    
    const userInfo = await pool.query(
      'SELECT id, email, full_name, created_at FROM users WHERE id = $1',
      [userId]
    );
    const user = userInfo.rows[0];
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    const personalDetails = await pool.query(
      'SELECT * FROM personal_details WHERE user_id = $1',
      [userId]
    );
    
    const contactInfo = await pool.query(
      'SELECT * FROM contact_info WHERE user_id = $1',
      [userId]
    );
    
    const secondaryEducation = await pool.query(
      'SELECT * FROM secondary_education WHERE user_id = $1 ORDER BY from_date DESC',
      [userId]
    );
    const tertiaryEducation = await pool.query(
      'SELECT * FROM tertiary_education WHERE user_id = $1 ORDER BY from_date DESC',
      [userId]
    );
    const informalEducation = await pool.query(
      'SELECT * FROM informal_education WHERE user_id = $1 ORDER BY id DESC',
      [userId]
    );
    
    const employment = await pool.query(
      'SELECT * FROM employment_history WHERE user_id = $1 ORDER BY from_date DESC',
      [userId]
    );
    
    const economicStatus = await pool.query(
      'SELECT * FROM economic_status WHERE user_id = $1',
      [userId]
    );
    
    const insuranceProfile = await pool.query(
      'SELECT * FROM insurance_profile WHERE user_id = $1',
      [userId]
    );
    
    const complianceGovernance = await pool.query(
      'SELECT * FROM compliance_governance WHERE user_id = $1',
      [userId]
    );
    
    const policeReport = await pool.query(
      'SELECT * FROM police_report WHERE user_id = $1',
      [userId]
    );
    
    const declaration = await pool.query(
      'SELECT * FROM declaration WHERE user_id = $1',
      [userId]
    );
    
    const applicationStatus = await pool.query(
      'SELECT * FROM application_status WHERE user_id = $1',
      [userId]
    );
    
    res.json({
      user: {
        id: user.id,
        email: user.email,
        full_name: user.full_name,
        registered_at: user.created_at
      },
      personalDetails: personalDetails.rows[0] || null,
      contactInfo: contactInfo.rows[0] || null,
      education: {
        secondary: secondaryEducation.rows || [],
        tertiary: tertiaryEducation.rows || [],
        informal: informalEducation.rows || []
      },
      employment: employment.rows || [],
      economicStatus: economicStatus.rows[0] || null,
      insuranceProfile: insuranceProfile.rows[0] || null,
      complianceGovernance: complianceGovernance.rows[0] || null,
      policeReport: policeReport.rows[0] || null,
      declaration: declaration.rows[0] || null,
      applicationStatus: applicationStatus.rows[0] || { status: 'draft' }
    });
  } catch (error) {
    console.error('Get admin application details error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Update application status (approve/reject)
export const updateApplicationStatus = async (req: AuthRequest, res: Response) => {
  try {
    const adminId = req.user?.id;
    const { userId } = req.params;
    const { status, rejection_reason, admin_notes } = req.body;
    
    if (!adminId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    
    const userRows = await pool.query(
      'SELECT role FROM users WHERE id = $1',
      [adminId]
    );
    const admin = userRows.rows[0];
    
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }
    
    if (!userId) {
      return res.status(400).json({ message: 'User ID is required' });
    }
    
    const validStatuses = ['submitted', 'under_review', 'approved', 'rejected', 'pending'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }
    
    const userInfo = await pool.query(
      'SELECT email, full_name FROM users WHERE id = $1',
      [userId]
    );
    const user = userInfo.rows[0];
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    const existing = await pool.query(
      'SELECT id FROM application_status WHERE user_id = $1',
      [userId]
    );
    
    const now = new Date();
    const approvedAt = status === 'approved' ? now : null;
    const rejectedAt = status === 'rejected' ? now : null;
    const submittedAt = status === 'submitted' ? now : null;
    
    const rejectionReasonValue = rejection_reason || null;
    const adminNotesValue = admin_notes || null;
    
    if (existing.rows.length > 0) {
      await pool.query(
        `UPDATE application_status SET 
          status = $1,
          submitted_at = COALESCE($2, submitted_at),
          approved_at = COALESCE($3, approved_at),
          rejected_at = COALESCE($4, rejected_at),
          rejection_reason = $5,
          admin_notes = $6,
          reviewed_by = $7,
          reviewed_at = NOW(),
          updated_at = NOW()
        WHERE user_id = $8`,
        [status, submittedAt, approvedAt, rejectedAt, rejectionReasonValue, adminNotesValue, adminId, userId]
      );
      console.log(`✅ Application status updated for user ${userId} to: ${status}`);
    } else {
      await pool.query(
        `INSERT INTO application_status (
          user_id, status, submitted_at, approved_at, rejected_at, 
          rejection_reason, admin_notes, reviewed_by, reviewed_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())`,
        [userId, status, submittedAt, approvedAt, rejectedAt, rejectionReasonValue, adminNotesValue, adminId]
      );
      console.log(`✅ Application status created for user ${userId}: ${status}`);
    }
    
    statsCache.invalidate('admin_stats');
    console.log('🗑️ Admin stats cache invalidated');
    
    if (user && user.email) {
      const details = {
        reference: `NIC-${userId}-${Date.now().toString(36).toUpperCase()}`,
        date: now.toLocaleDateString(),
        reason: rejection_reason,
        admin_notes: admin_notes
      };
      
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
    
    const adminInfo = await pool.query(
      'SELECT full_name FROM users WHERE id = $1',
      [adminId]
    );
    const adminName = adminInfo.rows[0]?.full_name || 'Admin';
    
    if (status === 'approved') {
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
        'app_approval'
      );
      console.log(`✅ Approval notification sent to user ${userId}`);
      
    } else if (status === 'rejected') {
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
        'app_rejection'
      );
      console.log(`✅ Rejection notification sent to user ${userId}`);
      
    } else if (status === 'under_review') {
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
    
    const updated = await pool.query(
      'SELECT * FROM application_status WHERE user_id = $1',
      [userId]
    );
    const updatedData = updated.rows[0];
    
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
    
    const userRows = await pool.query(
      'SELECT role FROM users WHERE id = $1',
      [adminId]
    );
    const admin = userRows.rows[0];
    
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }
    
    const existing = await pool.query(
      'SELECT id FROM application_section_reviews WHERE user_id = $1 AND section_id = $2',
      [userId, section_id]
    );
    
    if (existing.rows.length > 0) {
      await pool.query(
        `UPDATE application_section_reviews SET 
          reviewed_by = $1,
          reviewed_at = NOW(),
          notes = COALESCE($2, notes)
        WHERE user_id = $3 AND section_id = $4`,
        [adminId, notes, userId, section_id]
      );
    } else {
      await pool.query(
        `INSERT INTO application_section_reviews (user_id, section_id, reviewed_by, notes)
         VALUES ($1, $2, $3, $4)`,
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
    
    const userRows = await pool.query(
      'SELECT role FROM users WHERE id = $1',
      [adminId]
    );
    const admin = userRows.rows[0];
    
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }
    
    const reviews = await pool.query(
      'SELECT * FROM application_section_reviews WHERE user_id = $1 ORDER BY reviewed_at DESC',
      [userId]
    );
    
    res.json({ reviews: reviews.rows || [] });
  } catch (error) {
    console.error('Get section reviews error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Test email endpoint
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
export const getAllUsers = async (req: AuthRequest, res: Response) => {
  try {
    const adminId = req.user?.id;
    if (!adminId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    
    const userRows = await pool.query(
      'SELECT role FROM users WHERE id = $1',
      [adminId]
    );
    const admin = userRows.rows[0];
    
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }
    
    const users = await pool.query(`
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
    
    res.json({ users: users.rows || [] });
  } catch (error) {
    console.error('Get all users error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

export const getUserDetails = async (req: AuthRequest, res: Response) => {
  try {
    const adminId = req.user?.id;
    const { userId } = req.params;
    
    if (!adminId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    
    const userRows = await pool.query(
      'SELECT role FROM users WHERE id = $1',
      [adminId]
    );
    const admin = userRows.rows[0];
    
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }
    
    const users = await pool.query(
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
      WHERE u.id = $1`,
      [userId]
    );
    
    const user = users.rows[0];
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    res.json({ user });
  } catch (error) {
    console.error('Get user details error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

export const resetUserPassword = async (req: AuthRequest, res: Response) => {
  try {
    const adminId = req.user?.id;
    const { userId } = req.params;
    const { new_password } = req.body;
    
    if (!adminId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    
    const userRows = await pool.query(
      'SELECT role FROM users WHERE id = $1',
      [adminId]
    );
    const admin = userRows.rows[0];
    
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }
    
    if (!new_password || new_password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }
    
    const bcrypt = require('bcryptjs');
    const hashedPassword = await bcrypt.hash(new_password, 10);
    
    await pool.query(
      'UPDATE users SET password_hash = $1 WHERE id = $2',
      [hashedPassword, userId]
    );
    
    res.json({ message: 'Password reset successfully' });
  } catch (error) {
    console.error('Reset user password error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

export const updateUserRole = async (req: AuthRequest, res: Response) => {
  try {
    const adminId = req.user?.id;
    const { userId } = req.params;
    const { role } = req.body;
    
    if (!adminId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    
    const userRows = await pool.query(
      'SELECT role FROM users WHERE id = $1',
      [adminId]
    );
    const admin = userRows.rows[0];
    
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }
    
    if (parseInt(userId) === adminId) {
      return res.status(400).json({ message: 'Cannot change your own role' });
    }
    
    if (!['user', 'admin'].includes(role)) {
      return res.status(400).json({ message: 'Invalid role' });
    }
    
    await pool.query(
      'UPDATE users SET role = $1 WHERE id = $2',
      [role, userId]
    );
    
    res.json({ message: 'User role updated successfully' });
  } catch (error) {
    console.error('Update user role error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

export const deleteUser = async (req: AuthRequest, res: Response) => {
  try {
    const adminId = req.user?.id;
    const { userId } = req.params;
    
    if (!adminId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    
    const userRows = await pool.query(
      'SELECT role FROM users WHERE id = $1',
      [adminId]
    );
    const admin = userRows.rows[0];
    
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }
    
    if (parseInt(userId) === adminId) {
      return res.status(400).json({ message: 'Cannot delete your own account' });
    }
    
    await pool.query('DELETE FROM users WHERE id = $1', [userId]);
    
    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

export const getUserProgress = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }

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
      const rows = await pool.query(`SELECT * FROM ${section.table} WHERE user_id = $1`, [userId]);
      const hasData = rows.rows.length > 0;
      if (hasData) {
        completed++;
        completedSections.push(section.name);
      }
    }

    const statusRows = await pool.query(
      'SELECT status FROM application_status WHERE user_id = $1',
      [userId]
    );
    const status = statusRows.rows[0]?.status || 'draft';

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

export const clearAdminStatsCache = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    
    const userRows = await pool.query(
      'SELECT role FROM users WHERE id = $1',
      [userId]
    );
    const user = userRows.rows[0];
    
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }
    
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