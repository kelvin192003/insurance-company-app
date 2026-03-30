import nodemailer from 'nodemailer';

// Create transporter with error handling
let transporter: nodemailer.Transporter | null = null;

try {
  // Only create transporter if email credentials exist
  if (process.env.EMAIL_USER && process.env.EMAIL_PASS && process.env.EMAIL_USER !== 'your-actual-email@gmail.com') {
    transporter = nodemailer.createTransport({
      host: process.env.EMAIL_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.EMAIL_PORT || '587'),
      secure: false,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });
    console.log('📧 Email transporter created');
  } else {
    console.warn('⚠️ Email credentials not configured. Email notifications will be disabled.');
  }
} catch (error) {
  console.error('❌ Failed to create email transporter:', error);
}

// Verify transporter connection
export const verifyEmailConnection = async () => {
  if (!transporter) {
    return false;
  }
  
  try {
    await transporter.verify();
    console.log('✅ Email service is ready');
    return true;
  } catch (error) {
    console.error('❌ Email service connection failed:', error);
    return false;
  }
};

// Email templates
const getEmailTemplate = (status: string, userName: string, details?: any) => {
  const baseStyle = `
    <style>
      body { font-family: 'Segoe UI', Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
      .container { max-width: 600px; margin: 0 auto; background: #ffffff; }
      .header { background: linear-gradient(135deg, #6b46c1 0%, #8b5cf6 100%); color: white; padding: 30px 20px; text-align: center; }
      .header h1 { margin: 0; font-size: 24px; }
      .header p { margin: 10px 0 0; opacity: 0.9; }
      .content { padding: 30px 25px; background: #f9fafb; }
      .footer { text-align: center; padding: 20px; font-size: 12px; color: #6b7280; border-top: 1px solid #e5e7eb; }
      .button { display: inline-block; padding: 12px 24px; background: #6b46c1; color: white; text-decoration: none; border-radius: 8px; font-weight: 500; margin-top: 15px; }
      .button:hover { background: #5b3b9e; }
      .status-badge { display: inline-block; padding: 6px 12px; border-radius: 20px; font-size: 14px; font-weight: 600; margin: 10px 0; }
      .status-submitted { background: #dbeafe; color: #1e40af; }
      .status-under_review { background: #fef3c7; color: #92400e; }
      .status-approved { background: #d1fae5; color: #065f46; }
      .status-rejected { background: #fee2e2; color: #991b1b; }
      .status-pending { background: #fed7aa; color: #9a3412; }
      .info-box { background: white; border-radius: 12px; padding: 20px; margin: 20px 0; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
      .info-row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #e5e7eb; }
      .info-row:last-child { border-bottom: none; }
      .info-label { font-weight: 600; color: #4b5563; }
      .info-value { color: #111827; }
    </style>
  `;

  const getStatusBadgeClass = (s: string) => {
    switch (s) {
      case 'submitted': return 'status-submitted';
      case 'under_review': return 'status-under_review';
      case 'approved': return 'status-approved';
      case 'rejected': return 'status-rejected';
      case 'pending': return 'status-pending';
      default: return 'status-submitted';
    }
  };

  const templates: Record<string, string> = {
    submitted: `
      <!DOCTYPE html>
      <html>
      <head>${baseStyle}</head>
      <body>
        <div class="container">
          <div class="header">
            <h1>✓ Application Received</h1>
            <p>National Insurance Commission - Ghana</p>
          </div>
          <div class="content">
            <p>Dear <strong>${userName}</strong>,</p>
            <p>Thank you for submitting your insurance license application. We have successfully received your application and it is now in our system.</p>
            <div class="info-box">
              <div class="info-row">
                <span class="info-label">Application Reference:</span>
                <span class="info-value">${details?.reference || 'NIC-' + Date.now()}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Submission Date:</span>
                <span class="info-value">${details?.date || new Date().toLocaleDateString()}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Current Status:</span>
                <span class="info-value"><span class="status-badge ${getStatusBadgeClass('submitted')}">Submitted</span></span>
              </div>
            </div>
            <p><strong>What happens next?</strong></p>
            <ul>
              <li>Your application will be reviewed by our team (5-7 business days)</li>
              <li>You will receive email updates when your status changes</li>
              <li>You can track progress by logging into your dashboard</li>
            </ul>
            <div style="text-align: center;">
              <a href="http://localhost:5173/login" class="button">View Dashboard</a>
            </div>
          </div>
          <div class="footer">
            <p>National Insurance Commission<br>Accra, Ghana | +233 30 123 4567 | info@nic.gov.gh</p>
            <p>This is an automated message, please do not reply.</p>
          </div>
        </div>
      </body>
      </html>
    `,
    under_review: `
      <!DOCTYPE html>
      <html>
      <head>${baseStyle}</head>
      <body>
        <div class="container">
          <div class="header">
            <h1>🔄 Application Under Review</h1>
            <p>National Insurance Commission - Ghana</p>
          </div>
          <div class="content">
            <p>Dear <strong>${userName}</strong>,</p>
            <p>Your insurance license application is now being reviewed by our assessment team.</p>
            <div class="info-box">
              <div class="info-row">
                <span class="info-label">Application Reference:</span>
                <span class="info-value">${details?.reference || 'NIC-' + Date.now()}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Status Update:</span>
                <span class="info-value"><span class="status-badge ${getStatusBadgeClass('under_review')}">Under Review</span></span>
              </div>
              <div class="info-row">
                <span class="info-label">Review Start Date:</span>
                <span class="info-value">${details?.date || new Date().toLocaleDateString()}</span>
              </div>
            </div>
            <p>The review process typically takes 5-7 business days. We will notify you immediately once a decision has been reached.</p>
            <div style="text-align: center;">
              <a href="http://localhost:5173/login" class="button">Track Progress</a>
            </div>
          </div>
          <div class="footer">
            <p>National Insurance Commission<br>Accra, Ghana | +233 30 123 4567 | info@nic.gov.gh</p>
            <p>This is an automated message, please do not reply.</p>
          </div>
        </div>
      </body>
      </html>
    `,
    approved: `
      <!DOCTYPE html>
      <html>
      <head>${baseStyle}</head>
      <body>
        <div class="container">
          <div class="header">
            <h1>✅ Application Approved!</h1>
            <p>National Insurance Commission - Ghana</p>
          </div>
          <div class="content">
            <p>Dear <strong>${userName}</strong>,</p>
            <p>Congratulations! We are pleased to inform you that your insurance license application has been <strong>APPROVED</strong>.</p>
            <div class="info-box">
              <div class="info-row">
                <span class="info-label">Application Reference:</span>
                <span class="info-value">${details?.reference || 'NIC-' + Date.now()}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Approval Date:</span>
                <span class="info-value">${details?.date || new Date().toLocaleDateString()}</span>
              </div>
              <div class="info-row">
                <span class="info-label">License Status:</span>
                <span class="info-value"><span class="status-badge ${getStatusBadgeClass('approved')}">Approved</span></span>
              </div>
            </div>
            <p><strong>Next Steps:</strong></p>
            <ul>
              <li>Your license certificate will be emailed within 3-5 business days</li>
              <li>You can download your license from your dashboard</li>
              <li>You may now commence insurance operations</li>
            </ul>
            <div style="text-align: center;">
              <a href="http://localhost:5173/login" class="button">View License</a>
            </div>
          </div>
          <div class="footer">
            <p>National Insurance Commission<br>Accra, Ghana | +233 30 123 4567 | info@nic.gov.gh</p>
            <p>This is an automated message, please do not reply.</p>
          </div>
        </div>
      </body>
      </html>
    `,
    rejected: `
      <!DOCTYPE html>
      <html>
      <head>${baseStyle}</head>
      <body>
        <div class="container">
          <div class="header">
            <h1>📋 Application Update</h1>
            <p>National Insurance Commission - Ghana</p>
          </div>
          <div class="content">
            <p>Dear <strong>${userName}</strong>,</p>
            <p>Thank you for your interest. After careful review of your insurance license application, we regret to inform you that it has not been approved at this time.</p>
            <div class="info-box">
              <div class="info-row">
                <span class="info-label">Application Reference:</span>
                <span class="info-value">${details?.reference || 'NIC-' + Date.now()}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Decision Date:</span>
                <span class="info-value">${details?.date || new Date().toLocaleDateString()}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Status:</span>
                <span class="info-value"><span class="status-badge ${getStatusBadgeClass('rejected')}">Not Approved</span></span>
              </div>
            </div>
            <p><strong>Reason for Decision:</strong></p>
            <div class="info-box" style="background: #fee2e2;">
              <p>${details?.reason || 'Information provided did not meet the licensing requirements.'}</p>
            </div>
            <p><strong>What you can do:</strong></p>
            <ul>
              <li>Review the feedback above</li>
              <li>Address the identified issues</li>
              <li>Submit a new application with corrected information</li>
              <li>Contact our office for clarification if needed</li>
            </ul>
            <div style="text-align: center;">
              <a href="http://localhost:5173/login" class="button">Start New Application</a>
            </div>
          </div>
          <div class="footer">
            <p>National Insurance Commission<br>Accra, Ghana | +233 30 123 4567 | info@nic.gov.gh</p>
            <p>This is an automated message, please do not reply.</p>
          </div>
        </div>
      </body>
      </html>
    `,
    pending: `
      <!DOCTYPE html>
      <html>
      <head>${baseStyle}</head>
      <body>
        <div class="container">
          <div class="header">
            <h1>ℹ️ Additional Information Required</h1>
            <p>National Insurance Commission - Ghana</p>
          </div>
          <div class="content">
            <p>Dear <strong>${userName}</strong>,</p>
            <p>We need additional information to continue processing your insurance license application.</p>
            <div class="info-box">
              <div class="info-row">
                <span class="info-label">Application Reference:</span>
                <span class="info-value">${details?.reference || 'NIC-' + Date.now()}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Request Date:</span>
                <span class="info-value">${details?.date || new Date().toLocaleDateString()}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Status:</span>
                <span class="info-value"><span class="status-badge ${getStatusBadgeClass('pending')}">Information Required</span></span>
              </div>
            </div>
            <p><strong>Information Needed:</strong></p>
            <div class="info-box" style="background: #fed7aa;">
              <p>${details?.reason || 'Please log in to your dashboard to view the specific information required.'}</p>
            </div>
            <p>Please log in to your account and provide the requested information to continue the review process.</p>
            <div style="text-align: center;">
              <a href="http://localhost:5173/login" class="button">Provide Information</a>
            </div>
          </div>
          <div class="footer">
            <p>National Insurance Commission<br>Accra, Ghana | +233 30 123 4567 | info@nic.gov.gh</p>
            <p>This is an automated message, please do not reply.</p>
          </div>
        </div>
      </body>
      </html>
    `,
  };

  return templates[status] || templates.submitted;
};

// Send email function
export const sendStatusUpdateEmail = async (
  toEmail: string,
  userName: string,
  status: string,
  details?: any
) => {
  // Skip if transporter is not configured
  if (!transporter) {
    console.log(`⚠️ Email not sent to ${toEmail} - email service not configured`);
    return { success: false, error: 'Email service not configured' };
  }
  
  try {
    if (!toEmail) {
      console.error('No recipient email provided');
      return { success: false, error: 'No recipient email' };
    }

    const html = getEmailTemplate(status, userName, details);
    
    const subjectMap: Record<string, string> = {
      submitted: 'Application Received - National Insurance Commission',
      under_review: 'Application Under Review - National Insurance Commission',
      approved: 'Application Approved! - National Insurance Commission',
      rejected: 'Application Update - National Insurance Commission',
      pending: 'Additional Information Required - National Insurance Commission',
    };

    const mailOptions = {
      from: process.env.EMAIL_FROM || 'noreply@nic.gov.gh',
      to: toEmail,
      subject: subjectMap[status] || `Application Status: ${status}`,
      html: html,
    };

    const info = await transporter.sendMail(mailOptions);
    console.log(`✅ Email sent to ${toEmail}: ${info.messageId}`);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('❌ Error sending email:', error);
    return { success: false, error: String(error) };
  }
};

// Test email function
export const sendTestEmail = async (toEmail: string) => {
  return sendStatusUpdateEmail(
    toEmail,
    'Test User',
    'submitted',
    { reference: 'TEST-123', date: new Date().toLocaleDateString() }
  );
};

export default { sendStatusUpdateEmail, verifyEmailConnection, sendTestEmail };